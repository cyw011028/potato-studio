#!/usr/bin/env bash
set -euo pipefail

export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.nvm/versions/node/$(ls "$HOME/.nvm/versions/node" 2>/dev/null | tail -n 1)/bin:$PATH"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# Auto-detect whether running inside Zaojing Studio.app or cloned source repo
if [ -d "$SCRIPT_DIR/../app/zaojing-studio" ]; then
  RES_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
  APP_CODE="$RES_DIR/app/zaojing-studio"
  DATA_HOME="$HOME/Library/Application Support/ZaojingStudio"
  ICON_FILE="$RES_DIR/ZaojingStudio.icns"
else
  APP_CODE="$(cd "$SCRIPT_DIR/../.." && pwd)"
  [ -d "$APP_CODE/services" ] || APP_CODE="$(cd "$SCRIPT_DIR/.." && pwd)"
  DATA_HOME="$APP_CODE"
  ICON_FILE="$APP_CODE/branding/potato-logo.png"
fi

LOG_DIR="$DATA_HOME/logs"
DATA_DIR="$DATA_HOME/data"
EXPORTS_DIR="$HOME/Desktop/Zaojing Studio-导出"
VENV_DIR="$DATA_HOME/venv"

mkdir -p "$LOG_DIR" "$DATA_DIR" "$EXPORTS_DIR" \
  "$DATA_DIR/agent-state" "$DATA_DIR/license" \
  "$DATA_DIR/pool" "$DATA_DIR/protocol" "$DATA_DIR/publisher" \
  "$DATA_DIR/tts" "$DATA_DIR/pipeline" "$DATA_DIR/skills"

NODE_BIN="$(command -v node || true)"
PY_SYS="$(command -v python3 || true)"
FFMPEG_BIN="$(command -v ffmpeg || true)"

if [ -z "$NODE_BIN" ]; then
  osascript -e 'display dialog "未检测到 Node.js（需要 Node 20+）。\n请先运行 brew install node 或从 nodejs.org 安装后重新打开 Zaojing Studio。" with title "Zaojing Studio" buttons {"好的"} default button 1' 2>/dev/null || true
  echo "[Error] node not found. Install via: brew install node"
  exit 1
fi
if [ -z "$PY_SYS" ]; then
  osascript -e 'display dialog "未检测到 Python 3（需要 Python 3.10+）。\n请先运行 brew install python@3.11 后重新打开 Zaojing Studio。" with title "Zaojing Studio" buttons {"好的"} default button 1' 2>/dev/null || true
  echo "[Error] python3 not found. Install via: brew install python@3.11"
  exit 1
fi

PY_BIN="$VENV_DIR/bin/python3"
if [ ! -x "$PY_BIN" ] || ! "$PY_BIN" -c "import fastapi, uvicorn, httpx" 2>/dev/null; then
  echo "[Setup] First run: initializing local Python environment in $VENV_DIR ..."
  "$PY_SYS" -m venv "$VENV_DIR"
  "$VENV_DIR/bin/pip" install --upgrade pip -q || true
  "$VENV_DIR/bin/pip" install -q -r "$APP_CODE/requirements.txt"
fi

if [ ! -f "$APP_CODE/apps/web/dist/index.html" ]; then
  echo "[Setup] Prebuilt frontend not found: building frontend..."
  (cd "$APP_CODE" && npm install && cd apps/web && npm run build)
fi

port_up() {
  lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1
}

start_bg() {
  local name="$1"; local port="$2"; shift 2
  if port_up "$port"; then
    echo "  [OK] $name (:$port already running)"
    return 0
  fi
  echo "  Starting $name (:$port) ..."
  (cd "$APP_CODE" && "$@" >"$LOG_DIR/$name.out.log" 2>"$LOG_DIR/$name.err.log" </dev/null &)
}

