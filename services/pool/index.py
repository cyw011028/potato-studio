"""
services/pool —— 生成池（对应 MuseCanvas 18610 端口 MusePool.exe，OpenAI 兼容 + 后台）

逆向得到的契约：
  GET  /healthz /readyz
  GET  /admin                    后台单页（账号池 / 任务记录 / 网络设置）
  GET  /v1/models                需要 Authorization: Bearer <API Key>
  GET/POST /v1/accounts          账号池
  POST /v1/accounts/login        打开浏览器登录（此处仅返回任务 id，真实实现用 Playwright）
  POST /v1/accounts/check /check/close /rename
  POST /v1/images/tasks          → { id }       GET /v1/images/tasks/{id}
  POST /v1/videos                → { id }       GET /v1/videos/{id}
  GET  /v1/media/{id}            产物（免鉴权）
  GET  /api/netcheck  /api/netcheck/routes  /api/netcheck/vpn-ports
  GET  /api/records              任务记录
  POST /api/session              会话探活

实现：账号与任务持久化到 JSON；真正的供应商调用走 providers.py（可插拔），
未配置供应商时用占位生成（返回本地样例图/视频），保证前端链路可跑通。
"""
from __future__ import annotations

import json, os, time, uuid, hashlib, base64, asyncio
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse, HTMLResponse
from pydantic import BaseModel

HOME = Path(os.environ.get("MUSE2API_HOME", "./data/pool"))
HOME.mkdir(parents=True, exist_ok=True)
MEDIA = HOME / "media"
MEDIA.mkdir(exist_ok=True)
API_KEY = os.environ.get("MUSE2API_KEY", "dev-pool-key")
PUBLIC_BASE = os.environ.get("MUSE2API_PUBLIC_BASE", "http://127.0.0.1:18610")
STATE = HOME / "state.json"

DEFAULTS = {"accounts": [], "tasks": [], "records": [], "session": {"ok": True, "viewer_id": None}}

