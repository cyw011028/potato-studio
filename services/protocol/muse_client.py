"""
muse_client.py —— 协议池侧（对应 MuseProtocol 的 muse_ai 包：auth / client / transport / wire / routes / media / filesystem / noise）

逆向得到的包结构（Nuitka 字符串里的模块名）：
    muse_ai.auth        登录/OTP/保管会话
    muse_ai.client      主客户端
    muse_ai.transport   HTTP/WS 传输
    muse_ai.wire        协议编解码
    muse_ai.routes      路由表
    muse_ai.media       媒体收发
    muse_ai.attachments 附件
    muse_ai.filesystem  文件系统订阅（/api/fs/subscribe）
    muse_ai.noise       反检测/噪声

本文件实现其中可在服务端复用的部分：会话列表、身份校验、hatch 唤醒、ping、附件/媒体、
以及"协议优先级"调度（main session 优先，新会话兜底）。

凭证来自 protocol/config.json 的 accounts[].state_dir/cookies.json，
与老接口共用代理（pool/data/muse-network.json）。
"""
from __future__ import annotations

import json, os, time, hashlib
from pathlib import Path
from typing import Any, Dict, List, Optional

try:
    import requests
except Exception:
    requests = None

BASE = "https://muse.ai"
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36")


class ProtocolError(Exception):
    def __init__(self, code: str, message: str = "", **ctx):
        super().__init__(message or code)
        self.code, self.message, self.ctx = code, message or code, ctx


# 协议池用到的 Muse 路由（与逆向字符串一致）
ROUTES = {
    "session":      ("GET",  "/api/session"),
    "session_list": ("GET",  "/api/session/list"),
    "auth_check":   ("POST", "/api/auth/check"),
    "ping":         ("GET",  "/api/ping"),
    "hatch_token":  ("POST", "/api/hatch/token"),
    "hatch_wake":   ("POST", "/api/hatch/vm/wake"),
    "fs_subscribe": ("POST", "/api/fs/subscribe"),
    "consent":      ("GET",  "/api/consent/status"),
    "thread_new":   ("POST", "/thread/new"),
}


def sha_id(*parts: Any) -> str:
    return hashlib.sha256("|".join(str(p) for p in parts).encode()).hexdigest()[:32]


