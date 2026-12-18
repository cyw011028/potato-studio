"""
services/publisher —— Potato 原生多平台发布引擎（基于原版 MusePublisher 补齐真实 Chrome 持久化登录与原生发布）
支持 9 大平台：抖音 / 小红书 / 视频号 / B站 / TikTok / YouTube / X / 今日头条 / 快手
"""
from __future__ import annotations

import json, os, re, socket, sqlite3, subprocess, sys, time, uuid, hashlib, threading
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Header, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

DATA = Path(os.environ.get("MC_PUBLISHER_DATA", "./data/publisher"))
DATA.mkdir(parents=True, exist_ok=True)
PROFILES_DIR = DATA / "profiles"
PROFILES_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = DATA / "publisher.sqlite3"
KEY = os.environ.get("MC_PUBLISHER_KEY", "potato-pub-local-key")
LIVE = os.environ.get("PUBLISH_LIVE", "1") == "1"
STEALTH_JS = Path(__file__).parent / "stealth.min.js"

SCHEMA = """
CREATE TABLE IF NOT EXISTS accounts(platform TEXT,name TEXT,state TEXT,checked REAL,first_login REAL,
  account_key TEXT, identity_hash TEXT, registry_slot_id TEXT,PRIMARY KEY(platform,name));
CREATE TABLE IF NOT EXISTS account_rename_pending(platform TEXT,name TEXT,new_name TEXT,login_file INTEGER,profile INTEGER,
  PRIMARY KEY(platform,name));
CREATE TABLE IF NOT EXISTS account_operations(
  id TEXT PRIMARY KEY, request_id TEXT UNIQUE, platform TEXT, name TEXT, phase TEXT, data TEXT);
CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY,ext TEXT,bytes INTEGER,hash TEXT,seconds REAL,created REAL,finished REAL);
CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,idem TEXT,created REAL,content TEXT,mode TEXT);
CREATE INDEX IF NOT EXISTS jobs_idem ON jobs(idem,created);
CREATE TABLE IF NOT EXISTS items(id TEXT PRIMARY KEY,job TEXT,platform TEXT,account TEXT,hash TEXT,state TEXT,
  created REAL,started REAL,finished REAL,submitted INTEGER DEFAULT 0,attempts INTEGER DEFAULT 0,message TEXT,url TEXT,
  authorization_retry_at REAL, verification_mode TEXT, verification_kind TEXT, verification_at REAL, account_key TEXT);
CREATE INDEX IF NOT EXISTS items_account ON items(platform,account,created);
CREATE TABLE IF NOT EXISTS publisher_worker_tickets (
  nonce_hash TEXT PRIMARY KEY, item TEXT NOT NULL, attempt INTEGER NOT NULL,
  request_digest TEXT NOT NULL, token_id TEXT NOT NULL, issued INTEGER NOT NULL,
  expires INTEGER NOT NULL, issuer INTEGER NOT NULL, recipient INTEGER NOT NULL,
  used INTEGER NOT NULL DEFAULT 0, UNIQUE(item,attempt));
CREATE TABLE IF NOT EXISTS platform_metrics (
  platform TEXT, account TEXT,
  followers INTEGER DEFAULT 0,
  views INTEGER DEFAULT 0,
  likes INTEGER DEFAULT 0,
  comments INTEGER DEFAULT 0,
  works INTEGER DEFAULT 0,
  sync_status TEXT DEFAULT 'never',
  sync_note TEXT DEFAULT '',
  synced_at REAL DEFAULT 0,
  PRIMARY KEY(platform, account)
);
CREATE TABLE IF NOT EXISTS platform_works (
  id TEXT PRIMARY KEY,
  platform TEXT,
  account TEXT,
  title TEXT,
  cover_url TEXT DEFAULT '',
  post_url TEXT DEFAULT '',
  published_at TEXT DEFAULT '',
  views INTEGER DEFAULT 0,
  likes INTEGER DEFAULT 0,
  comments INTEGER DEFAULT 0,
  collects INTEGER DEFAULT 0,
  shares INTEGER DEFAULT 0,
  synced_at REAL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS platform_daily (
  platform TEXT,
  account TEXT,
  day TEXT,
  views INTEGER DEFAULT 0,
  followers INTEGER DEFAULT 0,
  followers_delta INTEGER DEFAULT 0,
  likes INTEGER DEFAULT 0,
  comments INTEGER DEFAULT 0,
  collects INTEGER DEFAULT 0,
  shares INTEGER DEFAULT 0,
  interactions INTEGER DEFAULT 0,
  PRIMARY KEY(platform, account, day)
);
"""

PLATFORMS = [
    {"id": "douyin", "name": "抖音", "titleMax": 55, "descMax": 1000, "supportsCustomCover": True, "supportsSchedule": True, "enabled": True},
    {"id": "xhs", "name": "小红书", "titleMax": 20, "descMax": 1000, "supportsCustomCover": True, "supportsSchedule": True, "enabled": True},
    {"id": "channels", "name": "视频号", "titleMax": 22, "descMax": 1000, "supportsCustomCover": True, "supportsSchedule": True, "enabled": True},
    {"id": "bilibili", "name": "B站", "titleMax": 80, "descMax": 2000, "supportsCustomCover": True, "supportsSchedule": True, "enabled": True},
    {"id": "kuaishou", "name": "快手", "titleMax": 40, "descMax": 2000, "supportsCustomCover": True, "supportsSchedule": True, "enabled": True},
    {"id": "toutiao", "name": "今日头条", "titleMax": 30, "descMax": 5000, "supportsCustomCover": True, "supportsSchedule": True, "enabled": True},
    {"id": "tiktok", "name": "TikTok", "titleMax": 100, "descMax": 2200, "supportsCustomCover": True, "supportsSchedule": True, "enabled": True},
    {"id": "youtube", "name": "YouTube", "titleMax": 100, "descMax": 5000, "supportsCustomCover": True, "supportsSchedule": True, "enabled": True},
    {"id": "x", "name": "X", "titleMax": 0, "descMax": 280, "supportsCustomCover": False, "supportsSchedule": True, "enabled": True},
]

DEFAULT_LOGIN = {
    "douyin": "https://creator.douyin.com/",
    "xhs": "https://creator.xiaohongshu.com/login",
    "channels": "https://channels.weixin.qq.com/",
    "bilibili": "https://member.bilibili.com/",
    "kuaishou": "https://cp.kuaishou.com/",
    "toutiao": "https://mp.toutiao.com/",
    "tiktok": "https://www.tiktok.com/login?redirect_url=https%3A%2F%2Fwww.tiktok.com%2Ftiktokstudio",
    "youtube": "https://studio.youtube.com/",
    "x": "https://x.com/i/flow/login",
}

DEFAULT_UPLOAD = {
    "douyin": "https://creator.douyin.com/creator-micro/content/upload",
    "xhs": "https://creator.xiaohongshu.com/publish/publish",
    "channels": "https://channels.weixin.qq.com/platform/post/create",
    "bilibili": "https://member.bilibili.com/platform/upload/video/frame",
    "kuaishou": "https://cp.kuaishou.com/article/publish/video",
    "toutiao": "https://mp.toutiao.com/profile_v4/xigua/upload-video",
    "tiktok": "https://www.tiktok.com/tiktokstudio/upload",
    "youtube": "https://studio.youtube.com/",
    "x": "https://x.com/compose/post",
}

DEFAULT_DASHBOARD = {
    "douyin": "https://creator.douyin.com/creator-micro/home",
    "xhs": "https://creator.xiaohongshu.com/new/home",
    "channels": "https://channels.weixin.qq.com/platform",
    "bilibili": "https://member.bilibili.com/platform/home",
    "kuaishou": "https://cp.kuaishou.com/profile",
    "toutiao": "https://mp.toutiao.com/profile_v4/index",
    "tiktok": "https://www.tiktok.com/tiktokstudio",
    "youtube": "https://studio.youtube.com/",
    "x": "https://x.com/home",
}

DEFAULT_ANALYTICS_URL = {
    "douyin": "https://creator.douyin.com/creator-micro/data/stats/overview",
    "xhs": "https://creator.xiaohongshu.com/new/home",
    "channels": "https://channels.weixin.qq.com/platform/statistic/post",
    "bilibili": "https://member.bilibili.com/platform/data-up/index",
    "kuaishou": "https://cp.kuaishou.com/article/data/overview",
    "toutiao": "https://mp.toutiao.com/profile_v4/analysis/overview",
    "tiktok": "https://www.tiktok.com/tiktokstudio/analytics",
    "youtube": "https://studio.youtube.com/",
    "x": "https://x.com/i/account_analytics",
}