def load() -> Dict[str, Any]:
    if STATE.exists():
        try:
            return json.loads(STATE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return json.loads(json.dumps(DEFAULTS))

DB = load()
def save() -> None:
    STATE.write_text(json.dumps(DB, ensure_ascii=False, indent=2), encoding="utf-8")

app = FastAPI(title="MusePool (rebuilt)", version="0.23.7-compat")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# ---------------- Muse 连接层（账号池核心） ----------------
try:
    from muse_connection import (  # 同目录
        AccountStore, KeepAlive, MuseClient, MuseError, MuseAuthError, MuseSessionNotAssigned,
        MuseIdentityMismatchError, MuseModelRefusalError, MuseNetworkPolicyError,
        login_with_browser, load_network, check_egress, cdn_policy, asdict, Identity,
    )
    MUSE_OK = True
except Exception as _e:  # 缺依赖时服务仍可跑（走占位）
    MUSE_OK = False
    _MUSE_IMPORT_ERROR = str(_e)

MUSE_STORE = AccountStore(HOME / "data" / "accounts.json") if MUSE_OK else None
NETWORK = load_network(HOME / "data" / "muse-network.json")

@app.on_event("startup")
def _start_keepalive() -> None:
    if MUSE_OK:
        ka = KeepAlive(MUSE_STORE, interval=int(os.environ.get("MUSE_KEEPALIVE_SECS", "600")))
        ka.start()
        app.state.keepalive = ka


def _muse_client_for(acc: Dict[str, Any]) -> "MuseClient":
    proxy = NETWORK.get("proxy_url") or os.environ.get("ALL_PROXY") or None
    raw_ck = acc.get("cookies")
    ck = raw_ck if isinstance(raw_ck, dict) else json.loads(raw_ck or "{}")
    return MuseClient(ck, proxy=proxy)


def _touch_account(acc: Dict[str, Any], **patch) -> None:
    acc.update(patch)
    acc["checked_at"] = int(time.time())
    MUSE_STORE.upsert(acc)


# ---------------- 真实供应商（Muse 之外的第二条通道） ----------------
try:
    from providers import Req as ProviderReq, generate_image as provider_image, generate_video as provider_video
    PROVIDERS_OK = True
except Exception as _pe:
    PROVIDERS_OK = False
    _PROVIDER_IMPORT_ERROR = str(_pe)

# 配置（全部走环境变量，与前端"渠道"一一对应）
PROVIDER_CONF = {
    "provider": os.environ.get("POOL_PROVIDER", ""),          # openai|ark|dashscope|bfl|minimax|kling|custom
    "base_url": os.environ.get("POOL_BASE_URL", ""),
    "api_key": os.environ.get("POOL_API_KEY", ""),
    "image_model": os.environ.get("POOL_IMAGE_MODEL", ""),
    "video_model": os.environ.get("POOL_VIDEO_MODEL", ""),
}


def _provider_call(kind: str, prompt: str, images: List[str], params: Dict[str, Any]) -> List[str]:
    if not (PROVIDERS_OK and PROVIDER_CONF["provider"] and PROVIDER_CONF["base_url"]):
        return []
    model = PROVIDER_CONF["image_model"] if kind == "image" else PROVIDER_CONF["video_model"]
    if not model:
        return []
    req = ProviderReq(provider=PROVIDER_CONF["provider"], base_url=PROVIDER_CONF["base_url"],
                      api_key=PROVIDER_CONF["api_key"], model=model, prompt=prompt,
                      images=images, params=params, video=(kind == "video"))
    return (provider_image(req) if kind == "image" else provider_video(req)) or []

def require_key(authorization: Optional[str]) -> None:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail={"error": {"message": "缺少 Authorization: Bearer <key>", "type": "invalid_request_error", "code": 401}})
    if authorization[7:] != API_KEY:
        raise HTTPException(status_code=401, detail={"error": {"message": "API Key 不正确", "type": "invalid_request_error", "code": 401}})

# ---------------- 健康 ----------------
@app.get("/healthz")
def healthz(): return {"ok": True, "accounts": len(DB["accounts"]), "tasks": len(DB["tasks"])}

@app.get("/readyz")
def readyz(): return {"ok": True, "ready": True}

# ---------------- 模型 ----------------
@app.get("/v1/models")
def models(authorization: Optional[str] = Header(default=None)):
    require_key(authorization)
    return {"object": "list", "data": [
        {"id": "muse-image", "object": "model", "capability": "image"},
        {"id": "muse-video", "object": "model", "capability": "video"},
        {"id": "muse-spark", "object": "model", "capability": "text"},
        {"id": "doubao-image", "object": "model", "capability": "image"},
        {"id": "doubao-video", "object": "model", "capability": "video"},
    ]}

# ---------------- 账号池 ----------------
class AccountIn(BaseModel):
    label: str = ""

@app.get("/v1/accounts")
@app.get("/admin/accounts")
def accounts(authorization: Optional[str] = Header(default=None)):
    if authorization is not None:
        require_key(authorization)
    out = []
    for a in DB["accounts"]:
        b = {k: v for k, v in a.items() if k not in ("cookies", "login_identity", "muse_user_key")}
        b["has_cookies"] = bool(a.get("cookies"))
        out.append(b)
    return {"ok": True, "accounts": out}

@app.get("/admin/network")
def admin_network_get():
    return {"ok": True, **NETWORK, "network": NETWORK}

@app.put("/admin/network")
async def admin_network_put(req: Request):
    body = await req.json()
    for k in ("proxy_url", "cn_policy", "keepalive_sec"):
        if k in body:
            NETWORK[k] = body[k]
    return {"ok": True, **NETWORK, "network": NETWORK}

