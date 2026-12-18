"""
bulk_accounts.py —— Muse 账号批量接入（10 个以上）

逆向依据：
  * 账号上限受"渠道/授权"控制（后台文案："这台电脑已启用 1/5 个 Muse 账号。需要更多名额请联系卖家"）
    → 这里把上限做成配置 MUSE_ACCOUNT_CAP（默认 50），并把"名额"与 license 解耦
  * 单账号并发 MUSE2API_ACCOUNT_CONCURRENCY；账号越多越要调度，避免同一账号并发撞车
  * 登录必须"干净浏览器 + 用户自己登录"；批量时**串行**逐个弹窗，避免 cookie 串味
  * 去重键：viewer_id（= muse_user_key / login_identity）；同一 viewer 重复导入只更新 cookie

能力：
  bulk_import(items)          一次导入 N 份 cookie（最快，10+ 秒级完成）
  bulk_login(labels)          串行弹窗登录 N 个（每个一次人工确认）
  cap_status()                名额使用情况
  Scheduler.pick()            按"最少使用 + 冷却"挑账号，带每账号互斥锁
"""
from __future__ import annotations

import hashlib, json, os, threading, time, uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

ACCOUNT_CAP_DEFAULT = 50


def _now() -> int:
    return int(time.time())


@dataclass
class BulkResult:
    added: int = 0
    updated: int = 0
    skipped: int = 0
    errors: List[Dict[str, Any]] = None

    def as_dict(self) -> Dict[str, Any]:
        return {"added": self.added, "updated": self.updated, "skipped": self.skipped,
                "errors": self.errors or []}


def account_cap() -> int:
    try:
        return max(1, int(os.environ.get("MUSE_ACCOUNT_CAP", ACCOUNT_CAP_DEFAULT)))
    except Exception:
        return ACCOUNT_CAP_DEFAULT


def viewer_key(item: Dict[str, Any], cookies: Dict[str, str]) -> str:
    """稳定的账号身份键：优先 viewer_id，其次 cookie 指纹"""
    v = item.get("viewer_id") or item.get("muse_user_key") or item.get("login_identity")
    if v:
        return f"viewer:{v}"
    raw = json.dumps(cookies, sort_keys=True)
    return "cookie:" + hashlib.sha256(raw.encode()).hexdigest()[:24]


def bulk_import(store, items: List[Dict[str, Any]], default_label_prefix: str = "muse") -> BulkResult:
    """
    items: [{label?, cookies:{...}, viewer_id?, expires_at?, proxy?}, ...]
    去重：viewer_key 相同 → 更新 cookie（视为"重新登录/续期"），不新增
    """
    res = BulkResult(errors=[])
    cap = account_cap()
    accounts = store.load()
    index = {viewer_key(a, a.get("cookies") if isinstance(a.get("cookies"), dict) else json.loads(a.get("cookies") or "{}")): a for a in accounts}

    for i, item in enumerate(items):
        cookies = item.get("cookies") or {}
        if not cookies:
            res.errors.append({"index": i, "error": "缺少 cookies"})
            continue
        key = viewer_key(item, cookies)
        exp = int(item.get("expires_at") or 0) or (_now() + 7 * 86400)

        if key in index:
            acc = index[key]
            acc.update({
                "cookies": json.dumps(cookies, ensure_ascii=False),
                "cookies_exp": exp, "expires_at": exp, "ok": True,
                "note": "bulk-refresh", "synced_at": _now(), "checked_at": _now(),
            })
            store.upsert(acc)
            res.updated += 1
            continue

        if len(accounts) >= cap:
            res.skipped += 1
            res.errors.append({"index": i, "error": f"已达账号上限 {cap}（MUSE_ACCOUNT_CAP 可调）"})
            continue

        viewer = item.get("viewer_id") or item.get("muse_user_key")
        acc = {
            "id": uuid.uuid4().hex[:12],
            "label": item.get("label") or f"{default_label_prefix}-{len(accounts) + 1}",
            "cookies": json.dumps(cookies, ensure_ascii=False),
            "cookies_exp": exp, "expires_at": exp, "expiry_anchor": _now(),
            "enabled": True, "ok": True, "note": "bulk-import",
            "created_at": _now(), "last_used": None, "last_keepalive": None, "use_count": 0,
            "synced_at": _now(), "checked_at": _now(),
            "identity": {"viewer_id": viewer, "session_id": item.get("session_id"),
                         "session_expires_at": exp, "muse_user_key": viewer,
                         "login_identity": viewer},
            "login_identity": viewer, "muse_user_key": viewer,
            "vm_key": None, "vm_seen": _now(),
        }
        store.upsert(acc)
        index[key] = acc
        accounts.append(acc)
        res.added += 1

    return res


