"""
muse_connection.py —— 连接 Muse 的能力（账号池侧，对应 MusePool 内部 MuseEngine / MuseAuth / MuseIdentity）

逆向来源（全部为二进制字符串实测）：
  会话   GET  https://muse.ai/api/session                （credentials: include，返回 assigned 会话）
         GET  https://muse.ai/api/session/list
         POST https://muse.ai/api/auth/check
  账号   POST https://muse.ai/api/auth/save-account
         POST https://muse.ai/api/auth/native/{send-otp,confirm-otp,restart}
         GET  https://muse.ai/api/consent/status
  运行   POST https://muse.ai/api/hatch/token
         POST https://muse.ai/api/hatch/vm/wake
         GET  https://muse.ai/api/ping
         POST https://muse.ai/api/fs/subscribe
         GET  https://muse.ai/api/idea-cards/media/
         POST https://muse.ai/thread/new
         GET  https://muse.ai/api/account-deletions/orphans
  身份   viewer_id / session_id / session_expires_at / sessionType / mainSessionId
         muse_user_key / vm_key / identity_key / login_identity
  错误   MuseAuthError / MuseFetchError / MuseGenerationError / MuseIdentityDispatchError
         MuseIdentityMismatchError / MuseModelRefusalError / MuseNetworkPolicyError / MuseSessionNotAssigned
  策略   账号并发 MUSE2API_ACCOUNT_CONCURRENCY、登录到期预警 LOGIN_EXPIRY_WARNING_SECONDS、
         保活 KEEPALIVE_STATE/KEEPALIVE_LOCK、出口代理 muse-network.json、CN 策略 warn

已知不确定项（逆向只能到这一步）：
  * 生成接口：只看到 /thread/new（对话式线程）。Muse 的出图/出视频走线程内的动作，
    具体路径需抓一次真实请求；因此这里用 ROUTES 可配置表，未映射时抛
    MuseGenerationError("route_not_mapped") 并给出补法。
"""
from __future__ import annotations

import json, os, re, time, threading, uuid, hashlib
from dataclasses import dataclass, field, asdict
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

try:
    import requests
except Exception:  # 允许无 requests 时只做纯数据操作（导入不炸）
    requests = None

BASE = "https://muse.ai"
AUTH_HOST = "https://auth.muse.ai"
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36")

# 关键 cookie（名字按前缀匹配；实际名单由首次登录抓取后固化到账号记录里）
ESSENTIAL_COOKIE_HINTS = ("session", "auth", "viewer", "token", "__Host", "__Secure", "cf_clearance")

REFUSAL_RE = re.compile(
    r"方案|选项|拆成|重拆|建议改|请选择|請選擇|请确认|以[^。！？]{1,14}为准|"
    r"生成不了|cannot|can't|won't (?:generate|create|make)", re.I)

# 需要真实抓包补齐的路由表：key → (method, path)
ROUTES: Dict[str, Tuple[str, str]] = {
    "session":       ("GET",  "/api/session"),
    "session_list":  ("GET",  "/api/session/list"),
    "auth_check":    ("POST", "/api/auth/check"),
    "ping":          ("GET",  "/api/ping"),
    "hatch_token":   ("POST", "/api/hatch/token"),
    "hatch_wake":    ("POST", "/api/hatch/vm/wake"),
    "consent":       ("GET",  "/api/consent/status"),
    "thread_new":    ("POST", "/thread/new"),
    "fs_subscribe":  ("POST", "/api/fs/subscribe"),
    # 下面三条是生成入口：形态已知（走线程），路径待抓包确认
    "generate_image": ("POST", "/thread/new"),
    "generate_video": ("POST", "/thread/new"),
    "regenerate":     ("POST", "/thread/new"),
}