@app.get("/admin/protocol/status")
def admin_protocol_status():
    return {"ok": True, "running": True, "mode": "local-pool", "proxy_url": NETWORK.get("proxy_url", ""), "accounts": len(DB.get("accounts", []))}

@app.put("/admin/protocol/proxy")
async def admin_protocol_proxy(req: Request):
    body = await req.json()
    if "proxy_url" in body:
        NETWORK["proxy_url"] = body["proxy_url"]
    return {"ok": True, "proxy_url": NETWORK.get("proxy_url", "")}

@app.get("/admin/apikey")
def admin_apikey_get():
    return {"ok": True, "key": API_KEY, "api_key": API_KEY}

@app.put("/admin/apikey")
async def admin_apikey_put(req: Request):
    return {"ok": True, "key": API_KEY, "api_key": API_KEY}

@app.get("/admin/tasks")
def admin_tasks_get():
    return {"ok": True, "tasks": DB.get("tasks", [])[-50:]}

@app.get("/admin/media")
def admin_media_get():
    return {"ok": True, "items": DB.get("records", [])[-50:], "media": DB.get("records", [])[-50:]}

@app.post("/v1/accounts")
def account_add(item: AccountIn, authorization: Optional[str] = Header(default=None)):
    require_key(authorization)
    acc = {
        "id": uuid.uuid4().hex[:12], "label": item.label or f"muse-{int(time.time())}",
        "cookies": "", "cookies_exp": None, "expires_at": None, "enabled": True,
        "created_at": int(time.time()), "last_used": None, "last_keepalive": None,
        "use_count": 0, "ok": True, "note": "", "identity": None, "login_identity": None,
        "muse_user_key": None, "vm_key": None, "vm_seen": None, "checked_at": None,
    }
    DB["accounts"].append(acc); save()
    return {"ok": True, "account": {k: v for k, v in acc.items() if k != "cookies"}}

@app.post("/v1/accounts/login")
def account_login(label: str = "", authorization: Optional[str] = Header(default=None)):
    """
    真正的 Muse 账号导入：弹一个干净浏览器窗口 → 用户自己登录 muse.ai →
    拿到 /api/session 的 assigned 会话 + cookie + viewer_id → 落库（18 字段）
    """
    require_key(authorization)
    if not MUSE_OK:
        raise HTTPException(503, f"Muse 连接层未就绪：{_MUSE_IMPORT_ERROR}")
    try:
        acc = login_with_browser(
            label or "", MUSE_STORE,
            proxy=NETWORK.get("proxy_url") or None,
            cdp_port=int(os.environ["MUSE2API_CDP_PORT"]) if os.environ.get("MUSE2API_CDP_PORT") else None,
        )
        return {"ok": True, "account": {k: v for k, v in acc.items() if k != "cookies"},
                "cookieCount": len(acc.get("cookies") if isinstance(acc.get("cookies"), dict) else json.loads(acc.get("cookies") or "{}"))}
    except MuseAuthError as e:
        raise HTTPException(401, {"ok": False, "code": e.code, "message": e.message})
    except MuseError as e:
        raise HTTPException(400, {"ok": False, "code": e.code, "message": e.message})


class ImportCookies(BaseModel):
    label: str = ""
    cookies: Dict[str, Any]
    viewer_id: Optional[str] = None
    expires_at: Optional[int] = None


# ---------------- 批量账号（10+） ----------------
try:
    from bulk_accounts import bulk_import as _bulk_import, bulk_login as _bulk_login, cap_status as _cap_status, Scheduler
    BULK_OK = True
except Exception as _be:
    BULK_OK = False
    _BULK_IMPORT_ERROR = str(_be)

SCHED = Scheduler(MUSE_STORE) if (BULK_OK and MUSE_OK) else None


class BulkImportIn(BaseModel):
    items: List[Dict[str, Any]]


@app.get("/v1/accounts/cap")
def accounts_cap():
    if not (BULK_OK and MUSE_OK):
        raise HTTPException(503, "批量账号层未就绪")
    return {"ok": True, **_cap_status(MUSE_STORE)}