class ProtocolSession:
    """一个协议账号的会话体（对应 state-<name>/cookies.json + auth-verified.json）"""

    def __init__(self, name: str, state_dir: Path, proxy: Optional[str] = None):
        self.name = name
        self.dir = Path(state_dir)
        self.dir.mkdir(parents=True, exist_ok=True)
        self.proxy = proxy
        self.cookies: Dict[str, str] = self._load_cookies()
        self.revision: Optional[str] = self._load_revision()
        self.identity: Dict[str, Any] = {}
        self.s = self._build()

    # ---- 磁盘 ----
    def _load_cookies(self) -> Dict[str, str]:
        f = self.dir / "cookies.json"
        if f.exists():
            try:
                d = json.loads(f.read_text(encoding="utf-8"))
                return d if isinstance(d, dict) else {}
            except Exception:
                return {}
        return {}

    def _load_revision(self) -> Optional[str]:
        f = self.dir / "auth-verified.json"
        if f.exists():
            try:
                return (json.loads(f.read_text(encoding="utf-8")) or {}).get("revision")
            except Exception:
                return None
        return None

    def save(self) -> None:
        (self.dir / "cookies.json").write_text(json.dumps(self.cookies, ensure_ascii=False, indent=2), encoding="utf-8")
        if self.revision:
            (self.dir / "auth-verified.json").write_text(json.dumps({"revision": self.revision}), encoding="utf-8")

    # ---- 传输 ----
    def _build(self):
        if requests is None:
            raise ProtocolError("dependency_missing", "需要 requests：pip install requests")
        s = requests.Session()
        s.headers.update({"User-Agent": UA, "Accept": "application/json", "Origin": BASE, "Referer": f"{BASE}/"})
        for k, v in self.cookies.items():
            s.cookies.set(k, v, domain=".muse.ai")
        return s

    def call(self, key: str, *, json_body: Any = None, method: Optional[str] = None, params: Dict[str, Any] = None) -> Any:
        if key not in ROUTES:
            raise ProtocolError("route_not_mapped", f"未映射的路由 {key}", known=list(ROUTES))
        m, path = ROUTES[key]
        m = method or m
        proxies = {"http": self.proxy, "https": self.proxy} if self.proxy else None
        try:
            r = self.s.request(m, BASE + path, json=json_body, params=params, timeout=30,
                               allow_redirects=False, proxies=proxies)
        except Exception as e:
            raise ProtocolError("transport_failed", str(e), route=key) from e
        if r.status_code == 401:
            raise ProtocolError("session_expired", "会话认证失败 (/api/session HTTP 401)", route=key)
        if r.status_code == 403:
            raise ProtocolError("access_denied", "访问被拒绝：检查出口/地区限制", route=key)
        if r.status_code >= 500:
            raise ProtocolError("upstream_failed", f"上游 {r.status_code}", route=key)
        try:
            return r.json()
        except Exception:
            raise ProtocolError("invalid_json", f"{key} 返回非 JSON", route=key, status=r.status_code)

    # ---- 会话 ----
    def ensure_session(self) -> Dict[str, Any]:
        d = self.call("session")
        assigned = (d.get("assigned") or d.get("session") or {}) if isinstance(d, dict) else {}
        sid = (assigned.get("id") if isinstance(assigned, dict) else None) or (d.get("session_id") if isinstance(d, dict) else None)
        if not sid:
            raise ProtocolError("session_not_assigned", "未返回 assigned 会话；请在官网检查账号/工作区状态")
        self.identity = {
            "session_id": str(sid),
            "viewer_id": str(d.get("viewer_id") or assigned.get("viewer_id") or "") or None,
            "type": d.get("type") or assigned.get("type"),
            "expires_at": assigned.get("expires_at") or d.get("expires_at"),
            "main_session_id": d.get("mainSessionId") or d.get("main_session_id"),
        }
        self.revision = sha_id(self.identity.get("viewer_id"), self.identity.get("session_id"))
        self.cookies = {c.name: c.value for c in self.s.cookies if "muse.ai" in (c.domain or "")} or self.cookies
        self.save()
        return self.identity

    def list_sessions(self) -> List[Dict[str, Any]]:
        d = self.call("session_list")
        return d.get("sessions") if isinstance(d, dict) else (d or [])

    def verify_identity(self, expected_viewer: Optional[str] = None) -> bool:
        d = self.call("auth_check", json_body={})
        viewer = (d or {}).get("viewer_id")
        if expected_viewer and viewer and viewer != expected_viewer:
            raise ProtocolError("identity_mismatch", f"viewer 不一致：{expected_viewer} ≠ {viewer}")
        return True

    def pick_session(self, strategy: str = "main_first") -> Dict[str, Any]:
        """
        协议优先级（对应逆向里的 main_session / newer_protocol_session / pinned_session）：
          main_first  主会话优先，没有则取最晚创建
          newest      总是取最新
          pinned      取 pinned_session（若列表里带 pinned 标记）
        """
        self.ensure_session()
        sessions = self.list_sessions() or []
        if not sessions:
            return self.identity
        if strategy == "pinned":
            for s in sessions:
                if s.get("pinned"):
                    return s
        if strategy == "newest":
            return sorted(sessions, key=lambda s: s.get("created_at") or 0, reverse=True)[0]
        main_id = self.identity.get("main_session_id")
        for s in sessions:
            if s.get("id") and s.get("id") == main_id:
                return s
        return sorted(sessions, key=lambda s: s.get("created_at") or 0, reverse=True)[0]

    # ---- 运行态 ----
    def ping(self) -> bool:
        try:
            self.call("ping"); return True
        except ProtocolError:
            return False

    def wake(self) -> Dict[str, Any]:
        token = self.call("hatch_token", json_body={}) or {}
        return self.call("hatch_wake", json_body={"token": (token or {}).get("token")}) or {}

    def thread_new(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        return self.call("thread_new", json_body=payload) or {}


# --------------------------------------------------------------------------- #
# 账号注册表（config.json 里的 accounts[]）
# --------------------------------------------------------------------------- #
class ProtocolRegistry:
    def __init__(self, data_dir: Path):
        self.dir = Path(data_dir)
        self.cfg_file = self.dir / "config.json"
        self.cfg = self._load()

    def _load(self) -> Dict[str, Any]:
        if self.cfg_file.exists():
            try:
                return json.loads(self.cfg_file.read_text(encoding="utf-8"))
            except Exception:
                pass
        cfg = {"port": int(os.environ.get("MC_PROTOCOL_PORT", "18611")),
               "api_key": os.environ.get("MUSE2API_KEY", "dev-protocol-key"),
               "proxy_mode": "custom", "accounts": [], "proxy": os.environ.get("ALL_PROXY", "")}
        self.cfg_file.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8")
        return cfg

    def accounts(self) -> List[Dict[str, Any]]:
        return self.cfg.get("accounts") or []

    def session_for(self, name: Optional[str] = None) -> ProtocolSession:
        accs = self.accounts()
        if not accs:
            raise ProtocolError("no_account", "协议池还没有账号，请先在 config.json 里加 accounts[]")
        acc = next((a for a in accs if a.get("name") == name), accs[0])
        proxy = self.cfg.get("proxy") if self.cfg.get("proxy_mode") == "custom" else None
        return ProtocolSession(acc["name"], self.dir / acc.get("state_dir", f"state-{acc['name']}"), proxy)

    def import_cookies(self, name: str, cookies: Dict[str, str]) -> Dict[str, Any]:
        """从老接口导出一份 cookie 给协议池用（逆向里 pool_account_id 的关联）"""
        state = self.dir / f"state-{name}"
        state.mkdir(parents=True, exist_ok=True)
        (state / "cookies.json").write_text(json.dumps(cookies, ensure_ascii=False, indent=2), encoding="utf-8")
        if not any(a.get("name") == name for a in self.accounts()):
            self.cfg.setdefault("accounts", []).append({"name": name, "state_dir": f"state-{name}", "pool_account_id": None})
            self.cfg_file.write_text(json.dumps(self.cfg, ensure_ascii=False, indent=2), encoding="utf-8")
        return {"ok": True, "name": name, "cookies": len(cookies)}