# 自动应用挖掘/抓包得到的补丁（存在即覆盖，无需手工改代码）
_PATCH_FILE = Path(os.environ.get("MUSE_ROUTES_PATCH", "muse-routes.patch.json"))
if _PATCH_FILE.exists():
    try:
        _p = json.loads(_PATCH_FILE.read_text(encoding="utf-8"))
        for _k, _v in (_p.get("probed") or {}).items():
            if isinstance(_v, dict) and _v.get("path"):
                ROUTES[_k] = (_v.get("method", "POST"), _v["path"])
        for _k in ("generate_image", "generate_video", "regenerate"):
            _v = _p.get(_k)
            if isinstance(_v, dict) and _v.get("path"):
                ROUTES[_k] = (_v.get("method", "POST"), _v["path"])
    except Exception:
        pass


# --------------------------------------------------------------------------- #
# 错误体系（与逆向得到的类名一一对应）
# --------------------------------------------------------------------------- #
class MuseError(Exception):
    code = "muse_error"
    def __init__(self, message: str = "", **ctx):
        super().__init__(message or self.code)
        self.message = message or self.code
        self.ctx = ctx

class MuseAuthError(MuseError):            code = "auth_failed"
class MuseFetchError(MuseError):           code = "fetch_failed"
class MuseGenerationError(MuseError):      code = "generation_failed"
class MuseIdentityDispatchError(MuseError):code = "identity_dispatch_failed"
class MuseIdentityMismatchError(MuseError):code = "identity_mismatch"
class MuseModelRefusalError(MuseError):    code = "model_refusal"
class MuseNetworkPolicyError(MuseError):   code = "network_policy"
class MuseSessionNotAssigned(MuseError):   code = "session_not_assigned"


# --------------------------------------------------------------------------- #
# 请求层
# --------------------------------------------------------------------------- #
@dataclass
class Identity:
    viewer_id: Optional[str] = None
    session_id: Optional[str] = None
    session_expires_at: Optional[int] = None
    session_type: Optional[str] = None
    main_session_id: Optional[str] = None
    muse_user_key: Optional[str] = None
    vm_key: Optional[str] = None
    login_identity: Optional[str] = None

    @property
    def key(self) -> str:
        raw = f"{self.viewer_id}|{self.muse_user_key}|{self.session_id}"
        return hashlib.sha256(raw.encode()).hexdigest()[:32]