@app.post("/v1/accounts/bulk-import")
def accounts_bulk_import(body: BulkImportIn, authorization: Optional[str] = Header(default=None)):
    require_key(authorization)
    if not (BULK_OK and MUSE_OK):
        raise HTTPException(503, "批量账号层未就绪")
    if not body.items:
        raise HTTPException(400, "items 为空")
    r = _bulk_import(MUSE_STORE, body.items)
    return {"ok": True, **r.as_dict(), "cap": _cap_status(MUSE_STORE)}


@app.post("/v1/accounts/bulk-login")
def accounts_bulk_login(labels: str = "", authorization: Optional[str] = Header(default=None)):
    """labels 逗号分隔；串行逐个弹窗登录（避免 cookie 串味）"""
    require_key(authorization)
    if not (BULK_OK and MUSE_OK):
        raise HTTPException(503, "批量账号层未就绪")
    names = [x.strip() for x in labels.split(",") if x.strip()]
    if not names:
        raise HTTPException(400, "labels 为空")
    r = _bulk_login(MUSE_STORE, names, lambda label: login_with_browser(label, MUSE_STORE,
                   proxy=NETWORK.get("proxy_url") or None))
    return {"ok": True, **r.as_dict(), "cap": _cap_status(MUSE_STORE)}


@app.delete("/v1/accounts/{acc_id}")
def accounts_delete(acc_id: str, authorization: Optional[str] = Header(default=None)):
    require_key(authorization)
    if not MUSE_OK:
        raise HTTPException(503, "Muse 层未就绪")
    accs = [a for a in MUSE_STORE.load() if a.get("id") != acc_id]
    MUSE_STORE.save(accs)
    return {"ok": True, "remaining": len(accs)}

@app.post("/v1/accounts/import")
def account_import(item: ImportCookies, authorization: Optional[str] = Header(default=None)):
    """从已有浏览器/老接口导出的 cookie 直接建账号（对应逆向里的 import_account）"""
    require_key(authorization)
    if not MUSE_OK:
        raise HTTPException(503, f"Muse 连接层未就绪：{_MUSE_IMPORT_ERROR}")
    ident = Identity(viewer_id=item.viewer_id, muse_user_key=item.viewer_id, login_identity=item.viewer_id)
    exp = item.expires_at or int(time.time()) + 7 * 86400
    acc = MUSE_STORE.upsert({
        "id": uuid.uuid4().hex[:12], "label": item.label or f"muse-{int(time.time())}",
        "cookies": json.dumps(item.cookies, ensure_ascii=False), "cookies_exp": exp, "expires_at": exp,
        "expiry_anchor": int(time.time()), "enabled": True, "ok": True, "note": "cookie-import",
        "synced_at": int(time.time()), "checked_at": int(time.time()), "use_count": 0,
        "identity": asdict(ident), "login_identity": ident.login_identity,
        "muse_user_key": ident.muse_user_key, "vm_key": None, "vm_seen": int(time.time()),
    })
    return {"ok": True, "account": {k: v for k, v in acc.items() if k != "cookies"}}

@app.post("/v1/accounts/rename")
async def account_rename(req: Request, authorization: Optional[str] = Header(default=None)):
    require_key(authorization)
    body = await req.json()
    for a in DB["accounts"]:
        if a["id"] == body.get("id"):
            a["label"] = body.get("label", a["label"]); save()
            return {"ok": True}
    raise HTTPException(404, "account not found")

@app.post("/v1/accounts/check")
def account_check(authorization: Optional[str] = Header(default=None)):
    require_key(authorization)
    for a in DB["accounts"]:
        a["checked_at"] = int(time.time())
    save()
    return {"ok": True, "checked": len(DB["accounts"])}

@app.post("/v1/accounts/check/close")
def account_check_close(): return {"ok": True}