# 各平台登录成功后的创作者主页/已登录 URL 特征（命中且不含 login/passport/signin 即判定登录完成）
LOGGED_IN_HINTS = {
    "douyin": ("creator.douyin.com/creator-micro/",),
    "xhs": ("creator.xiaohongshu.com/new/home", "creator.xiaohongshu.com/creator/", "creator.xiaohongshu.com/publish", "creator.xiaohongshu.com/statistics"),
    "channels": ("channels.weixin.qq.com/platform",),
    "bilibili": ("member.bilibili.com/platform",),
    "kuaishou": ("cp.kuaishou.com/article", "cp.kuaishou.com/profile"),
    "toutiao": ("mp.toutiao.com/profile_v4",),
    "tiktok": ("tiktok.com/tiktokstudio", "tiktok.com/creator-center", "tiktok.com/foryou"),
    "youtube": ("studio.youtube.com/channel/",),
    "x": ("x.com/home", "twitter.com/home"),
}

LOGIN_EXCLUDE_KEYWORDS = ("/login", "signin", "passport.", "accounts.google.com", "/i/flow/login", "qrcode", "oauth", "verify")


def _find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def _is_logged_in_url(platform: str, url: str) -> bool:
    low = (url or "").lower()
    if not low.startswith("http"):
        return False
    if any(k in low for k in LOGIN_EXCLUDE_KEYWORDS):
        return False
    hints = LOGGED_IN_HINTS.get(platform) or ()
    return any(h in low for h in hints)


def _close_cdp_browser(port: int, pdir: Path) -> None:
    """优雅关闭本次登录专用的 Chrome 窗口（通过 CDP Browser.close，保留持久化 Cookie，不影响用户其他浏览器窗口）"""
    closed = False
    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            br = pw.chromium.connect_over_cdp(f"http://127.0.0.1:{port}", timeout=4000)
            try:
                cdp = br.new_browser_cdp_session()
                cdp.send("Browser.close")
                closed = True
            except Exception:
                for ctx in br.contexts:
                    for pg in ctx.pages:
                        try:
                            pg.close()
                        except Exception:
                            pass
                br.close()
                closed = True
    except Exception:
        pass
    if closed:
        return
    # 兜底：只关闭带本次专属 profileDir 参数的 Chrome 窗口进程，严禁影响用户其他 Chrome
    if os.name == "nt":
        try:
            key_path = str(pdir).replace("'", "''")
            ps = (
                f"Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | "
                f"Where-Object {{ $_.CommandLine -like '*{key_path}*' }} | "
                f"ForEach-Object {{ $_.Terminate() | Out-Null }}"
            )
            subprocess.run(["powershell", "-NoProfile", "-Command", ps], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=8)
        except Exception:
            pass


def _watch_login_and_autoclose(platform: str, name: str, port: int, pdir: Path, timeout_sec: int = 600) -> None:
    """后台监测登录窗口：检测到进入创作者主页后 1 秒内落盘登录态并立刻关闭可见窗口，深度趋势/作品交由后台无头线程静默同步"""
    deadline = time.time() + timeout_sec
    saw_cdp = False
    while time.time() < deadline:
        time.sleep(0.5)
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/json/list", timeout=1.2) as r:
                tabs = json.loads(r.read().decode("utf-8", errors="ignore"))
            saw_cdp = True
        except Exception:
            if saw_cdp:
                return
            continue

        matched_url = ""
        for t in tabs:
            if t.get("type") == "page" and _is_logged_in_url(platform, t.get("url", "")):
                matched_url = t.get("url", "")
                break
        if not matched_url:
            continue

        # 仅短暂等待 0.6s 确保登录 Cookie 写入，随后立即抓取已加载页面文本并秒关可见窗口
        time.sleep(0.6)
        metrics = None
        profile_info: Dict[str, Any] = {}
        state_file = pdir / "storage_state.json"
        try:
            from playwright.sync_api import sync_playwright
            with sync_playwright() as pw:
                br = pw.chromium.connect_over_cdp(f"http://127.0.0.1:{port}", timeout=4000)
                try:
                    for ctx in br.contexts:
                        try:
                            ctx.storage_state(path=str(state_file))
                        except Exception:
                            pass
                        for pg in ctx.pages:
                            if _is_logged_in_url(platform, pg.url):
                                try:
                                    txt = pg.inner_text("body", timeout=1200)[:8000]
                                    m = _extract_metrics_from_text(txt)
                                    if any(v > 0 for v in m.values()):
                                        metrics = m
                                    nick = _extract_nickname_from_text(platform, txt)
                                    if nick:
                                        profile_info["nickname"] = nick
                                except Exception:
                                    pass
                                break
                finally:
                    try:
                        cdp = br.new_browser_cdp_session()
                        cdp.send("Browser.close")
                    except Exception:
                        try:
                            br.close()
                        except Exception:
                            pass
        except Exception:
            pass
        # 兜底确保可见登录弹窗立即退出释放文件锁
        _close_cdp_browser(port, pdir)

        ts = time.time()
        with conn() as c:
            c.execute("UPDATE accounts SET state='ready', checked=? WHERE platform=? AND name=?", (ts, platform, name))
            if metrics:
                c.execute(
                    """INSERT INTO platform_metrics(platform,account,followers,views,likes,comments,works,sync_status,sync_note,synced_at)
                       VALUES(?,?,?,?,?,?,?,?,?,?)
                       ON CONFLICT(platform,account) DO UPDATE SET
                       followers=excluded.followers, views=excluded.views, likes=excluded.likes,
                       comments=excluded.comments, works=excluded.works,
                       sync_status='synced', sync_note='登录完成已秒关窗口，后台正在静默同步 30 天趋势与作品', synced_at=excluded.synced_at""",
                    (platform, name, metrics["followers"], metrics["views"], metrics["likes"], metrics["comments"], metrics["works"], "synced", "登录完成已秒关窗口，后台正在静默同步 30 天趋势与作品", ts),
                )
        _save_synced_extras(platform, name, metrics, [], profile_info, [])
        # 后台无头线程静默拉取完整 30 天逐日趋势与本人作品（不弹窗、不阻塞）
        def _bg_sync():
            time.sleep(0.8)
            try:
                _sync_single_account(platform, name)
            except Exception:
                pass
        threading.Thread(target=_bg_sync, daemon=True).start()
        return

OVERSEAS_PLATFORMS = {"tiktok", "youtube", "x"}


def find_chrome() -> Optional[str]:
    if sys.platform == "darwin":
        candidates = [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Chromium.app/Contents/MacOS/Chromium",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
            os.path.expanduser("~/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
        ]
    elif os.name == "nt":
        candidates = [
            r"C:\Program Files\Google\Chrome\Application\chrome.exe",
            r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
            os.path.join(os.environ.get("LOCALAPPDATA", ""), r"Google\Chrome\Application\chrome.exe"),
        ]
    else:
        candidates = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"]
    for c in candidates:
        if c and os.path.exists(c):
            return c
    return None


def get_proxy_url() -> str:
    net_file = Path(__file__).resolve().parents[2] / "data" / "pool" / "data" / "muse-network.json"
    if net_file.exists():
        try:
            return str(json.loads(net_file.read_text(encoding="utf-8")).get("proxy_url") or "").strip()
        except Exception:
            pass
    return os.environ.get("ALL_PROXY", "")


def profile_dir_for(platform: str, name: str) -> Path:
    safe = re.sub(r"[^a-zA-Z0-9_\-\u4e00-\u9fff]+", "_", f"{platform}_{name}").strip("_")
    d = PROFILES_DIR / safe
    d.mkdir(parents=True, exist_ok=True)
    return d


def _apply_potato_icon_to_popups(hints: List[str]) -> None:
    """Windows 下为拉起的平台登录/后台 Chrome 弹窗绑定 Zaojing Studio 太极图标（标题栏+任务栏）"""
    if os.name != "nt":
        return
    ico = Path(__file__).resolve().parents[3] / "branding" / "potato-desktop.ico"
    if not ico.exists():
        return
    def _worker():
        try:
            import ctypes
            user32 = ctypes.windll.user32
            IMAGE_ICON = 1
            LR_LOADFROMFILE = 0x0010
            WM_SETICON = 0x0080
            h_sm = user32.LoadImageW(None, str(ico), IMAGE_ICON, 16, 16, LR_LOADFROMFILE)
            h_lg = user32.LoadImageW(None, str(ico), IMAGE_ICON, 32, 32, LR_LOADFROMFILE)
            if not h_sm and not h_lg:
                return
            low_hints = [h.lower() for h in hints if h]
            EnumProc = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)
            for delay in (1.2, 2.0, 3.0):
                time.sleep(delay)
                def _cb(hwnd, _lp):
                    if not user32.IsWindowVisible(hwnd):
                        return True
                    cls = ctypes.create_unicode_buffer(64)
                    user32.GetClassNameW(hwnd, cls, 64)
                    if cls.value != "Chrome_WidgetWin_1":
                        return True
                    buf = ctypes.create_unicode_buffer(256)
                    user32.GetWindowTextW(hwnd, buf, 256)
                    title = buf.value.lower()
                    if any(k in title for k in low_hints):
                        if h_sm:
                            user32.SendMessageW(hwnd, WM_SETICON, 0, h_sm)
                        if h_lg:
                            user32.SendMessageW(hwnd, WM_SETICON, 1, h_lg)
                    return True
                user32.EnumWindows(EnumProc(_cb), 0)
        except Exception:
            pass
    threading.Thread(target=_worker, daemon=True).start()