class MuseClient:
    """一个账号一套 cookie 的轻量客户端。proxy 形如 http://127.0.0.1:7897"""

    def __init__(self, cookies: Dict[str, str], proxy: Optional[str] = None, timeout: int = 30):
        if requests is None:
            raise MuseError("需要 requests：pip install requests")
        self.cookies = dict(cookies or {})
        self.timeout = timeout
        self.proxies = {"http": proxy, "https": proxy} if proxy else None
        self.s = requests.Session()
        self.s.headers.update({
            "User-Agent": UA,
            "Accept": "application/json, text/plain, */*",
            "Origin": BASE,
            "Referer": f"{BASE}/",
        })
        for k, v in self.cookies.items():
            self.s.cookies.set(k, v, domain=".muse.ai")
        self.identity = Identity()

    # ---- 基础 ----
    def _call(self, key_or_path: str, *, method: Optional[str] = None, json_body: Any = None,
              params: Dict[str, Any] = None, expect_json: bool = True) -> Any:
        if key_or_path.startswith("/"):
            path, m = key_or_path, (method or "GET")
        else:
            if key_or_path not in ROUTES:
                raise MuseGenerationError(f"route_not_mapped:{key_or_path}",
                                          hint="按 README/09 文档抓一次真实请求，把路径补进 ROUTES")
            m, path = ROUTES[key_or_path]
            m = method or m
        url = BASE + path
        try:
            r = self.s.request(m, url, json=json_body, params=params, timeout=self.timeout,
                               allow_redirects=False, proxies=self.proxies)
        except Exception as e:
            raise MuseFetchError(f"网络请求失败({type(e).__name__})", url=url) from e

        if r.status_code == 401:
            raise MuseAuthError("会话认证失败 (/api/session HTTP 401)：该账号登录已失效，请重新登录",
                                url=url, status=401)
        if r.status_code >= 500:
            raise MuseFetchError(f"上游 {r.status_code}", url=url, status=r.status_code)
        if r.status_code == 403:
            raise MuseNetworkPolicyError("访问被拒绝：检查账号出口/地区限制（不能据此判定 Cookie 失效）",
                                         url=url, status=403)
        if expect_json:
            try:
                return r.json()
            except Exception:
                raise MuseFetchError(f"/api/session HTTP {r.status_code} 返回非 JSON；会话状态未确认",
                                     url=url, status=r.status_code, body=r.text[:200])
        return r

    # ---- 会话 ----
    def session(self) -> Dict[str, Any]:
        data = self._call("session")
        if not isinstance(data, dict):
            raise MuseFetchError("session 返回结构异常")
        assigned = data.get("assigned") or data.get("session") or data
        sid = (assigned.get("id") or assigned.get("session_id") or data.get("session_id")) if isinstance(assigned, dict) else None
        exp = (assigned.get("expires_at") or assigned.get("exp") or data.get("expires_at")) if isinstance(assigned, dict) else None
        viewer = data.get("viewer_id") or (assigned.get("viewer_id") if isinstance(assigned, dict) else None)
        if not sid:
            raise MuseSessionNotAssigned("未返回 assigned 会话；请在官网检查账号/工作区状态")
        self.identity.session_id = str(sid)
        self.identity.viewer_id = str(viewer) if viewer else self.identity.viewer_id
        self.identity.session_expires_at = int(exp) if exp else None
        self.identity.session_type = data.get("type") or (assigned.get("type") if isinstance(assigned, dict) else None)
        self.identity.main_session_id = data.get("mainSessionId") or data.get("main_session_id")
        return data

    def session_list(self) -> List[Dict[str, Any]]:
        d = self._call("session_list")
        return d.get("sessions") if isinstance(d, dict) else (d or [])

    def auth_check(self) -> Dict[str, Any]:
        """与逆向里的浏览器脚本等价：POST /api/auth/check → {ok, viewer_id}"""
        try:
            d = self._call("auth_check", json_body={})
        except MuseError:
            return {"ok": False}
        if isinstance(d, dict) and d.get("viewer_id"):
            self.identity.viewer_id = str(d["viewer_id"])
        return d if isinstance(d, dict) else {"ok": False}

    def ping(self) -> bool:
        try:
            self._call("ping"); return True
        except MuseError:
            return False

    def hatch_token(self) -> Dict[str, Any]:
        return self._call("hatch_token", json_body={}) or {}

    def wake_vm(self, vm_key: Optional[str] = None) -> Dict[str, Any]:
        return self._call("hatch_wake", json_body={"vm_key": vm_key or self.identity.vm_key}) or {}

    def consent(self) -> Dict[str, Any]:
        return self._call("consent") or {}

    def cookies_for_store(self) -> Dict[str, str]:
        """回写最新 cookie（可能被上游 Set-Cookie 刷新）"""
        out = {}
        for c in self.s.cookies:
            if "muse.ai" in (c.domain or ""):
                out[c.name] = c.value
        return out or self.cookies

    # ---- 身份一致性（MuseIdentityMismatchError 的业务） ----
    def verify_identity(self, expected: Optional[Dict[str, Any]] = None) -> bool:
        expected = expected or {}
        if expected.get("viewer_id") and self.identity.viewer_id and expected["viewer_id"] != self.identity.viewer_id:
            raise MuseIdentityMismatchError(
                f"身份不一致：期望 viewer {expected['viewer_id']}，实际 {self.identity.viewer_id}",
                expected=expected.get("viewer_id"), actual=self.identity.viewer_id)
        return True

    # ---- 生成（形态已知，路径待抓包） ----
    def generate_image(self, prompt: str, images: List[str] = None, params: Dict[str, Any] = None) -> Dict[str, Any]:
        body = {"kind": "image", "prompt": prompt, "images": images or [], "params": params or {}}
        return self._generate(body)

    def generate_video(self, prompt: str, images: List[str] = None, params: Dict[str, Any] = None) -> Dict[str, Any]:
        body = {"kind": "video", "prompt": prompt, "images": images or [], "params": params or {}}
        return self._generate(body)

    def _generate(self, body: Dict[str, Any]) -> Dict[str, Any]:
        try:
            data = self._call("generate_image" if body["kind"] == "image" else "generate_video", json_body=body)
        except MuseGenerationError as e:
            raise e
        except MuseError:
            raise
        # 拒答识别（REFUSAL_PHRASES）
        text = json.dumps(data, ensure_ascii=False)
        if REFUSAL_RE.search(text):
            raise MuseModelRefusalError("模型拒绝或要求澄清", snippet=text[:300])
        return data if isinstance(data, dict) else {"raw": data}