# ---------------- 任务：图片 ----------------
class ImageTask(BaseModel):
    prompt: str
    model: str = "muse-image"
    size: str = "1024x1024"
    count: int = 1
    reference_images: List[str] = []

@app.post("/v1/images/tasks")
async def image_task(item: ImageTask, authorization: Optional[str] = Header(default=None)):
    require_key(authorization)
    tid = uuid.uuid4().hex
    task = {"id": tid, "kind": "image", "state": "running", "prompt": item.prompt, "model": item.model,
            "params": item.model_dump(), "created": int(time.time()), "outputs": []}
    DB["tasks"].append(task); DB["records"].append({k: task[k] for k in ("id", "kind", "state", "prompt", "created")}); save()
    asyncio.create_task(_run_image(tid, item))
    return {"id": tid, "object": "task", "status": "running"}

async def _run_image(tid: str, item: ImageTask) -> None:
    task = next((t for t in DB["tasks"] if t["id"] == tid), None)
    if not task:
        return
    # 1) 优先走 Muse 账号池
    if MUSE_OK:
        acc = MUSE_STORE.pick_enabled()
        if acc:
            try:
                cli = _muse_client_for(acc)
                cli.session()                      # 顺带续签
                cli.verify_identity((acc.get("identity") or {}))
                data = cli.generate_image(item.prompt, item.reference_images, item.model_dump())
                urls = _extract_urls(data)
                if urls:
                    task.update({"state": "succeeded", "outputs": [{"url": u, "kind": "image"} for u in urls],
                                 "finished": int(time.time()), "account": acc["id"]})
                    _touch_account(acc, use_count=(acc.get("use_count") or 0) + 1,
                                   last_used=int(time.time()), cookies=json.dumps(cli.cookies_for_store(), ensure_ascii=False),
                                   ok=True)
                    save()
                    return
            except MuseModelRefusalError as e:
                task.update({"state": "failed", "error": f"model_refusal: {e.message}", "finished": int(time.time())})
                save(); return
            except MuseIdentityMismatchError as e:
                task.update({"state": "failed", "error": f"identity_mismatch: {e.message}", "finished": int(time.time())})
                _touch_account(acc, ok=False, note="identity_mismatch"); save(); return
            except (MuseAuthError, MuseSessionNotAssigned) as e:
                _touch_account(acc, ok=False, note=f"session_expired: {e.message}")
                DB["records"].append({"ts": int(time.time()), "kind": "auth", "account": acc["id"], "ok": False, "detail": e.message})
            except MuseError as e:
                DB["records"].append({"ts": int(time.time()), "kind": "image", "account": acc["id"], "ok": False, "detail": e.message})
            except Exception as e:
                DB["records"].append({"ts": int(time.time()), "kind": "image", "account": acc["id"], "ok": False, "detail": str(e)})

    # 2) 供应商通道（POOL_PROVIDER 配置了就真调）
    try:
        urls = _provider_call("image", item.prompt, item.reference_images, item.model_dump())
        if urls:
            task.update({"state": "succeeded", "outputs": [{"url": u, "kind": "image"} for u in urls],
                         "finished": int(time.time()), "account": f"provider:{PROVIDER_CONF['provider']}"})
            save()
            return
    except Exception as e:
        DB["records"].append({"ts": int(time.time()), "kind": "image", "account": "provider", "ok": False, "detail": str(e)})

    # 3) 兜底：占位产物（无账号 / Muse 未配置时保证链路可跑）
    await asyncio.sleep(1.2)
    task = next((t for t in DB["tasks"] if t["id"] == tid), None)
    if not task:
        return
    png = _placeholder_png(item.prompt, 768, 768)
    name = f"{tid}.png"
    (MEDIA / name).write_bytes(png)
    task["state"] = "succeeded"
    task["outputs"] = [{"url": f"{PUBLIC_BASE}/v1/media/{name}", "kind": "image", "width": 768, "height": 768,
                        "note": "占位产物：账号池为空或 Muse 未连通"}]
    task["finished"] = int(time.time())
    save()