def launch_chrome_window(platform: str, name: str, url: str, debug_port: Optional[int] = None, app_window: bool = True) -> Dict[str, Any]:
    chrome = find_chrome()
    if not chrome:
        return {"launched": False, "error": "未找到本机 Google Chrome"}
    pdir = profile_dir_for(platform, name)
    icon_hints = [platform, "tiktok", "小红书", "抖音", "快手", "bilibili", "哔哩哔哩", "视频号", "youtube", "头条", "登录", "creator", "studio"]
    flag_list = [
        f'--user-data-dir="{str(pdir)}"',
        "--no-first-run",
        "--no-default-browser-check",
        "--window-position=210,90",
        "--window-size=1040,740",
    ]
    if debug_port:
        flag_list.append(f"--remote-debugging-port={debug_port}")
    proxy = get_proxy_url() if platform in OVERSEAS_PLATFORMS else ""
    if proxy:
        flag_list.append(f"--proxy-server={proxy}")
        flag_list.append("--disable-quic")
    if app_window:
        flag_list.append(f'--app="{url}"')
    else:
        flag_list.extend(["--new-window", f'"{url}"'])
    if os.name == "nt":
        try:
            import ctypes
            rc = ctypes.windll.shell32.ShellExecuteW(None, "open", chrome, " ".join(flag_list), None, 1)
            if rc > 32:
                _apply_potato_icon_to_popups(icon_hints)
                return {"launched": True, "profileDir": str(pdir), "url": url, "proxy": proxy, "debugPort": debug_port}
        except Exception:
            pass
    args = [
        chrome,
        f"--user-data-dir={str(pdir)}",
        "--no-first-run",
        "--no-default-browser-check",
        "--window-position=210,90",
        "--window-size=1040,740",
    ]
    if debug_port:
        args.append(f"--remote-debugging-port={debug_port}")
    if proxy:
        args.append(f"--proxy-server={proxy}")
    if app_window:
        args.append(f"--app={url}")
    else:
        args.extend(["--new-window", url])
    si = subprocess.STARTUPINFO() if os.name == "nt" else None
    if si is not None:
        si.dwFlags |= subprocess.STARTF_USESHOWWINDOW
        si.wShowWindow = 1
    subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, startupinfo=si)
    _apply_potato_icon_to_popups(icon_hints)
    return {"launched": True, "profileDir": str(pdir), "url": url, "proxy": proxy, "debugPort": debug_port}


def conn() -> sqlite3.Connection:
    c = sqlite3.connect(DB_PATH, timeout=10)
    c.row_factory = sqlite3.Row
    return c


def init_db() -> None:
    with conn() as c:
        c.executescript(SCHEMA)
        cols = {r[1] for r in c.execute("PRAGMA table_info(accounts)").fetchall()}
        if "nickname" not in cols:
            c.execute("ALTER TABLE accounts ADD COLUMN nickname TEXT DEFAULT ''")
        if "avatar" not in cols:
            c.execute("ALTER TABLE accounts ADD COLUMN avatar TEXT DEFAULT ''")
        dcols = {r[1] for r in c.execute("PRAGMA table_info(platform_daily)").fetchall()}
        for col_name in ("followers_delta", "likes", "comments", "collects", "shares"):
            if col_name not in dcols:
                c.execute(f"ALTER TABLE platform_daily ADD COLUMN {col_name} INTEGER DEFAULT 0")
        # 清理早先误收入的通用 items 占位行与热门灵感推荐帖（只保留本人真实发布的带曝光/播放或完整指标的作品）
        c.execute("DELETE FROM platform_works WHERE title LIKE '作品 %' AND cover_url='' AND views=0 AND likes=0")
        c.execute("DELETE FROM platform_works WHERE platform='xhs' AND views=0 AND collects=0 AND shares=0 AND published_at=''")


def _extract_nickname_from_text(platform: str, text: str) -> str:
    if platform == "xhs":
        m = re.search(r"([^\n\r]{2,24})\s*(?:账号状态正常|关注数|\n\s*\d+\s*关注)", text)
        if m:
            cand = m.group(1).strip()
            if not any(b in cand for b in ("创作服务平台", "发布笔记", "小红书", "首页", "数据看板")):
                return cand
    return ""


def _is_own_works_api(platform: str, resp_url: str) -> bool:
    u = (resp_url or "").lower()
    if any(bad in u for bad in ("inspiration", "recommend", "hot_note", "hot-note", "activity", "banner", "discover", "square", "homefeed", "notice")):
        return False
    if platform == "xhs":
        return any(k in u for k in ("user/posted", "note/user", "note_manager", "galaxy/creator/note", "web_api/sns/v5/creator/note"))
    if platform == "douyin":
        return any(k in u for k in ("item/list", "aweme/list", "creator/item", "works"))
    if platform == "bilibili":
        return any(k in u for k in ("archive/list", "arc/list", "artlist"))
    return any(k in u for k in ("posted", "item/list", "works", "videos", "my_"))


def _ingest_api_json(platform: str, account: str, payload: Any, collected_works: List[Dict[str, Any]], profile_info: Dict[str, str], resp_url: str = "") -> None:
    """被动解析创作者中心自身 JSON 接口，仅从本人作品接口提取已发布作品表现，避免混入平台热门灵感推荐"""
    if not isinstance(payload, (dict, list)):
        return
    allow_works = _is_own_works_api(platform, resp_url)
    stack = [payload]
    seen = 0
    while stack and seen < 400:
        cur = stack.pop()
        seen += 1
        if isinstance(cur, dict):
            # 识别账号昵称与头像（覆盖小红书 / TikTok / 抖音 / B站 / 快手 / YouTube / X）
            for nk in ("uniqueId", "unique_id", "screen_name", "nickname", "nick_name", "user_name", "author_name", "name"):
                v = cur.get(nk)
                if isinstance(v, str) and 2 <= len(v.strip()) <= 36 and not profile_info.get("nickname"):
                    if any(k in cur for k in ("red_id", "user_id", "uid", "sec_uid", "secUid", "uniqueId", "unique_id", "fans_count", "followerCount", "followers", "avatar", "avatarThumb", "avatarMedium", "avatar_url", "head_photo")):
                        profile_info["nickname"] = v.strip()
            if not profile_info.get("avatar"):
                for ak in ("avatar", "avatarThumb", "avatarMedium", "avatarLarger", "avatar_url", "head_photo", "profile_image_url"):
                    av = cur.get(ak)
                    if isinstance(av, str) and av.startswith("http"):
                        profile_info["avatar"] = av
                        break
                    if isinstance(av, dict):
                        u = av.get("url_list", [None])[0] if isinstance(av.get("url_list"), list) else av.get("url")
                        if isinstance(u, str) and u.startswith("http"):
                            profile_info["avatar"] = u
                            break
            # 仅在命中小红书/抖音/B站等本人已发布作品接口时解析作品数组
            if allow_works:
                for lk in ("notes", "note_list", "items", "item_info_list", "aweme_list", "works", "videos"):
                    arr = cur.get(lk)
                    if isinstance(arr, list) and arr and isinstance(arr[0], dict):
                        for item in arr[:40]:
                            title = str(item.get("display_title") or item.get("title") or item.get("desc") or "").strip()
                            wid = str(item.get("note_id") or item.get("aweme_id") or item.get("item_id") or item.get("id") or "")
                            has_media_or_stat = any(
                                k in item for k in ("images_list", "view_count", "read_count", "play_count", "likes", "liked_count", "collected_count", "comments_count", "statistics", "aweme_id", "note_id")
                            )
                            if not title or not has_media_or_stat:
                                continue
                            cover = ""
                            if isinstance(item.get("images_list"), list) and item["images_list"]:
                                c0 = item["images_list"][0]
                                cover = c0.get("url", "") if isinstance(c0, dict) else str(c0)
                            elif isinstance(item.get("cover"), dict):
                                cover = str(item["cover"].get("url") or item["cover"].get("url_default") or "")
                            elif isinstance(item.get("cover"), str):
                                cover = item["cover"]
                            views = int(item.get("view_count") or item.get("read_count") or item.get("play_count") or (item.get("statistics") or {}).get("play_count") or 0)
                            likes = int(item.get("likes") or item.get("liked_count") or item.get("digg_count") or (item.get("statistics") or {}).get("digg_count") or 0)
                            comments = int(item.get("comments_count") or item.get("comment_count") or (item.get("statistics") or {}).get("comment_count") or 0)
                            collects = int(item.get("collected_count") or item.get("collect_count") or (item.get("statistics") or {}).get("collect_count") or 0)
                            shares = int(item.get("shared_count") or item.get("share_count") or (item.get("statistics") or {}).get("share_count") or 0)
                            pub_t = str(item.get("time") or item.get("create_time") or item.get("publish_time") or "")
                            post_url = f"https://www.xiaohongshu.com/explore/{wid}" if (platform == "xhs" and wid) else str(item.get("share_url") or "")
                            collected_works.append({
                                "id": f"{platform}:{account}:{wid or hashlib.sha1(title.encode()).hexdigest()[:12]}",
                                "title": title,
                                "cover_url": cover,
                                "post_url": post_url,
                                "published_at": pub_t,
                                "views": views,
                                "likes": likes,
                                "comments": comments,
                                "collects": collects,
                                "shares": shares,
                            })
            for v in cur.values():
                if isinstance(v, (dict, list)):
                    stack.append(v)
        elif isinstance(cur, list):
            for v in cur[:30]:
                if isinstance(v, (dict, list)):
                    stack.append(v)