def bulk_login(store, labels: List[str], login_fn) -> BulkResult:
    """
    串行逐个人工登录（login_fn 由调用方注入：通常是 muse_connection.login_with_browser）。
    串行的原因：同时开多个浏览器窗口会互相抢 cookie / 让用户分不清在登哪个号。
    """
    res = BulkResult(errors=[])
    cap = account_cap()
    for i, label in enumerate(labels):
        if len(store.load()) >= cap:
            res.skipped += len(labels) - i
            res.errors.append({"index": i, "error": f"已达账号上限 {cap}"})
            break
        try:
            before = {a["id"] for a in store.load()}
            acc = login_fn(label or f"muse-{_now()}-{i + 1}")
            (res.updated if acc.get("id") in before else res.added).__class__  # noqa
            if acc.get("id") in before:
                res.updated += 1
            else:
                res.added += 1
        except Exception as e:
            res.errors.append({"index": i, "label": label, "error": str(e)})
    return res


def cap_status(store) -> Dict[str, Any]:
    accs = store.load()
    enabled = [a for a in accs if a.get("enabled", True)]
    ok = [a for a in enabled if a.get("ok", True) and a.get("cookies")]
    return {
        "cap": account_cap(),
        "total": len(accs),
        "enabled": len(enabled),
        "usable": len(ok),
        "remaining": max(0, account_cap() - len(accs)),
        "concurrencyPerAccount": int(os.environ.get("MUSE2API_ACCOUNT_CONCURRENCY", "1")),
        "accounts": [{"id": a["id"], "label": a.get("label"), "ok": a.get("ok"),
                      "use_count": a.get("use_count", 0), "expires_at": a.get("expires_at")} for a in accs],
    }


class Scheduler:
    """
    多账号调度：最少使用优先 + 每账号互斥 + 冷却。
    账号 10+ 时这是关键——同一账号并发会被上游当作异常，必须串行化。
    """

    def __init__(self, store, cooldown_sec: int = 5):
        self.store = store
        self.cooldown = cooldown_sec
        self._locks: Dict[str, threading.Lock] = {}
        self._last: Dict[str, float] = {}
        self._guard = threading.Lock()

    def _lock_for(self, acc_id: str) -> threading.Lock:
        with self._guard:
            return self._locks.setdefault(acc_id, threading.Lock())

    def pick(self, exclude: Iterable[str] = ()) -> Optional[Tuple[Dict[str, Any], threading.Lock]]:
        ex = set(exclude)
        cands = [a for a in self.store.load()
                 if a.get("enabled", True) and a.get("ok", True) and a.get("cookies") and a["id"] not in ex]
        cands.sort(key=lambda a: (a.get("use_count") or 0, self._last.get(a["id"], 0)))
        for acc in cands:
            lock = self._lock_for(acc["id"])
            if not lock.acquire(blocking=False):
                continue                      # 该账号正在用，换下一个
            if time.time() - self._last.get(acc["id"], 0) < self.cooldown:
                lock.release()
                continue
            return acc, lock
        return None

    def done(self, acc: Dict[str, Any]) -> None:
        self._last[acc["id"]] = time.time()
        acc["use_count"] = (acc.get("use_count") or 0) + 1
        acc["last_used"] = _now()
        self.store.upsert(acc)


if __name__ == "__main__":
    # 生成 10 个账号的导入模板，方便批量填
    tpl = [{"label": f"muse-{i+1}", "viewer_id": "", "cookies": {}, "expires_at": _now() + 7 * 86400} for i in range(10)]
    print(json.dumps(tpl, ensure_ascii=False, indent=2))
