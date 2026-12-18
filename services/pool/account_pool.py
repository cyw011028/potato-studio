"""
account_pool.py —— 规模化账号池（SQLite + 分片保活 + 一号一代理 + 健康分/隔离）

替换 bulk_accounts 的 JSON 方案，支持几千个账号：
  * 存储：SQLite（WAL），字段索引在 (health, use_count)，不再全量读写 JSON
  * 导入：流式批处理（iterable → executemany），支持上千条
  * 保活：N 个分片线程 + 随机抖动，失败 3 次进隔离区（state='quarantined'）
  * 调度：健康分权重 + 同代理互斥（避免同 IP 并发）+ 指数退避
  * 迁移：bootstrap 时自动把旧 accounts.json 灌进库

表结构：
  accounts(id PK, label, viewer, cookies, proxy, state, health, attempts, use_count,
           expires_at, last_ok, last_used, created_at, note)
  events(id PK, account_id, ts, kind, detail)   -- 登录/续签/失败/隔离审计
"""
from __future__ import annotations

import json, os, random, sqlite3, threading, time, uuid
from pathlib import Path
from typing import Any, Dict, Iterable, Iterator, List, Optional, Tuple

SCHEMA = """
CREATE TABLE IF NOT EXISTS accounts(
  id TEXT PRIMARY KEY, label TEXT, viewer TEXT UNIQUE, cookies TEXT, proxy TEXT,
  state TEXT DEFAULT 'ok', health INTEGER DEFAULT 100, attempts INTEGER DEFAULT 0,
  use_count INTEGER DEFAULT 0, expires_at INTEGER, last_ok INTEGER, last_used INTEGER,
  created_at INTEGER, note TEXT);
CREATE INDEX IF NOT EXISTS idx_pick ON accounts(state, health DESC, use_count ASC);
CREATE INDEX IF NOT EXISTS idx_proxy ON accounts(proxy);
CREATE TABLE IF NOT EXISTS events(
  id TEXT PRIMARY KEY, account_id TEXT, ts INTEGER, kind TEXT, detail TEXT);
CREATE INDEX IF NOT EXISTS idx_ev ON events(account_id, ts DESC);
"""

QUARANTINE_AFTER = int(os.environ.get("ACCOUNT_QUARANTINE_AFTER", "3"))
SHARDS = int(os.environ.get("ACCOUNT_KEEPALIVE_SHARDS", "4"))
JITTER = float(os.environ.get("ACCOUNT_KEEPALIVE_JITTER", "0.3"))