def _ts_to_day(v: Any) -> str:
    try:
        n = float(v)
        if n > 1e12:
            n /= 1000.0
        if n > 1e9:
            return time.strftime("%Y-%m-%d", time.localtime(n))
    except Exception:
        pass
    s = str(v or "").strip()
    m = re.match(r"^(\d{4})[-/](\d{1,2})[-/](\d{1,2})", s)
    if m:
        return f"{m.group(1)}-{int(m.group(2)):02d}-{int(m.group(3)):02d}"
    return ""


def _ingest_daily_api(platform: str, payload: Any, daily_map: Dict[str, Dict[str, int]], profile_info: Dict[str, Any], resp_url: str = "") -> None:
    """提取各平台创作者中心真实的逐日趋势序列（小红书 datacenter/account/base 30日数据 + personal_info）"""
    if not isinstance(payload, dict):
        return
    u = (resp_url or "").lower()
    data = payload.get("data")
    if not isinstance(data, dict):
        return
    if platform == "xhs":
        if "home/personal_info" in u or "galaxy/user/info" in u:
            nm = str(data.get("name") or data.get("userName") or "").strip()
            if nm:
                profile_info["nickname"] = nm
            av = str(data.get("avatar") or data.get("userAvatar") or "").strip()
            if av:
                profile_info["avatar"] = av
            if "fans_count" in data and data.get("fans_count") is not None:
                try:
                    profile_info["fans_count"] = int(data["fans_count"])
                except Exception:
                    pass
            if "faved_count" in data and data.get("faved_count") is not None:
                try:
                    profile_info["faved_count"] = int(data["faved_count"])
                except Exception:
                    pass
            return
        if "datacenter/account/base" in u:
            span = data.get("thirty") if isinstance(data.get("thirty"), dict) else data.get("seven")
            if not isinstance(span, dict):
                return
            field_lists = {
                "views": span.get("view_list") or [],
                "likes": span.get("like_list") or [],
                "comments": span.get("comment_list") or [],
                "collects": span.get("collect_list") or [],
                "shares": span.get("share_list") or [],
                "followers_delta": span.get("net_rise_fans_count_list") or span.get("rise_fans_list") or [],
            }
            for field, arr in field_lists.items():
                if not isinstance(arr, list):
                    continue
                for pt in arr:
                    if not isinstance(pt, dict):
                        continue
                    day = _ts_to_day(pt.get("date"))
                    if not day:
                        continue
                    row = daily_map.setdefault(day, {"views": 0, "followers": 0, "followers_delta": 0, "likes": 0, "comments": 0, "collects": 0, "shares": 0, "interactions": 0})
                    try:
                        row[field] = int(round(float(pt.get("count") or 0)))
                    except Exception:
                        pass


def _finalize_daily_rows(daily_map: Dict[str, Dict[str, int]], profile_info: Dict[str, Any]) -> List[Dict[str, Any]]:
    if not daily_map:
        return []
    days = sorted(daily_map.keys())
    cur_fans = int(profile_info.get("fans_count") or 0)
    running_fans = cur_fans
    for day in reversed(days):
        row = daily_map[day]
        row["followers"] = max(0, running_fans)
        running_fans = max(0, running_fans - int(row.get("followers_delta") or 0))
    out: List[Dict[str, Any]] = []
    for day in days:
        r = daily_map[day]
        inter = int(r["likes"]) + int(r["comments"]) + int(r["collects"]) + int(r["shares"])
        out.append({
            "day": day,
            "views": int(r["views"]),
            "followers": int(r["followers"]),
            "followers_delta": int(r["followers_delta"]),
            "likes": int(r["likes"]),
            "comments": int(r["comments"]),
            "collects": int(r["collects"]),
            "shares": int(r["shares"]),
            "interactions": inter,
        })
    return out


def _metrics_from_daily(daily_rows: List[Dict[str, Any]], profile_info: Dict[str, Any], works: List[Dict[str, Any]], fallback: Optional[Dict[str, int]] = None) -> Dict[str, int]:
    fb = fallback or {"followers": 0, "views": 0, "likes": 0, "comments": 0, "works": 0}
    return {
        "followers": int(profile_info.get("fans_count") if profile_info.get("fans_count") is not None else (daily_rows[-1]["followers"] if daily_rows else fb["followers"])),
        "views": sum(int(d["views"]) for d in daily_rows),
        "likes": sum(int(d["likes"]) for d in daily_rows),
        "comments": sum(int(d["comments"]) for d in daily_rows),
        "works": len(works) if works else int(fb.get("works") or 0),
    }


def _save_synced_extras(platform: str, account: str, metrics: Optional[Dict[str, int]], works: List[Dict[str, Any]], profile_info: Dict[str, Any], daily_rows: Optional[List[Dict[str, Any]]] = None) -> None:
    ts = time.time()
    day = time.strftime("%Y-%m-%d", time.localtime(ts))
    with conn() as c:
        if profile_info.get("nickname"):
            c.execute("UPDATE accounts SET nickname=?, avatar=? WHERE platform=? AND name=?", (str(profile_info["nickname"]), str(profile_info.get("avatar") or ""), platform, account))
        if works:
            c.execute("DELETE FROM platform_works WHERE platform=? AND account=?", (platform, account))
        for w in works:
            c.execute(
                """INSERT INTO platform_works(id,platform,account,title,cover_url,post_url,published_at,views,likes,comments,collects,shares,synced_at)
                   VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
                   ON CONFLICT(id) DO UPDATE SET
                   title=excluded.title, cover_url=excluded.cover_url, post_url=excluded.post_url,
                   published_at=excluded.published_at, views=excluded.views, likes=excluded.likes,
                   comments=excluded.comments, collects=excluded.collects, shares=excluded.shares, synced_at=excluded.synced_at""",
                (w["id"], platform, account, w["title"], w["cover_url"], w["post_url"], w["published_at"], w["views"], w["likes"], w["comments"], w["collects"], w["shares"], ts),
            )
        if daily_rows:
            c.execute("DELETE FROM platform_daily WHERE platform=? AND account=?", (platform, account))
            for d in daily_rows:
                c.execute(
                    """INSERT INTO platform_daily(platform,account,day,views,followers,followers_delta,likes,comments,collects,shares,interactions)
                       VALUES(?,?,?,?,?,?,?,?,?,?,?)
                       ON CONFLICT(platform,account,day) DO UPDATE SET
                       views=excluded.views, followers=excluded.followers, followers_delta=excluded.followers_delta,
                       likes=excluded.likes, comments=excluded.comments, collects=excluded.collects, shares=excluded.shares,
                       interactions=excluded.interactions""",
                    (platform, account, d["day"], d["views"], d["followers"], d["followers_delta"], d["likes"], d["comments"], d["collects"], d["shares"], d["interactions"]),
                )
        elif metrics:
            inter = int(metrics.get("likes", 0)) + int(metrics.get("comments", 0))
            c.execute(
                """INSERT INTO platform_daily(platform,account,day,views,followers,followers_delta,likes,comments,collects,shares,interactions)
                   VALUES(?,?,?,?,?,?,?,?,?,?,?)
                   ON CONFLICT(platform,account,day) DO UPDATE SET
                   views=excluded.views, followers=excluded.followers, likes=excluded.likes, comments=excluded.comments, interactions=excluded.interactions""",
                (platform, account, day, int(metrics.get("views", 0)), int(metrics.get("followers", 0)), 0, int(metrics.get("likes", 0)), int(metrics.get("comments", 0)), 0, 0, inter),
            )