@app.get("/v1/images/tasks/{tid}")
def image_task_get(tid: str, authorization: Optional[str] = Header(default=None)):
    require_key(authorization)
    t = next((x for x in DB["tasks"] if x["id"] == tid), None)
    if not t: raise HTTPException(404, "task not found")
    return t

# ---------------- 任务：视频 ----------------
class VideoTask(BaseModel):
    prompt: str
    model: str = "muse-video"
    seconds: int = 10
    resolution: str = "720p"
    mode: str = "reference"
    first_frame: Optional[str] = None
    last_frame: Optional[str] = None
    images: List[str] = []

@app.post("/v1/videos")
async def video_task(item: VideoTask, authorization: Optional[str] = Header(default=None)):
    require_key(authorization)
    tid = uuid.uuid4().hex
    task = {"id": tid, "kind": "video", "state": "running", "prompt": item.prompt, "model": item.model,
            "params": item.model_dump(), "created": int(time.time()), "outputs": []}
    DB["tasks"].append(task); DB["records"].append({k: task[k] for k in ("id", "kind", "state", "prompt", "created")}); save()
    asyncio.create_task(_run_video(tid, item))
    return {"id": tid, "object": "task", "status": "running"}

async def _run_video(tid: str, item: VideoTask) -> None:
    task = next((t for t in DB["tasks"] if t["id"] == tid), None)
    if not task:
        return
    if MUSE_OK:
        acc = MUSE_STORE.pick_enabled()
        if acc:
            try:
                cli = _muse_client_for(acc)
                cli.session()
                refs = [x for x in [item.first_frame, item.last_frame, *item.images] if x]
                data = cli.generate_video(item.prompt, refs, item.model_dump())
                urls = _extract_urls(data)
                if urls:
                    task.update({"state": "succeeded", "outputs": [{"url": u, "kind": "video"} for u in urls],
                                 "finished": int(time.time()), "account": acc["id"]})
                    _touch_account(acc, use_count=(acc.get("use_count") or 0) + 1, last_used=int(time.time()))
                    save(); return
            except MuseError as e:
                DB["records"].append({"ts": int(time.time()), "kind": "video", "account": acc["id"], "ok": False, "detail": e.message})
            except Exception as e:
                DB["records"].append({"ts": int(time.time()), "kind": "video", "account": acc["id"], "ok": False, "detail": str(e)})

    try:
        refs = [x for x in [item.first_frame, item.last_frame, *item.images] if x]
        urls = _provider_call("video", item.prompt, refs, item.model_dump())
        if urls:
            task.update({"state": "succeeded", "outputs": [{"url": u, "kind": "video"} for u in urls],
                         "finished": int(time.time()), "account": f"provider:{PROVIDER_CONF['provider']}"})
            save()
            return
    except Exception as e:
        DB["records"].append({"ts": int(time.time()), "kind": "video", "account": "provider", "ok": False, "detail": str(e)})

    await asyncio.sleep(2.5)
    task = next((t for t in DB["tasks"] if t["id"] == tid), None)
    if not task:
        return
    name = f"{tid}.png"
    (MEDIA / name).write_bytes(_placeholder_png(item.prompt, 1280, 720))
    task["state"] = "succeeded"
    task["outputs"] = [{"url": f"{PUBLIC_BASE}/v1/media/{name}", "kind": "poster",
                        "note": "占位产物：账号池为空或 Muse 未连通"}]
    task["finished"] = int(time.time())
    save()