class AccountRepo:
    def __init__(self, db_path: Path):
        self.path = Path(db_path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._local = threading.local()
        with self._conn() as c:
            c.executescript(SCHEMA)

    # ---- 连接（每线程一个） ----
    def _conn(self) -> sqlite3.Connection:
        conn = getattr(self._local, "conn", None)
        if conn is None:
            conn = sqlite3.connect(self.path, timeout=30, check_same_thread=False)
            conn.row_factory = sqlite3.Row
            conn.execute("PRAGMA journal_mode=WAL")
            conn.execute("PRAGMA synchronous=NORMAL")
            self._local.conn = conn
        return conn

    # ---- 写 ----
    def upsert(self, acc: Dict[str, Any]) -> None:
        acc.setdefault("id", uuid.uuid4().hex[:12])
        acc.setdefault("state", "ok")
        acc.setdefault("health", 100)
        acc.setdefault("created_at", int(time.time()))
        with self._conn() as c:
            c.execute("""INSERT INTO accounts(id,label,viewer,cookies,proxy,state,health,attempts,use_count,
                         expires_at,last_ok,last_used,created_at,note)
                         VALUES(:id,:label,:viewer,:cookies,:proxy,:state,:health,:attempts,:use_count,
                         :expires_at,:last_ok,:last_used,:created_at,:note)
                         ON CONFLICT(id) DO UPDATE SET
                           label=excluded.label, cookies=excluded.cookies, proxy=excluded.proxy,
                           state=excluded.state, health=excluded.health,
                           expires_at=excluded.expires_at, last_ok=excluded.last_ok,
                           note=excluded.note""", {k: acc.get(k) for k in (
                "id", "label", "viewer", "cookies", "proxy", "state", "health", "attempts",
                "use_count", "expires_at", "last_ok", "last_used", "created_at", "note")})

    def stream_import(self, items: Iterable[Dict[str, Any]], batch: int = 500) -> Dict[str, int]:
        """流式导入：按 viewer 去重（重复=续期），分批 executemany"""
        added = updated = skipped = 0
        buf: List[Tuple] = []
        for it in items:
            cookies = it.get("cookies")
            if not cookies:
                skipped += 1
                continue
            viewer = it.get("viewer_id") or it.get("muse_user_key")
            row = (uuid.uuid4().hex[:12], it.get("label") or f"muse-{int(time.time())}",
                   viewer, json.dumps(cookies, ensure_ascii=False) if not isinstance(cookies, str) else cookies,
                   it.get("proxy"), "ok", 100, 0, 0,
                   int(it.get("expires_at") or time.time() + 7 * 86400), None, None, int(time.time()), "bulk-import")
            buf.append(row)
            if len(buf) >= batch:
                a, u = self._flush(buf)
                added += a; updated += u
                buf.clear()
        if buf:
            a, u = self._flush(buf)
            added += a; updated += u
        return {"added": added, "updated": updated, "skipped": skipped}

    def _flush(self, rows: List[Tuple]) -> Tuple[int, int]:
        added = updated = 0
        with self._conn() as c:
            for r in rows:
                exist = c.execute("SELECT id FROM accounts WHERE viewer=? AND viewer IS NOT NULL", (r[2],)).fetchone() if r[2] else None
                if exist:
                    c.execute("""UPDATE accounts SET cookies=?, expires_at=?, state='ok', health=100,
                                 last_ok=?, note='bulk-refresh' WHERE id=?""",
                              (r[3], r[9], int(time.time()), exist["id"]))
                    updated += 1
                else:
                    c.execute("""INSERT INTO accounts(id,label,viewer,cookies,proxy,state,health,attempts,
                                 use_count,expires_at,last_ok,last_used,created_at,note)
                                 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)""", r)
                    added += 1
        return added, updated

    def touch(self, acc_id: str, **fields) -> None:
        if not fields:
            return
        cols = ", ".join(f"{k}=?" for k in fields)
        with self._conn() as c:
            c.execute(f"UPDATE accounts SET {cols} WHERE id=?", (*fields.values(), acc_id))

    def mark_failure(self, acc_id: str, reason: str) -> None:
        """失败累计：健康分 -20，达阈值进隔离区"""
        with self._conn() as c:
            row = c.execute("SELECT attempts, health FROM accounts WHERE id=?", (acc_id,)).fetchone()
            if not row:
                return
            attempts = (row["attempts"] or 0) + 1
            health = max(0, (row["health"] or 100) - 20)
            state = "quarantined" if attempts >= QUARANTINE_AFTER else "ok"
            c.execute("UPDATE accounts SET attempts=?, health=?, state=?, note=? WHERE id=?",
                      (attempts, health, state, reason[:200], acc_id))
            c.execute("INSERT INTO events(id,account_id,ts,kind,detail) VALUES(?,?,?,?,?)",
                      (uuid.uuid4().hex, acc_id, int(time.time()), "failure", reason[:300]))

    def mark_ok(self, acc_id: str, expires_at: Optional[int] = None) -> None:
        with self._conn() as c:
            c.execute("""UPDATE accounts SET state='ok', health=MIN(100,health+5), attempts=0,
                         last_ok=? WHERE id=?""", (int(time.time()), acc_id))
            if expires_at:
                c.execute("UPDATE accounts SET expires_at=? WHERE id=?", (expires_at, acc_id))

    def delete(self, acc_id: str) -> int:
        with self._conn() as c:
            c.execute("DELETE FROM accounts WHERE id=?", (acc_id,))
            return c.execute("SELECT COUNT(*) FROM accounts").fetchone()[0]

    # ---- 读 ----
    def count(self) -> Dict[str, int]:
        with self._conn() as c:
            rows = c.execute("SELECT state, COUNT(*) n FROM accounts GROUP BY state").fetchall()
            total = sum(r["n"] for r in rows)
            return {"total": total, **{r["state"]: r["n"] for r in rows}}

    def pick(self, exclude: Iterable[str] = (), busy_proxies: Iterable[str] = ()) -> Optional[sqlite3.Row]:
        """健康分高、用得少、非隔离；同代理已在用的跳过（避免同 IP 并发）"""
        ex = tuple(exclude) or ("",)
        blocked = tuple(p for p in busy_proxies if p) or ("",)
        with self._conn() as c:
            return c.execute(
                """SELECT * FROM accounts
                   WHERE state='ok' AND (expires_at IS NULL OR expires_at > ?)
                     AND id NOT IN (%s)
                     AND (proxy IS NULL OR proxy NOT IN (%s))
                   ORDER BY health DESC, use_count ASC, last_used ASC NULLS FIRST
                   LIMIT 1""" % (",".join("?" * len(ex)), ",".join("?" * len(blocked))),
                (int(time.time()), *ex, *blocked)).fetchone()


class ShardedKeepAlive:
    """分片保活：N 线程，每片按 id 取模；成功续期、失败累计隔离"""

    def __init__(self, repo: AccountRepo, renew_fn, interval: int = 600, shards: int = SHARDS):
        self.repo, self.renew, self.interval, self.shards = repo, renew_fn, interval, max(1, shards)
        self._stop = threading.Event()
        self._threads: List[threading.Thread] = []

    def start(self) -> None:
        for i in range(self.shards):
            t = threading.Thread(target=self._loop, args=(i,), name=f"keepalive-{i}", daemon=True)
            t.start()
            self._threads.append(t)

    def _loop(self, shard: int) -> None:
        while not self._stop.wait(self.interval * (1 + random.random() * JITTER)):
            if self._stop.is_set():
                return
            ids = [r["id"] for r in self.repo._conn().execute("SELECT id FROM accounts WHERE state='ok'")]
            mine = [x for x in ids if hash(x) % self.shards == shard]
            for acc_id in mine:
                try:
                    exp = self.renew(acc_id)
                    self.repo.mark_ok(acc_id, exp)
                except Exception as e:
                    self.repo.mark_failure(acc_id, f"keepalive: {e}")

    def stop(self) -> None:
        self._stop.set()


def migrate_json(repo: AccountRepo, json_path: Path) -> int:
    """把旧 accounts.json 灌进 SQLite（viewer 去重）"""
    if not Path(json_path).exists():
        return 0
    try:
        arr = json.loads(Path(json_path).read_text(encoding="utf-8"))
    except Exception:
        return 0
    n = 0
    for a in arr:
        ident = a.get("identity") if isinstance(a.get("identity"), dict) else {}
        repo.upsert({
            "id": a.get("id") or uuid.uuid4().hex[:12],
            "label": a.get("label"), "viewer": ident.get("viewer_id") or a.get("muse_user_key"),
            "cookies": a.get("cookies"), "proxy": a.get("proxy"),
            "state": "ok" if a.get("ok", True) else "quarantined",
            "expires_at": a.get("expires_at"), "note": a.get("note"),
        })
        n += 1
    return n


if __name__ == "__main__":
    repo = AccountRepo(Path(os.environ.get("MUSE2API_HOME", "./data/pool")) / "accounts.sqlite3")
    print(json.dumps(repo.count(), ensure_ascii=False))