init_db()
app = FastAPI(title="Potato Publisher", version="1.0.0-potato")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def auth(key: Optional[str]) -> None:
    if key != KEY:
        raise HTTPException(401, {"ok": False, "code": "unauthorized", "message": "请求密钥不正确，请刷新 Potato 页面重试"})


@app.get("/health")
def health():
    return {"ok": True, "service": "publisher", "live": LIVE, "chrome": bool(find_chrome()), "platforms": len(PLATFORMS)}


# ---------------- 平台 / 账号 ----------------
@app.get("/v1/platforms")
def platforms(key: Optional[str] = Header(default=None, alias="x-publisher-key")):
    auth(key)
    return {"ok": True, "platforms": PLATFORMS, "live": LIVE}


@app.get("/v1/accounts")
def accounts(key: Optional[str] = Header(default=None, alias="x-publisher-key")):
    auth(key)
    with conn() as c:
        rows = [dict(r) for r in c.execute("SELECT platform,name,state,checked,first_login FROM accounts ORDER BY platform,name")]
    for r in rows:
        pdir = profile_dir_for(r["platform"], r["name"])
        r["profileReady"] = (pdir / "Default").exists()
    return {"ok": True, "accounts": rows}


class LoginIn(BaseModel):
    platform: str
    name: str = ""


@app.post("/v1/accounts/login")
def login(item: LoginIn, key: Optional[str] = Header(default=None, alias="x-publisher-key")):
    auth(key)
    name = (item.name or "").strip() or f"{item.platform}-{int(time.time()) % 100000}"
    with conn() as c:
        c.execute(
            "INSERT OR REPLACE INTO accounts(platform,name,state,checked,first_login,account_key,identity_hash,registry_slot_id) VALUES(?,?,?,?,?,?,?,?)",
            (item.platform, name, "pending_login", time.time(), time.time(), hashlib.sha256(f"{item.platform}:{name}".encode()).hexdigest()[:16], None, None),
        )
    url = DEFAULT_LOGIN.get(item.platform, f"https://{item.platform}.com")
    dbg_port = _find_free_port()
    res = launch_chrome_window(item.platform, name, url, debug_port=dbg_port)
    if not res.get("launched"):
        return {"ok": False, "platform": item.platform, "name": name, "state": "pending_login", "hint": res.get("error")}
    threading.Thread(
        target=_watch_login_and_autoclose,
        args=(item.platform, name, dbg_port, Path(res["profileDir"])),
        daemon=True,
    ).start()
    proxy_tip = f"（已自动挂代理 {res['proxy']}）" if res.get("proxy") else ""
    return {
        "ok": True,
        "platform": item.platform,
        "name": name,
        "state": "pending_login",
        "launched": True,
        "autoClose": True,
        "profileDir": res["profileDir"],
        "hint": f"已弹出本机 Chrome 登录窗口{proxy_tip}！扫码登录进入创作者后台后会自动保存登录态、采集首页数据并自动关闭登录窗口。",
    }


@app.post("/v1/accounts/confirm")
def confirm_account(item: LoginIn, key: Optional[str] = Header(default=None, alias="x-publisher-key")):
    auth(key)
    with conn() as c:
        c.execute("UPDATE accounts SET state='ready', checked=? WHERE platform=? AND name=?", (time.time(), item.platform, item.name))
    return {"ok": True, "platform": item.platform, "name": item.name, "state": "ready", "hint": "已标记为登录就绪，之后发布会自动复用该独立 Chrome 登录态"}


@app.post("/v1/accounts/open")
def open_account(item: LoginIn, key: Optional[str] = Header(default=None, alias="x-publisher-key")):
    auth(key)
    with conn() as c:
        acc = c.execute("SELECT state FROM accounts WHERE platform=? AND name=?", (item.platform, item.name)).fetchone()
        met = c.execute("SELECT sync_status FROM platform_metrics WHERE platform=? AND account=?", (item.platform, item.name)).fetchone()
    need_watch = (not acc) or (acc["state"] != "ready") or (met and met["sync_status"] in ("need_login", "never", "error"))
    url = DEFAULT_DASHBOARD.get(item.platform) or DEFAULT_UPLOAD.get(item.platform) or DEFAULT_LOGIN.get(item.platform, "https://creator.douyin.com/creator-micro/home")
    dbg_port = _find_free_port() if need_watch else None
    res = launch_chrome_window(item.platform, item.name, url, debug_port=dbg_port)
    if res.get("launched") and dbg_port:
        threading.Thread(
            target=_watch_login_and_autoclose,
            args=(item.platform, item.name, dbg_port, Path(res["profileDir"])),
            daemon=True,
        ).start()
        return {"ok": True, **res, "autoClose": True, "hint": f"已打开 {item.platform} 创作者后台：检测到登录成功并加载数据后将自动同步仪表盘并关闭窗口"}
    return {"ok": bool(res.get("launched")), **res, "hint": f"已弹出前台 Chrome 窗口打开 {item.platform} 创作者后台"}


@app.delete("/v1/accounts/{platform}/{name}")
def delete_account(platform: str, name: str, key: Optional[str] = Header(default=None, alias="x-publisher-key")):
    auth(key)
    with conn() as c:
        c.execute("DELETE FROM accounts WHERE platform=? AND name=?", (platform, name))
        c.execute("DELETE FROM platform_metrics WHERE platform=? AND account=?", (platform, name))
        c.execute("DELETE FROM platform_works WHERE platform=? AND account=?", (platform, name))
        c.execute("DELETE FROM platform_daily WHERE platform=? AND account=?", (platform, name))
        c.execute("DELETE FROM items WHERE platform=? AND account=?", (platform, name))
    return {"ok": True, "deleted": f"{platform}:{name}"}


@app.post("/v1/accounts/check")
def check_accounts(key: Optional[str] = Header(default=None, alias="x-publisher-key")):
    auth(key)
    with conn() as c:
        c.execute("UPDATE accounts SET checked=?, state=CASE WHEN state='pending_login' THEN 'ready' ELSE state END", (time.time(),))
        n = c.execute("SELECT count(*) FROM accounts").fetchone()[0]
    return {"ok": True, "checked": n}


@app.post("/v1/accounts/rename")
async def rename(req: Request, key: Optional[str] = Header(default=None, alias="x-publisher-key")):
    auth(key)
    b = await req.json()
    with conn() as c:
        c.execute("UPDATE accounts SET name=? WHERE platform=? AND name=?", (b.get("newName"), b.get("platform"), b.get("name")))
    return {"ok": True}


# ---------------- 发布 ----------------
class Target(BaseModel):
    platform: str
    account: str
    videoAssetId: str
    title: str = ""
    desc: str = ""
    tags: List[str] = []
    coverAssetId: Optional[str] = None
    useFrameCover: bool = False
    mode: str = "confirm"  # confirm | direct
    scheduleAt: Optional[str] = None


class PublishIn(BaseModel):
    targets: List[Target]
    idem: Optional[str] = None


def validate(t: Target) -> List[str]:
    spec = next((p for p in PLATFORMS if p["id"] == t.platform), None)
    if not spec:
        return [f"未知平台 {t.platform}"]
    errs = []
    if spec["titleMax"] and len(t.title) > spec["titleMax"]:
        errs.append(f"{spec['name']} 标题上限 {spec['titleMax']} 字，当前 {len(t.title)}")
    if len(t.desc) > spec["descMax"]:
        errs.append(f"{spec['name']} 文案上限 {spec['descMax']} 字，当前 {len(t.desc)}")
    return errs