# --------------------------------------------------------------------------- #
# 账号存储（18 个字段，与 pool/data/accounts.json 实测一致）
# --------------------------------------------------------------------------- #
ACCOUNT_FIELDS = ("id", "label", "cookies", "cookies_exp", "expires_at", "expiry_anchor", "enabled",
                  "created_at", "last_used", "last_keepalive", "use_count", "ok", "note", "synced_at",
                  "identity", "login_identity", "muse_user_key", "vm_key", "vm_seen", "checked_at")


class AccountStore:
    def __init__(self, path: Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()

    def load(self) -> List[Dict[str, Any]]:
        if self.path.exists():
            try:
                return json.loads(self.path.read_text(encoding="utf-8")) or []
            except Exception:
                return []
        return []

    def save(self, accounts: List[Dict[str, Any]]) -> None:
        with self._lock:
            self.path.write_text(json.dumps(accounts, ensure_ascii=False, indent=2), encoding="utf-8")

    def upsert(self, acc: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            accounts = self.load()
            for i, a in enumerate(accounts):
                if a.get("id") == acc.get("id"):
                    accounts[i] = {**a, **acc}
                    self.save(accounts)
                    return accounts[i]
            base = {k: None for k in ACCOUNT_FIELDS}
            base.update(acc)
            base.setdefault("created_at", int(time.time()))
            accounts.append(base)
            self.save(accounts)
            return base

    def pick_enabled(self, exclude: Iterable[str] = ()) -> Optional[Dict[str, Any]]:
        ex = set(exclude)
        cands = [a for a in self.load() if a.get("enabled", True) and a.get("ok", True)
                 and a.get("cookies") and a.get("id") not in ex]
        cands.sort(key=lambda a: (a.get("use_count") or 0, a.get("last_used") or 0))
        return cands[0] if cands else None


# --------------------------------------------------------------------------- #
# 登录：用真实浏览器拿 cookie（Playwright，channel=chrome）
# --------------------------------------------------------------------------- #
def login_with_browser(account_label: str, store: AccountStore, proxy: Optional[str] = None,
                       cdp_port: Optional[int] = None, timeout_sec: int = 300) -> Dict[str, Any]:
    """
    打开一个干净浏览器窗口让用户登录 muse.ai，登录成功后把 cookie + 身份落库。
    优先用 CDP 连接已有 Chrome（--remote-debugging-port），没有则自己 launch。
    """
    try:
        from playwright.sync_api import sync_playwright
    except Exception as e:
        raise MuseError(f"需要 playwright：pip install playwright（{e}）")

    captured: Dict[str, Any] = {}
    cache_dir = store.path.parent / "muse-browser-cache"
    cache_dir.mkdir(parents=True, exist_ok=True)
    launch_args = [
        "--disable-quic",
        "--disable-blink-features=AutomationControlled",
        "--disable-background-networking",
        "--no-first-run",
        "--no-default-browser-check",
        "--window-size=1120,760",
    ]
    if proxy:
        launch_args.append(f"--proxy-server={proxy}")
    with sync_playwright() as p:
        if cdp_port:
            browser = p.chromium.connect_over_cdp(f"http://127.0.0.1:{cdp_port}")
            ctx = browser.contexts[0] if browser.contexts else browser.new_context()
            page = ctx.pages[0] if ctx.pages else ctx.new_page()
            owned = False
        else:
            try:
                ctx = p.chromium.launch_persistent_context(
                    user_data_dir=str(cache_dir),
                    channel="chrome",
                    headless=False,
                    locale="en-US",
                    args=launch_args,
                )
                try:
                    ctx.clear_cookies(domain="muse.ai")
                except Exception:
                    pass
                browser = ctx
                page = ctx.pages[0] if ctx.pages else ctx.new_page()
                owned = True
            except Exception:
                browser = p.chromium.launch(channel="chrome", headless=False, args=launch_args)
                ctx = browser.new_context(locale="en-US")
                page = ctx.new_page()
                owned = True

        page.goto(f"{BASE}/", wait_until="domcontentloaded", timeout=60000)
        deadline = time.time() + timeout_sec
        while time.time() < deadline:
            page.wait_for_timeout(2000)
            # 与逆向脚本等价：/api/session 能拿到 assigned 会话即视为登录成功
            try:
                found = page.evaluate("""async () => {
                  try {
                    const r = await fetch('/api/session', {credentials:'include', cache:'no-store', redirect:'error'});
                    const t = await r.text();
                    let j = null; try { j = JSON.parse(t); } catch {}
                    let viewer = null;
                    if (r.status === 200) {
                      try {
                        const v = await fetch('/api/auth/check', {method:'POST', credentials:'include', cache:'no-store', redirect:'error'});
                        if (v.status === 200) { const d = await v.json(); if (d && (d.ok === true || d.ok === undefined)) viewer = d.viewer_id || null; }
                      } catch (e) {}
                    }
                    return {status: r.status, json: j, viewer};
                  } catch (e) { return {status: 0, error: String(e)}; }
                }""")
                if found and found.get("status") == 200 and isinstance(found.get("json"), dict):
                    j = found["json"] or {}
                    assigned = j.get("assigned") or j.get("session") or {}
                    sid = (assigned.get("id") if isinstance(assigned, dict) else None) or j.get("session_id")
                    if sid:
                        cookies = {c["name"]: c["value"] for c in ctx.cookies()
                                   if "muse.ai" in (c.get("domain") or "")}
                        captured = {"session_id": sid, "viewer_id": found.get("viewer") or j.get("viewer_id"),
                                    "expires_at": (assigned.get("expires_at") if isinstance(assigned, dict) else None) or j.get("expires_at"),
                                    "cookies": cookies}
                        break
            except Exception:
                continue

        if owned:
            browser.close()

    if not captured:
        raise MuseAuthError("登录窗口已关闭或未完成登录：请先在 muse.ai 走完新手引导、能正常聊天后再点添加")

    ident = Identity(
        viewer_id=str(captured.get("viewer_id")) if captured.get("viewer_id") else None,
        session_id=str(captured["session_id"]),
        session_expires_at=int(captured["expires_at"]) if captured.get("expires_at") else None,
        login_identity=str(captured.get("viewer_id")),
        muse_user_key=str(captured.get("viewer_id")),
    )
    expiry = ident.session_expires_at or (int(time.time()) + 7 * 86400)
    acc = store.upsert({
        "id": hashlib.sha256(f"{account_label}:{ident.key}".encode()).hexdigest()[:12],
        "label": account_label or f"muse-{int(time.time())}",
        "cookies": json.dumps(captured["cookies"], ensure_ascii=False),
        "cookies_exp": expiry,
        "expires_at": expiry,
        "expiry_anchor": int(time.time()),
        "enabled": True,
        "ok": True,
        "note": "browser-login",
        "synced_at": int(time.time()),
        "checked_at": int(time.time()),
        "identity": asdict(ident),
        "login_identity": ident.login_identity,
        "muse_user_key": ident.muse_user_key,
        "vm_key": None,
        "vm_seen": int(time.time()),
    })
    return acc


# --------------------------------------------------------------------------- #
# 保活：定期续签 /api/session，写回 expires_at，失效标 ok=False
# --------------------------------------------------------------------------- #
class KeepAlive(threading.Thread):
    daemon = True
    def __init__(self, store: AccountStore, interval: int = 600, warn_secs: int = 86400):
        super().__init__(name="muse-keepalive")
        self.store = store
        self.interval = interval
        self.warn_secs = int(os.environ.get("LOGIN_EXPIRY_WARNING_SECONDS", warn_secs))
        self.stopped = threading.Event()

    def run(self) -> None:
        while not self.stopped.wait(self.interval):
            for acc in self.store.load():
                if not acc.get("enabled", True) or not acc.get("cookies"):
                    continue
                try:
                    raw_ck = acc.get("cookies")
                    ck = raw_ck if isinstance(raw_ck, dict) else json.loads(raw_ck or "{}")
                    cli = MuseClient(ck, proxy=os.environ.get("ALL_PROXY"))
                    cli.session()
                    exp = cli.identity.session_expires_at or acc.get("expires_at")
                    acc.update({
                        "cookies": json.dumps(cli.cookies_for_store(), ensure_ascii=False),
                        "last_keepalive": int(time.time()),
                        "expires_at": exp,
                        "ok": True,
                        "identity": {**asdict(cli.identity)},
                    })
                    self.store.upsert(acc)
                except MuseAuthError as e:
                    acc["ok"] = False
                    acc["note"] = "session_expired: " + e.message
                    self.store.upsert(acc)
                except Exception:
                    continue

    def stop(self) -> None:
        self.stopped.set()


# --------------------------------------------------------------------------- #
# 出口 / 代理（muse-network.json 与 /api/netcheck/proxy 的业务）
# --------------------------------------------------------------------------- #
def load_network(path: Path) -> Dict[str, Any]:
    if Path(path).exists():
        try:
            return json.loads(Path(path).read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"proxy_url": os.environ.get("ALL_PROXY", ""), "cn_policy": "warn"}


def check_egress(client: MuseClient) -> Dict[str, Any]:
    """等价于 /api/netcheck：出口 IP/国家 + 代理是否生效"""
    try:
        d = client._call("/api/netcheck/proxy", method="GET")
        return {"ok": True, **(d if isinstance(d, dict) else {"raw": d})}
    except MuseError as e:
        return {"ok": False, "code": e.code, "message": e.message}


def cdn_policy(egress_country: str, cn_policy: str = "warn") -> Dict[str, Any]:
    """镜像/地区策略：cn_policy=block|warn|allow（逆向里 pool 用 warn）"""
    is_cn = (egress_country or "").upper() in {"CN", "CHINA"}
    if is_cn and cn_policy == "block":
        raise MuseNetworkPolicyError("出口在中国大陆且策略为 block，请切换代理")
    if is_cn and cn_policy == "warn":
        return {"warning": "出口在中国大陆，可能影响登录与生成质量"}
    return {}


if __name__ == "__main__":
    # 最小自检：无网也能验证导入与错误体系
    store = AccountStore(Path(os.environ.get("MUSE2API_HOME", "./data/pool")) / "data" / "accounts.json")
    print("accounts:", len(store.load()))
    for cls in (MuseAuthError, MuseFetchError, MuseGenerationError, MuseIdentityMismatchError, MuseModelRefusalError):
        print(cls.__name__, "→", cls.code)