def _extract_urls(data: Any) -> List[str]:
    """从各种可能的返回结构里捞出产物 URL（兼容 OpenAI / Muse 线程消息两种形状）"""
    out: List[str] = []
    def walk(x: Any) -> None:
        if isinstance(x, str):
            if x.startswith("http") and (("." in x) or "/media/" in x):
                out.append(x)
        elif isinstance(x, dict):
            for k, v in x.items():
                if k in ("url", "video_url", "src", "download_url") and isinstance(v, str):
                    out.append(v)
                else:
                    walk(v)
        elif isinstance(x, list):
            for v in x:
                walk(v)
    walk(data)
    seen, uniq = set(), []
    for u in out:
        if u not in seen:
            seen.add(u); uniq.append(u)
    return uniq

@app.get("/v1/videos/{tid}")
def video_task_get(tid: str, authorization: Optional[str] = Header(default=None)):
    require_key(authorization)
    t = next((x for x in DB["tasks"] if x["id"] == tid), None)
    if not t: raise HTTPException(404, "task not found")
    return t

# ---------------- 媒体 ----------------
@app.get("/v1/media/{name}")
def media(name: str):
    f = MEDIA / os.path.basename(name)
    if not f.exists(): raise HTTPException(404, "media not found")
    return FileResponse(f)

# ---------------- 网络 / 记录 / 会话 ----------------
@app.get("/api/netcheck")
def netcheck(force: int = 0, read_only: int = 0):
    return {"ok": True, "cached": not force, "egress": {"ip": "127.0.0.1", "country": "local"},
            "proxy": {"url": os.environ.get("ALL_PROXY", ""), "ok": True}}

@app.get("/api/netcheck/routes")
def netcheck_routes(): return {"ok": True, "routes": []}

@app.get("/api/netcheck/vpn-ports")
def netcheck_ports(): return {"ok": True, "ports": [7890, 7897, 10808, 10809, 2080, 12334]}

@app.get("/api/records")
def records(limit: int = 100): return {"ok": True, "records": DB["records"][-limit:]}

@app.post("/api/session")
async def session():
    return {"ok": True, "session": DB["session"]}

# ---------------- 后台 ----------------
@app.get("/admin", response_class=HTMLResponse)
def admin():
    return f"""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<title>生成池 · 后台</title>
<style>body{{background:#0b0e14;color:#dbe2f0;font-family:system-ui;padding:24px}}
table{{border-collapse:collapse;width:100%}}td,th{{border-bottom:1px solid #222a3a;padding:8px;text-align:left}}
.tag{{background:#1c2432;border-radius:6px;padding:2px 8px;font-size:12px}}</style></head><body>
<h2>生成池 · 后台</h2>
<p><span class="tag">服务 {len(DB['accounts'])} 账号</span> <span class="tag">{len(DB['tasks'])} 任务</span>
<span class="tag">key {API_KEY[:6]}…</span></p>
<h3>账号池</h3><table><tr><th>id</th><th>标签</th><th>状态</th><th>使用次数</th></tr>
{''.join(f"<tr><td>{a['id']}</td><td>{a['label']}</td><td>{'正常' if a['ok'] else '异常'}</td><td>{a['use_count']}</td></tr>" for a in DB['accounts']) or '<tr><td colspan=4>还没有账号</td></tr>'}
</table>
<h3>最近任务</h3><table><tr><th>时间</th><th>类型</th><th>状态</th><th>提示词</th></tr>
{''.join(f"<tr><td>{time.strftime('%H:%M:%S', time.localtime(t['created']))}</td><td>{t['kind']}</td><td>{t['state']}</td><td>{t['prompt'][:40]}</td></tr>" for t in DB['tasks'][-20:]) or '<tr><td colspan=4>暂无</td></tr>'}
</table></body></html>"""

# ---------------- Muse 连接诊断 ----------------
@app.get("/api/muse/status")
def muse_status(authorization: Optional[str] = Header(default=None)):
    if authorization is not None:
        require_key(authorization)
    accs = MUSE_STORE.load() if MUSE_OK else []
    return {"ok": MUSE_OK, "museLayer": MUSE_OK, "error": None if MUSE_OK else _MUSE_IMPORT_ERROR,
            "network": NETWORK, "accounts": [{k: v for k, v in a.items() if k != "cookies"} for a in accs],
            "count": len(accs)}

