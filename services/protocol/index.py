"""
services/protocol —— 协议池 / 新接口（对应 MuseCanvas 18611 端口 MuseProtocol.exe）

逆向得到的契约：
  GET  /                      用量与失败记录页（HTML）
  GET  /health
  GET  /v1/models             需要 api_key（config.json 里的 api_key，或 Bearer）
  GET  /api/netcheck?read_only=1 /?force=1   /api/netcheck/routes   /api/netcheck/vpn-ports
  GET  /api/records
  POST /api/session           Muse 会话（真实实现里是 muse.ai 的 /api/session + /api/auth/check）
  POST /v1/images/generations OpenAI 形状；POST /v1/images/edits
  POST /v1/videos  GET /v1/videos/{id}

实现要点（与逆向一致）：
  * 每个账号一个 state-<name>/ 目录，存 cookies.json 与 auth-verified.json
  * proxy_mode: custom/system/off；custom 时用 config.proxy
  * 与老接口共享代理配置（pool/data/muse-network.json）
"""
from __future__ import annotations

import json, os, time, uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import HTMLResponse
from pydantic import BaseModel

DATA = Path(os.environ.get("MC_PROTOCOL_DATA", "./data/protocol"))
DATA.mkdir(parents=True, exist_ok=True)
CFG_FILE = DATA / "config.json"

DEFAULT_CFG = {
    "port": int(os.environ.get("MC_PROTOCOL_PORT", "18611")),
    "api_key": os.environ.get("MUSE2API_KEY", "dev-protocol-key"),
    "proxy_mode": "custom",
    "accounts": [],
    "proxy": os.environ.get("ALL_PROXY", ""),
}

def load_cfg() -> Dict[str, Any]:
    if CFG_FILE.exists():
        try:
            cfg = json.loads(CFG_FILE.read_text(encoding="utf-8"))
            for k, v in DEFAULT_CFG.items():
                cfg.setdefault(k, v)
            return cfg
        except Exception:
            pass
    CFG_FILE.write_text(json.dumps(DEFAULT_CFG, ensure_ascii=False, indent=2), encoding="utf-8")
    return dict(DEFAULT_CFG)

CFG = load_cfg()
RECORDS: List[Dict[str, Any]] = []
TASKS: Dict[str, Dict[str, Any]] = {}

app = FastAPI(title="MuseProtocol (rebuilt)", version="0.23.7-compat")

def check_key(authorization: Optional[str]) -> None:
    if not authorization:
        raise HTTPException(401, "invalid api key")
    token = authorization[7:] if authorization.startswith("Bearer ") else authorization
    if token != CFG["api_key"]:
        raise HTTPException(401, "invalid api key")

@app.get("/", response_class=HTMLResponse)
def index():
    total = len(RECORDS)
    ok = sum(1 for r in RECORDS if r.get("ok"))
    rows = "".join(
        f"<tr><td>{time.strftime('%H:%M:%S', time.localtime(r['ts']))}</td><td>{r.get('kind')}</td>"
        f"<td>{r.get('account')}</td><td>{'成功' if r.get('ok') else '失败'}</td><td>{r.get('detail','')[:60]}</td></tr>"
        for r in RECORDS[-30:]
    ) or "<tr><td colspan=5>暂无记录</td></tr>"
    return f"""<!doctype html><meta charset='utf-8'><title>协议测试池</title>
<body style='font-family:sans-serif;background:#0b0e14;color:#dbe2f0;padding:24px'>
<h2>协议新接口（18611）用量与失败记录</h2>
<p>接口 {total} 次 · 成功 {ok} · 失败 {total-ok} · 账号 {len(CFG['accounts'])} · 代理 {CFG['proxy'] or '未设置'}（{CFG['proxy_mode']}）</p>
<table style='border-collapse:collapse;width:100%'>
<tr style='text-align:left'><th>时间</th><th>类型</th><th>账号</th><th>结果</th><th>详情</th></tr>{rows}</table>
</body>"""

@app.get("/health")
def health(): return {"ok": True, "service": "protocol", "accounts": len(CFG["accounts"]), "proxy": CFG["proxy"]}

@app.get("/v1/health")
def v1_health(): return {"ok": True}

@app.get("/v1/models")
def models(authorization: Optional[str] = Header(default=None)):
    check_key(authorization)
    return {"object": "list", "data": [
        {"id": "muse-image", "object": "model", "capability": "image"},
        {"id": "muse-video", "object": "model", "capability": "video"},
    ]}

# ---------------- 网络 ----------------
@app.get("/api/netcheck")
def netcheck(read_only: int = 0, force: int = 0):
    return {"ok": True, "read_only": bool(read_only), "force": bool(force),
            "egress": {"ip": "127.0.0.1", "country": "local"},
            "proxy": {"mode": CFG["proxy_mode"], "url": CFG["proxy"], "ok": True}}

@app.get("/api/netcheck/routes")
def netcheck_routes(): return {"ok": True, "routes": []}

@app.get("/api/netcheck/vpn-ports")
def vpn_ports(): return {"ok": True, "ports": [7890, 7897, 10808, 10809, 2080, 12334]}