@app.post("/v1/publish")
def publish(item: PublishIn, key: Optional[str] = Header(default=None, alias="x-publisher-key")):
    auth(key)
    job_id = uuid.uuid4().hex
    items = []
    errs: Dict[str, List[str]] = {}
    with conn() as c:
        c.execute("INSERT INTO jobs(id,idem,created,content,mode) VALUES(?,?,?,?,?)",
                  (job_id, item.idem or job_id, time.time(), item.model_dump_json(), "multi"))
        for t in item.targets:
            e = validate(t)
            if e:
                errs[f"{t.platform}:{t.account}"] = e
                continue
            iid = uuid.uuid4().hex
            h = hashlib.sha256(f"{t.videoAssetId}:{t.platform}:{t.account}".encode()).hexdigest()[:16]
            c.execute(
                "INSERT INTO items(id,job,platform,account,hash,state,created,attempts,verification_mode,url,message) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                (iid, job_id, t.platform, t.account, h, "queued", time.time(), 0, "auto", t.videoAssetId, t.title),
            )
            items.append({"id": iid, "platform": t.platform, "account": t.account, "state": "queued"})
    if not errs:
        threading.Thread(target=_worker, args=(job_id, [i["id"] for i in items], [t.model_dump() for t in item.targets]), daemon=True).start()
    return {
        "ok": not errs,
        "jobId": job_id,
        "items": items,
        "errors": errs,
        "mode": "live" if LIVE else "dry-run",
        "note": "已启动持久化 Chrome 自动上传与填表（confirm 模式停在发布按钮前，由你核对后手动点发布）",
    }


def _worker(job_id: str, item_ids: List[str], targets: List[Dict[str, Any]]) -> None:
    for idx, iid in enumerate(item_ids):
        target = targets[idx] if idx < len(targets) else {}
        with conn() as c:
            row = c.execute("SELECT * FROM items WHERE id=?", (iid,)).fetchone()
            if not row:
                continue
            c.execute("UPDATE items SET state='running', started=?, attempts=attempts+1 WHERE id=?", (time.time(), iid))
        ok, msg, url = _do_publish(dict(row), target)
        with conn() as c:
            if ok:
                c.execute("UPDATE items SET state='submitted', submitted=1, finished=?, message=?, url=? WHERE id=?",
                          (time.time(), msg, url, iid))
            else:
                c.execute("UPDATE items SET state='failed', finished=?, message=? WHERE id=?", (time.time(), msg, iid))