@app.get("/api/muse/session")
def muse_session(account: Optional[str] = None, authorization: Optional[str] = Header(default=None)):
    require_key(authorization)
    if not MUSE_OK:
        raise HTTPException(503, _MUSE_IMPORT_ERROR)
    accs = MUSE_STORE.load()
    acc = next((a for a in accs if a["id"] == account), accs[0] if accs else None)
    if not acc:
        raise HTTPException(404, "没有可用账号")
    try:
        cli = _muse_client_for(acc)
        s = cli.session()
        chk = cli.auth_check()
        return {"ok": True, "account": acc["id"], "session": s, "identity": cli.identity.__dict__,
                "authCheck": chk, "cookies": len(cli.cookies_for_store())}
    except MuseSessionNotAssigned as e:
        return {"ok": False, "code": e.code, "message": e.message}
    except MuseAuthError as e:
        _touch_account(acc, ok=False, note=e.message)
        return {"ok": False, "code": e.code, "message": e.message}
    except MuseError as e:
        return {"ok": False, "code": e.code, "message": e.message}

@app.post("/api/muse/check")
def muse_check(authorization: Optional[str] = Header(default=None)):
    require_key(authorization)
    if not MUSE_OK:
        raise HTTPException(503, _MUSE_IMPORT_ERROR)
    results = []
    for acc in MUSE_STORE.load():
        if not acc.get("cookies"):
            results.append({"id": acc.get("id"), "ok": False, "reason": "no_cookies"}); continue
        try:
            cli = _muse_client_for(acc)
            cli.session()
            results.append({"id": acc.get("id"), "ok": True, "viewer": cli.identity.viewer_id,
                            "expires_at": cli.identity.session_expires_at})
            _touch_account(acc, ok=True, cookies=json.dumps(cli.cookies_for_store(), ensure_ascii=False))
        except MuseError as e:
            results.append({"id": acc.get("id"), "ok": False, "code": e.code, "reason": e.message})
            _touch_account(acc, ok=False, note=e.message)
    return {"ok": True, "results": results}

@app.get("/api/netcheck/proxy")
def netcheck_proxy(authorization: Optional[str] = Header(default=None)):
    require_key(authorization)
    if not MUSE_OK:
        return {"ok": False, "error": _MUSE_IMPORT_ERROR}
    accs = MUSE_STORE.load()
    if not accs:
        return {"ok": False, "error": "no_account"}
    cli = _muse_client_for(accs[0])
    egress = check_egress(cli)
    policy = cdn_policy(str(egress.get("country") or ""), NETWORK.get("cn_policy", "warn"))
    return {"ok": True, "egress": egress, "policy": policy, "proxy": NETWORK.get("proxy_url")}

# ---------------- 占位图（无依赖 PNG） ----------------
def _placeholder_png(text: str, w: int, h: int) -> bytes:
    import zlib
    def chunk(tag: bytes, data: bytes) -> bytes:
        return len(data).to_bytes(4, "big") + tag + data + (zlib.crc32(tag + data) & 0xFFFFFFFF).to_bytes(4, "big")
    seed = int(hashlib.sha256(text.encode("utf-8")).hexdigest()[:8], 16)
    r, g, b = (seed & 0xFF), ((seed >> 8) & 0xFF), ((seed >> 16) & 0xFF)
    raw = b"".join(b"\x00" + bytes([r, g, b] * w) for _ in range(h))
    ihdr = w.to_bytes(4, "big") + h.to_bytes(4, "big") + bytes([8, 2, 0, 0, 0])
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 6)) + chunk(b"IEND", b"")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=int(os.environ.get("POOL_PORT", "18610")))
