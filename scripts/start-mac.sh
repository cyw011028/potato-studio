#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
mkdir -p "$ROOT/logs" "$ROOT/data"

if [ ! -f "$ROOT/apps/web/dist/index.html" ]; then
  echo "[0/3] First run: building frontend..."
  (cd "$ROOT/apps/web" && npm run build)
fi

start_bg() {
  local name="$1"; shift
  local dir="$1"; shift
  (cd "$dir" && nohup "$@" > "$ROOT/logs/${name}.out.log" 2> "$ROOT/logs/${name}.err.log" &)
}

echo "[1/3] Starting Potato Studio 10-service cluster..."
start_bg license   "$ROOT/services/license"   node index.mjs
start_bg agent     "$ROOT/services/agent"     node index.mjs
start_bg merge     "$ROOT/services/merge"     node index.mjs
start_bg pool      "$ROOT/services/pool"      python3 index.py
start_bg protocol  "$ROOT/services/protocol"  python3 index.py
start_bg publisher "$ROOT/services/publisher" python3 index.py
start_bg prompts   "$ROOT/services/prompts"   node index.mjs
start_bg tts       "$ROOT/services/tts"       python3 index.py
start_bg pipeline  "$ROOT/services/pipeline"  node index.mjs
start_bg web       "$ROOT/services/web"       node index.mjs

echo "[2/3] Waiting for http://localhost:3100 ..."
for i in $(seq 1 45); do
  if curl -sf http://127.0.0.1:3100/health >/dev/null 2>&1; then break; fi
  sleep 1
done
echo "[3/3] Potato Studio is ready: http://localhost:3100"
if command -v open >/dev/null 2>&1; then
  open "http://localhost:3100"
fi