def _do_publish(row: Dict[str, Any], target: Dict[str, Any]):
    if not LIVE:
        return True, "dry-run：已生成发布动作（未真实提交）", ""
    try:
        from playwright.sync_api import sync_playwright
        import site_selectors as S
    except Exception as e:
        return False, f"playwright/site_selectors 不可用: {e}", ""

    platform = row["platform"]
    account = row["account"]
    url = DEFAULT_UPLOAD.get(platform, DEFAULT_LOGIN.get(platform, f"https://{platform}.com/upload"))
    cfg_file = DATA / "platforms" / f"{platform}.json"
    if cfg_file.exists():
        try:
            cfg = json.loads(cfg_file.read_text(encoding="utf-8"))
            url = cfg.get("uploadUrl") or url
            for field, sel in (cfg.get("selectors") or {}).items():
                S.CANDIDATES[field] = [sel] + S.CANDIDATES.get(field, [])
        except Exception:
            pass

    video = target.get("videoAssetId") or row.get("url") or ""
    has_video = isinstance(video, str) and os.path.exists(video)
    title = str(target.get("title") or row.get("message") or "Zaojing Studio 漫剧")
    desc = str(target.get("desc") or "")
    tags = target.get("tags") or []
    full_desc = (desc + ("\n" + " ".join(f"#{t.lstrip('#')}" for t in tags) if tags else "")).strip()

    chrome = find_chrome()
    pdir = profile_dir_for(platform, account)
    proxy_url = get_proxy_url() if platform in OVERSEAS_PLATFORMS else ""
    try:
        with sync_playwright() as p:
            launch_kwargs: Dict[str, Any] = {
                "user_data_dir": str(pdir),
                "headless": False,
                "args": ["--no-first-run", "--no-default-browser-check", "--window-size=1360,900"],
            }
            if chrome:
                launch_kwargs["executable_path"] = chrome
            if proxy_url:
                launch_kwargs["proxy"] = {"server": proxy_url}
            ctx = p.chromium.launch_persistent_context(**launch_kwargs)
            if STEALTH_JS.exists():
                ctx.add_init_script(path=str(STEALTH_JS))
            pg = ctx.pages[0] if ctx.pages else ctx.new_page()
            pg.goto(url, wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_timeout(4000)
            notes = []
            if has_video:
                notes.append("upload=" + S.Field.upload(pg, video))
                pg.wait_for_timeout(3000)
            else:
                notes.append("upload=skipped(未找到本地视频文件)")
            try:
                notes.append("title=" + S.Field.title(pg, title))
            except Exception as te:
                notes.append(f"title_skip={te}")
            if full_desc:
                try:
                    notes.append("desc=" + S.Field.desc(pg, full_desc))
                except Exception as de:
                    notes.append(f"desc_skip={de}")
            try:
                submit_sel = S.Field.submit(pg, dry_run=True)
                notes.append("submit=" + submit_sel)
            except Exception:
                notes.append("submit=请手动检查并点击发布")
            # Confirm 模式：保持浏览器打开等待用户检查与手动点发布（最多等待 10 分钟或用户自行关窗）
            try:
                pg.wait_for_event("close", timeout=600000)
            except Exception:
                pass
            ctx.close()
        return True, "已用持久化登录态填表（confirm 模式人工确认）：" + " | ".join(notes), url
    except Exception as e:
        return False, f"发布失败: {e}（请先确保该账号对应的 Chrome 窗口已关闭，再点发布）", ""


@app.get("/v1/publish/history")
def history(days: int = 7, key: Optional[str] = Header(default=None, alias="x-publisher-key")):
    auth(key)
    since = time.time() - days * 86400
    with conn() as c:
        rows = [dict(r) for r in c.execute("SELECT * FROM items WHERE created>=? ORDER BY created DESC LIMIT 500", (since,))]
    stat = {
        "total": len(rows),
        "submitted": sum(1 for r in rows if r["submitted"]),
        "failed": sum(1 for r in rows if r["state"] == "failed"),
        "pending": sum(1 for r in rows if r["state"] in ("queued", "running")),
    }
    return {"ok": True, "days": days, "stat": stat, "items": rows}


@app.get("/v1/publish/{job_id}")
def publish_status(job_id: str, key: Optional[str] = Header(default=None, alias="x-publisher-key")):
    auth(key)
    with conn() as c:
        items = [dict(r) for r in c.execute("SELECT * FROM items WHERE job=?", (job_id,))]
    if not items:
        raise HTTPException(404, "job not found")
    return {"ok": True, "jobId": job_id, "items": items}


@app.post("/v1/publish/{job_id}/stop")
def publish_stop(job_id: str, key: Optional[str] = Header(default=None, alias="x-publisher-key")):
    auth(key)
    with conn() as c:
        c.execute("UPDATE items SET state='canceled' WHERE job=? AND state IN ('queued','running')", (job_id,))
    return {"ok": True}


# ---------------- 素材 ----------------
@app.post("/media/import")
def media_import(): return {"ok": True, "note": "multipart 上传落 files 表"}


@app.post("/media/import/links")
async def media_links(req: Request): return {"ok": True, "links": (await req.json()).get("urls", [])}


@app.get("/media/search")
def media_search(q: str = ""):
    with conn() as c:
        rows = [dict(r) for r in c.execute("SELECT * FROM files WHERE hash LIKE ? LIMIT 100", (f"%{q}%",))]
    return {"ok": True, "files": rows}


@app.get("/v1/files")
def files(name: str = ""):
    with conn() as c:
        rows = [dict(r) for r in c.execute("SELECT * FROM files WHERE id LIKE ? OR hash LIKE ? LIMIT 100", (f"%{name}%", f"%{name}%"))]
    return {"ok": True, "files": rows}


# ---------------- 自媒体数据仪表盘与平台同步 ----------------
def _parse_cn_num(s: str) -> int:
    s = str(s or "").replace(",", "").strip()
    m = re.search(r"(\d+(?:\.\d+)?)\s*([万wWkK亿])?", s)
    if not m:
        return 0
    val = float(m.group(1))
    unit = (m.group(2) or "").lower()
    if unit in ("万", "w"):
        val *= 10000
    elif unit == "k":
        val *= 1000
    elif unit == "亿":
        val *= 100000000
    return int(round(val))


def _extract_metrics_from_text(text: str) -> Dict[str, int]:
    out = {"followers": 0, "views": 0, "likes": 0, "comments": 0, "works": 0}
    patterns = {
        "followers": [
            r"([\d,.]+\s*[万wWkK亿]?)\s*粉丝(?:总数|数)?",
            r"(?:粉丝(?:总数|数)?|Followers?)\s*[:：\n\r\t ]*\s*([\d,.]+\s*[万wWkK亿]?)",
        ],
        "views": [
            r"(?:观看(?:数|量)?|曝光(?:数|量)?|播放(?:量|总数)?|总播放|阅读(?:量)?|浏览(?:量)?|Views?)\s*[:：\n\r\t ]*\s*([\d,.]+\s*[万wWkK亿]?)",
            r"([\d,.]+\s*[万wWkK亿]?)\s*(?:播放|观看|曝光|阅读|浏览|Views?)",
        ],
        "likes": [
            r"([\d,.]+\s*[万wWkK亿]?)\s*(?:获赞与收藏|获赞(?:总数)?|点赞(?:数|量)?|Likes?)",
            r"(?:获赞与收藏|获赞(?:总数)?|点赞(?:数|量)?|Likes?)\s*[:：\n\r\t ]*\s*([\d,.]+\s*[万wWkK亿]?)",
        ],
        "comments": [r"(?:评论(?:数|量)?|Comments?)\s*[:：\n\r\t ]*\s*([\d,.]+\s*[万wWkK亿]?)"],
        "works": [r"(?:作品(?:数)?|视频(?:数)?|笔记(?:数)?|投稿|Videos?)\s*[:：\n\r\t ]*\s*([\d,.]+\s*[万wWkK亿]?)"],
    }
    for k, regs in patterns.items():
        for rg in regs:
            m = re.search(rg, text, re.I)
            if m:
                n = _parse_cn_num(m.group(1))
                if n > 0:
                    out[k] = n
                    break
    return out


def _sync_single_account(platform: str, name: str) -> Dict[str, Any]:
    chrome = find_chrome()
    pdir = profile_dir_for(platform, name)
    state_file = pdir / "storage_state.json"
    if not chrome:
        return {"platform": platform, "account": name, "ok": False, "status": "error", "note": "未找到本机 Chrome"}
    if not state_file.exists() and not (pdir / "Default").exists():
        return {"platform": platform, "account": name, "ok": False, "status": "need_login", "note": "尚未登录该账号"}
    url = DEFAULT_ANALYTICS_URL.get(platform) or DEFAULT_DASHBOARD.get(platform, "https://creator.douyin.com/creator-micro/home")
    clean_ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36"
    collected_works: List[Dict[str, Any]] = []
    daily_map: Dict[str, Dict[str, int]] = {}
    profile_info: Dict[str, Any] = {}
    try:
        from playwright.sync_api import sync_playwright
        launch_args = [
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-blink-features=AutomationControlled",
            "--disable-quic",
            "--window-size=1366,900",
        ]
        proxy = get_proxy_url() if platform in OVERSEAS_PLATFORMS else ""
        if proxy:
            launch_args.append(f"--proxy-server={proxy}")

        def _visit_and_collect(ctx, page):
            # 拦截无用图片/视频/字体加速同步（仅拉取 API JSON 与骨架 DOM，速度提升 4-5 倍）
            try:
                page.route("**/*.{png,jpg,jpeg,gif,webp,avif,woff,woff2,ttf,mp4,webm,svg}", lambda route: route.abort())
            except Exception:
                pass
            def _on_resp(resp):
                try:
                    if "json" in (resp.headers.get("content-type") or "").lower():
                        payload = resp.json()
                        _ingest_api_json(platform, name, payload, collected_works, profile_info, resp.url)
                        _ingest_daily_api(platform, payload, daily_map, profile_info, resp.url)
                except Exception:
                    pass
            page.on("response", _on_resp)
            try:
                page.goto(url, wait_until="domcontentloaded", timeout=28000)
            except Exception:
                page.goto(url, wait_until="commit", timeout=20000)
            # 智能早退等待：一旦拿到 30 天逐日趋势 + 粉丝数立即继续，海外站点多等 1.5s 接包
            deadline = time.time() + (4.5 if platform == "xhs" else (6.5 if platform in OVERSEAS_PLATFORMS else 4.0))
            while time.time() < deadline:
                if platform == "xhs" and daily_map and profile_info.get("fans_count") is not None:
                    break
                page.wait_for_timeout(180)
            c_url = page.url.lower()
            b_txt = page.inner_text("body")[:10000]
            nick = _extract_nickname_from_text(platform, b_txt)
            if nick and not profile_info.get("nickname"):
                profile_info["nickname"] = nick
            # DOM 补抓头像与用户名（尤其 TikTok Studio / XHS 顶部头像与 @handle）
            if not profile_info.get("avatar") or not profile_info.get("nickname"):
                try:
                    dom_prof = page.evaluate("""() => {
                        let avatar = '';
                        let nick = '';
                        const imgs = Array.from(document.querySelectorAll('img'));
                        for (const img of imgs) {
                            const src = img.getAttribute('src') || '';
                            const alt = (img.getAttribute('alt') || '').toLowerCase();
                            const cls = (img.className || '').toLowerCase();
                            if (src.startsWith('http') && (/avatar|head|profile|tiktokcdn|xhscdn|douyinpic|hdslb/.test(src + ' ' + alt + ' ' + cls))) {
                                avatar = src;
                                break;
                            }
                        }
                        try {
                            const u = window.__UNIVERSAL_DATA_FOR_REHYDRATION__?.['__DEFAULT_SCOPE__']?.['webapp.app-context']?.user;
                            if (u) {
                                nick = u.uniqueId || u.nickName || nick;
                                avatar = u.avatarUri?.[0] || avatar;
                            }
                        } catch {}
                        if (!nick) {
                            const m = (document.body.innerText || '').match(/@([a-zA-Z0-9._]{3,28})/);
                            if (m) nick = m[1];
                        }
                        return { avatar, nick };
                    }""")
                    if isinstance(dom_prof, dict):
                        if dom_prof.get("avatar") and not profile_info.get("avatar"):
                            profile_info["avatar"] = str(dom_prof["avatar"])
                        if dom_prof.get("nick") and not profile_info.get("nickname"):
                            profile_info["nickname"] = str(dom_prof["nick"])
                except Exception:
                    pass
            if not any(k in c_url for k in ("/login", "signin", "passport.")):
                if platform == "xhs":
                    try:
                        page.goto("https://creator.xiaohongshu.com/new/note-manager", wait_until="domcontentloaded", timeout=12000)
                        w_end = time.time() + 3.2
                        while time.time() < w_end and not collected_works:
                            page.wait_for_timeout(180)
                    except Exception:
                        pass
                try:
                    ctx.storage_state(path=str(state_file))
                except Exception:
                    pass
            return c_url, b_txt

        pw_proxy = {"server": proxy} if proxy else None
        with sync_playwright() as pw:
            if state_file.exists():
                launch_kw = {"executable_path": chrome, "headless": True, "args": launch_args}
                if pw_proxy:
                    launch_kw["proxy"] = pw_proxy
                browser = pw.chromium.launch(**launch_kw)
                ctx = browser.new_context(storage_state=str(state_file), user_agent=clean_ua, viewport={"width": 1366, "height": 900})
                try:
                    if STEALTH_JS.exists():
                        ctx.add_init_script(path=str(STEALTH_JS))
                    cur_url, body_txt = _visit_and_collect(ctx, ctx.new_page())
                finally:
                    ctx.close()
                    browser.close()
            else:
                ctx_kw = {
                    "user_data_dir": str(pdir),
                    "executable_path": chrome,
                    "headless": True,
                    "user_agent": clean_ua,
                    "viewport": {"width": 1366, "height": 900},
                    "args": launch_args,
                }
                if pw_proxy:
                    ctx_kw["proxy"] = pw_proxy
                ctx = pw.chromium.launch_persistent_context(**ctx_kw)
                try:
                    if STEALTH_JS.exists():
                        ctx.add_init_script(path=str(STEALTH_JS))
                    cur_url, body_txt = _visit_and_collect(ctx, ctx.pages[0] if ctx.pages else ctx.new_page())
                finally:
                    ctx.close()
        if any(k in cur_url for k in ("/login", "signin", "passport.")) or ("扫码登录" in body_txt and len(body_txt) < 600):
            status, note, metrics = "need_login", "登录态已过期或需扫码验证，请点「打开后台」重新登录（登录后将自动同步并关窗）", None
        else:
            daily_rows = _finalize_daily_rows(daily_map, profile_info)
            text_metrics = _extract_metrics_from_text(body_txt)
            metrics = _metrics_from_daily(daily_rows, profile_info, collected_works, text_metrics) if daily_rows else text_metrics
            if collected_works and not metrics.get("works"):
                metrics["works"] = len(collected_works)
            got_any = any(v > 0 for v in metrics.values()) or bool(collected_works) or bool(daily_rows)
            status = "synced" if got_any else "synced_empty"
            note = f"已同步 {len(daily_rows)} 天逐日趋势与 {len(collected_works)} 条本人作品" if daily_rows else (f"已同步最新指标与 {len(collected_works)} 条作品" if collected_works else ("已从创作者后台同步实时数据" if got_any else "已访问后台但未读取到公开数字（可点「打开后台」查看或手动校准）"))
            _save_synced_extras(platform, name, metrics, collected_works, profile_info, daily_rows)
    except Exception as e:
        err = str(e)
        if any(k in err for k in ("ProcessSingleton", "in use", "TargetClosed", "has been closed")):
            err = "该账号之前的登录窗口仍打开占用中，请先关闭该窗口后再点「同步数据」（此后新登录会自动关闭并秒同步）"
        status, note, metrics = "error", err[:180], None

    ts = time.time()
    with conn() as c:
        if metrics and any(v > 0 for v in metrics.values()):
            prev = c.execute(
                "SELECT followers, views, likes, comments, works FROM platform_metrics WHERE platform=? AND account=?",
                (platform, name),
            ).fetchone()
            merged = {
                "followers": metrics["followers"] or (prev["followers"] if prev else 0),
                "views": metrics["views"] or (prev["views"] if prev else 0),
                "likes": metrics["likes"] or (prev["likes"] if prev else 0),
                "comments": metrics["comments"] or (prev["comments"] if prev else 0),
                "works": metrics["works"] or (prev["works"] if prev else 0),
            }
            c.execute(
                """INSERT INTO platform_metrics(platform,account,followers,views,likes,comments,works,sync_status,sync_note,synced_at)
                   VALUES(?,?,?,?,?,?,?,?,?,?)
                   ON CONFLICT(platform,account) DO UPDATE SET
                   followers=excluded.followers, views=excluded.views, likes=excluded.likes,
                   comments=excluded.comments, works=excluded.works,
                   sync_status=excluded.sync_status, sync_note=excluded.sync_note, synced_at=excluded.synced_at""",
                (platform, name, merged["followers"], merged["views"], merged["likes"], merged["comments"], merged["works"], status, note, ts),
            )
        else:
            c.execute(
                """INSERT INTO platform_metrics(platform,account,sync_status,sync_note,synced_at)
                   VALUES(?,?,?,?,?)
                   ON CONFLICT(platform,account) DO UPDATE SET
                   sync_status=excluded.sync_status, sync_note=excluded.sync_note, synced_at=excluded.synced_at""",
                (platform, name, status, note, ts),
            )
    return {"platform": platform, "account": name, "ok": status.startswith("synced"), "status": status, "note": note, "metrics": metrics}


class SyncIn(BaseModel):
    platform: Optional[str] = None
    account: Optional[str] = None


class MetricsUpdateIn(BaseModel):
    platform: str
    account: str
    followers: int = 0
    views: int = 0
    likes: int = 0
    comments: int = 0
    works: int = 0


@app.get("/v1/analytics/overview")
def analytics_overview(key: Optional[str] = Header(default=None, alias="x-publisher-key")):
    auth(key)
    with conn() as c:
        accs = [dict(r) for r in c.execute("SELECT platform,name,state,checked,nickname,avatar FROM accounts ORDER BY platform,name")]
        active_keys = {f"{a['platform']}::{a['name']}" for a in accs}
        mets = {f"{r['platform']}::{r['account']}": dict(r) for r in c.execute("SELECT * FROM platform_metrics")}
        pub_rows = [dict(r) for r in c.execute("SELECT platform,account,state,submitted,created,message FROM items ORDER BY created DESC LIMIT 200") if f"{r['platform']}::{r['account']}" in active_keys]
        works_rows = [dict(r) for r in c.execute("SELECT * FROM platform_works ORDER BY views DESC, synced_at DESC LIMIT 200") if f"{r['platform']}::{r['account']}" in active_keys]
        daily_rows = [dict(r) for r in c.execute("SELECT * FROM platform_daily ORDER BY day ASC LIMIT 365") if f"{r['platform']}::{r['account']}" in active_keys]

    pub_by_key: Dict[str, Dict[str, int]] = {}
    for it in pub_rows:
        k = f"{it['platform']}::{it['account']}"
        b = pub_by_key.setdefault(k, {"total": 0, "submitted": 0, "failed": 0})
        b["total"] += 1
        if it["submitted"]:
            b["submitted"] += 1
        if it["state"] == "failed":
            b["failed"] += 1

    plat_names = {p["id"]: p["name"] for p in PLATFORMS}
    rows = []
    for a in accs:
        k = f"{a['platform']}::{a['name']}"
        m = mets.get(k) or {}
        pb = pub_by_key.get(k) or {"total": 0, "submitted": 0, "failed": 0}
        rows.append({
            "platform": a["platform"],
            "platformName": plat_names.get(a["platform"], a["platform"]),
            "account": a["name"],
            "nickname": a.get("nickname") or a["name"],
            "avatar": a.get("avatar") or "",
            "accountState": a["state"],
            "followers": int(m.get("followers") or 0),
            "views": int(m.get("views") or 0),
            "likes": int(m.get("likes") or 0),
            "comments": int(m.get("comments") or 0),
            "works": int(m.get("works") or 0),
            "publishedCount": pb["submitted"],
            "publishAttempts": pb["total"],
            "syncStatus": m.get("sync_status") or "never",
            "syncNote": m.get("sync_note") or "",
            "syncedAt": m.get("synced_at") or 0,
        })

    totals = {
        "accounts": len(rows),
        "readyAccounts": sum(1 for r in rows if r["accountState"] == "ready"),
        "followers": sum(r["followers"] for r in rows),
        "views": sum(r["views"] for r in rows),
        "likes": sum(r["likes"] for r in rows),
        "comments": sum(r["comments"] for r in rows),
        "works": sum(r["works"] for r in rows),
        "published": sum(1 for it in pub_rows if it["submitted"]),
        "lastSyncedAt": max((r["syncedAt"] for r in rows), default=0),
    }
    return {
        "ok": True,
        "totals": totals,
        "accounts": rows,
        "platforms": PLATFORMS,
        "recentPublishes": pub_rows[:20],
        "works": works_rows,
        "daily": daily_rows,
    }


@app.post("/v1/analytics/sync")
def analytics_sync(item: SyncIn, key: Optional[str] = Header(default=None, alias="x-publisher-key")):
    auth(key)
    with conn() as c:
        if item.platform and item.account:
            targets = [(item.platform, item.account)]
        else:
            targets = [(r["platform"], r["name"]) for r in c.execute("SELECT platform,name FROM accounts ORDER BY platform,name")]
    if not targets:
        return {"ok": True, "results": [], "hint": "还没有已登录的自媒体账号，请先在「发布账号」登录"}
    results = [_sync_single_account(p, n) for p, n in targets]
    return {"ok": True, "results": results}


@app.post("/v1/analytics/metrics")
def analytics_save_metrics(item: MetricsUpdateIn, key: Optional[str] = Header(default=None, alias="x-publisher-key")):
    auth(key)
    with conn() as c:
        c.execute(
            """INSERT INTO platform_metrics(platform,account,followers,views,likes,comments,works,sync_status,sync_note,synced_at)
               VALUES(?,?,?,?,?,?,?,?,?,?)
               ON CONFLICT(platform,account) DO UPDATE SET
               followers=excluded.followers, views=excluded.views, likes=excluded.likes,
               comments=excluded.comments, works=excluded.works,
               sync_status='manual', sync_note='手动校准更新', synced_at=excluded.synced_at""",
            (item.platform, item.account, item.followers, item.views, item.likes, item.comments, item.works, "manual", "手动校准更新", time.time()),
        )
    return {"ok": True}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=int(os.environ.get("MC_PUBLISHER_PORT", "28612")))