echo "[1/3] Starting Zaojing Studio local 10-service cluster (logs: $LOG_DIR)"
start_bg "license"   27373 env MC_LICENSE_CLIENT_PORT=27373 MC_LICENSE_DIR="$DATA_DIR/license" "$NODE_BIN" services/license/index.mjs
start_bg "agent"     27371 env PORT=27371 CANVAS_AGENT_TOKEN=potato-agent-local-token CANVAS_STATE_DIR="$DATA_DIR/agent-state" "$NODE_BIN" services/agent/index.mjs
start_bg "merge"     27372 env MERGE_PORT=27372 POTATO_FFMPEG_BIN="$FFMPEG_BIN" "$NODE_BIN" services/merge/index.mjs
start_bg "pool"      28610 env POOL_PORT=28610 MUSE2API_HOME="$DATA_DIR/pool" MUSE2API_KEY=potato-pool-local-key MUSE2API_PUBLIC_BASE="http://127.0.0.1:28610" MUSE_ACCOUNT_CAP=50 PYTHONUTF8=1 "$PY_BIN" services/pool/index.py
start_bg "protocol"  28611 env MC_PROTOCOL_PORT=28611 MC_PROTOCOL_DATA="$DATA_DIR/protocol" MUSE2API_KEY=potato-pool-local-key PYTHONUTF8=1 "$PY_BIN" services/protocol/index.py
start_bg "publisher" 28612 env MC_PUBLISHER_PORT=28612 MC_PUBLISHER_DATA="$DATA_DIR/publisher" MC_PUBLISHER_KEY=potato-pub-local-key PUBLISH_LIVE=1 PYTHONUTF8=1 "$PY_BIN" services/publisher/index.py
start_bg "prompts"   27381 env PROMPTS_PORT=27381 PROMPTS_DATA="$APP_CODE/data/prompts" "$NODE_BIN" services/prompts/index.mjs
start_bg "tts"       28613 env MC_TTS_PORT=28613 MC_TTS_DATA="$DATA_DIR/tts" PYTHONUTF8=1 "$PY_BIN" services/tts/index.py
start_bg "pipeline"  27380 env PIPELINE_PORT=27380 PIPELINE_DATA="$DATA_DIR/pipeline" SKILLS_DIR="$DATA_DIR/skills" POOL_URL="http://127.0.0.1:28610" MUSE2API_KEY=potato-pool-local-key TTS_URL="http://127.0.0.1:28613" MERGE_URL="http://127.0.0.1:27372" PUBLISHER_URL="http://127.0.0.1:28612" MC_PUBLISHER_KEY=potato-pub-local-key "$NODE_BIN" services/pipeline/index.mjs
start_bg "web"       3100  env PORT=3100 POTATO_EXPORTS_DIR="$EXPORTS_DIR" POTATO_FFMPEG_BIN="$FFMPEG_BIN" AGENT_PORT=27371 MERGE_PORT=27372 MC_LICENSE_CLIENT_PORT=27373 PIPELINE_PORT=27380 PROMPTS_PORT=27381 POOL_PORT=28610 MC_PROTOCOL_PORT=28611 PUBLISHER_PORT=28612 MC_TTS_PORT=28613 "$NODE_BIN" services/web/index.mjs

echo "[2/3] Waiting for http://127.0.0.1:3100 ..."
for _ in $(seq 1 45); do
  if curl -sf http://127.0.0.1:3100/health >/dev/null 2>&1; then break; fi
  sleep 1
done

echo "[3/3] Zaojing Studio is ready: http://127.0.0.1:3100"
NATIVE_WIN="$DATA_HOME/PotatoStudioWindow"
SWIFT_SRC="$SCRIPT_DIR/PotatoMacWindow.swift"
if [ ! -x "$NATIVE_WIN" ] && command -v swiftc >/dev/null 2>&1 && [ -f "$SWIFT_SRC" ]; then
  swiftc -O "$SWIFT_SRC" -o "$NATIVE_WIN" 2>/dev/null || true
fi

if [ -x "$NATIVE_WIN" ]; then
  exec "$NATIVE_WIN" "http://127.0.0.1:3100" "$ICON_FILE"
elif [ -x "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" ]; then
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --app="http://127.0.0.1:3100" --proxy-bypass-list="localhost;127.0.0.1;<local>" --window-size=1440,920 >/dev/null 2>&1 &
elif command -v open >/dev/null 2>&1; then
  open "http://127.0.0.1:3100"
fi