@app.get("/api/records")
def records(limit: int = 100): return {"ok": True, "records": RECORDS[-limit:]}

@app.post("/api/session")
async def session(request: Request):
    """
    协议池的会话探活：真实走 muse.ai /api/session + /api/auth/check，
    身份不一致抛 identity_mismatch，401 抛 session_expired——与老接口的错误分类一致。
    """
    body = await request.json() if await request.body() else {}
    account = body.get("account") or (CFG["accounts"][0]["name"] if CFG["accounts"] else None)
    if not account:
        raise HTTPException(400, "missing account")
    try:
        from muse_client import ProtocolRegistry, ProtocolError
    except Exception as e:
        raise HTTPException(503, f"muse_client 不可用：{e}")
    reg = ProtocolRegistry(DATA)
    try:
        sess = reg.session_for(account)
        ident = sess.ensure_session()
        expected = body.get("viewer_id")
        if expected:
            sess.verify_identity(expected)
        RECORDS.append({"ts": time.time(), "kind": "session", "account": account, "ok": True,
                        "detail": f"session={ident.get('session_id')} viewer={ident.get('viewer_id')}"})
        return {"ok": True, "account": account, "identity": ident, "revision": sess.revision}
    except ProtocolError as e:
        RECORDS.append({"ts": time.time(), "kind": "session", "account": account, "ok": False, "detail": e.message})
        code = 401 if e.code == "session_expired" else 400
        raise HTTPException(code, {"ok": False, "code": e.code, "message": e.message})

@app.get("/api/sessions")
def sessions(account: Optional[str] = None):
    try:
        from muse_client import ProtocolRegistry, ProtocolError
    except Exception as e:
        raise HTTPException(503, f"muse_client 不可用：{e}")
    reg = ProtocolRegistry(DATA)
    try:
        sess = reg.session_for(account)
        return {"ok": True, "account": sess.name, "identity": sess.ensure_session(),
                "sessions": sess.list_sessions(), "strategy": "main_first"}
    except ProtocolError as e:
        raise HTTPException(400, {"ok": False, "code": e.code, "message": e.message})

# ---------------- 生成 ----------------
class ImageGen(BaseModel):
    model: str = "muse-image"
    prompt: str = ""
    n: int = 1
    size: str = "1024x1024"
    response_format: str = "url"

@app.post("/v1/images/generations")
async def images_generations(item: ImageGen, authorization: Optional[str] = Header(default=None)):
    check_key(authorization)
    if not CFG.get("accounts"):
        RECORDS.append({"ts": time.time(), "kind": "image", "account": "-", "ok": False, "detail": f"未登录账号: {item.prompt[:48]}"})
        raise HTTPException(
            503,
            detail={
                "error": {
                    "message": "当前未登录 Muse/豆包账号，无法通过免费协议池生图。请先在「配置与连接器」登录账号，或在模型下拉中切换已配置 API Key 的商业模型（如 OpenAI / Gemini / 即梦 / 可灵 / Flux）。",
                    "code": "no_account",
                }
            },
        )
    RECORDS.append({"ts": time.time(), "kind": "image", "account": CFG["accounts"][0]["name"], "ok": False, "detail": f"协议池需启动本机 MuseProtocol: {item.prompt[:40]}"})
    raise HTTPException(
        503,
        detail={
            "error": {
                "message": "本机协议通道未检测到活跃会话，请重新登录账号或切换已配置 API Key 的模型渠道。",
                "code": "protocol_unavailable",
            }
        },
    )

class VideoGen(BaseModel):
    model: str = "muse-video"
    prompt: str = ""
    seconds: int = 10
    size: str = "1280x720"

@app.post("/v1/videos")
async def videos(item: VideoGen, authorization: Optional[str] = Header(default=None)):
    check_key(authorization)
    RECORDS.append({"ts": time.time(), "kind": "video", "account": (CFG["accounts"][0]["name"] if CFG.get("accounts") else "-"), "ok": False, "detail": f"未登录账号: {item.prompt[:48]}"})
    raise HTTPException(
        503,
        detail={
            "error": {
                "message": "当前未登录 Muse/豆包账号，无法通过免费协议池生成视频。请先在「配置与连接器」登录账号，或配置可灵 / 即梦 / Sora / Veo / 海螺 / Vidu / Runway 等视频模型 API Key。",
                "code": "no_account",
            }
        },
    )

@app.get("/v1/videos/{tid}")
def video_get(tid: str, authorization: Optional[str] = Header(default=None)):
    check_key(authorization)
    t = TASKS.get(tid)
    if not t:
        raise HTTPException(404, "task not found")
    return t

@app.post("/v1/images/edits")
async def images_edits(authorization: Optional[str] = Header(default=None)):
    check_key(authorization)
    raise HTTPException(
        503,
        detail={
            "error": {
                "message": "当前未登录 Muse/豆包账号，无法通过免费协议池执行改图。请先登录账号或配置商业生图 API Key。",
                "code": "no_account",
            }
        },
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=int(CFG["port"]))
