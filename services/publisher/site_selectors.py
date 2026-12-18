"""
selectors.py —— 发布器"自愈选择器"：不依赖你抓包，运行时按候选列表自动命中

思路：每个平台字段给一组候选选择器（覆盖主流创作者后台的常见结构），
     运行时逐个尝试，第一个可见且可用的就用；命不中时回退到语义匹配
     （按 placeholder / aria-label / 按钮文本 模糊找）。

用法：
    from selectors import Field
    Field.upload(page, "/path/to/video.mp4")     # 上传文件
    Field.title(page, "标题文本")                 # 填标题
    Field.desc(page, "正文/话题")                 # 填正文
    Field.cover(page, "/path/to/cover.png")      # 设封面
    Field.submit(page, dry_run=True)             # 点发布（dry_run 只探测不点）

调试：
    python selectors.py --url https://creator.douyin.com/...   # 打印每个字段命中了哪个选择器
"""
from __future__ import annotations

from typing import Iterable, List, Optional

# 每个字段的候选选择器（越靠前越优先）
CANDIDATES = {
    "file": [
        "input[type=file][accept*=video]", "input[type=file]", "input[accept*=mp4]",
        "input[type=file][name*=video]", "input[type=file][name*=upload]",
    ],
    "title": [
        "input[placeholder*=标题]", "input[placeholder*=title]", "input[placeholder*=名称]",
        "input[name=title]", "input[maxlength='30']", "input[maxlength='55']",
        "textarea[placeholder*=标题]", "div[contenteditable=true][data-placeholder*=标题]",
        "#title", ".title-input input",
    ],
    "desc": [
        "div[contenteditable=true]", "textarea[placeholder*=简介]", "textarea[placeholder*=描述]",
        "textarea[placeholder*=文案]", "textarea[placeholder*=说点什么]",
        "input[placeholder*=简介]", ".editor-body [contenteditable=true]",
    ],
    "cover": [
        "input[type=file][accept*=image]", "input[type=file][name*=cover]",
        "input[type=file][accept*=png]", "input[type=file][accept*=jpg]",
    ],
    "submit": [
        "button:has-text('发布')", "button:has-text('立即发布')", "button:has-text('确认发布')",
        "button:has-text('投稿')", "button:has-text('提交')", "button:has-text('Publish')",
        "button:has-text('Post')", "[data-e2e*=publish]", "[role=button]:has-text('发布')",
    ],
}

# 语义兜底（正则式关键字，用于按文本找按钮/输入框）
SEMANTIC = {
    "title": ["标题", "title", "名称"],
    "desc": ["简介", "描述", "文案", "caption", "说点什么", "描述你的"],
    "submit": ["发布", "投稿", "提交", "publish", "post"],
    "cover": ["封面", "cover"],
}


def _first_visible(page, selectors: Iterable[str], timeout: int = 1200):
    for sel in selectors:
        try:
            loc = page.locator(sel).first
            loc.wait_for(state="visible", timeout=timeout)
            return sel, loc
        except Exception:
            continue
    return None, None


def _semantic(page, keywords: List[str]):
    for kw in keywords:
        # 输入框（placeholder / aria-label）
        for attr in ("placeholder", "aria-label"):
            try:
                loc = page.locator(f"[{attr}*='{kw}']").first
                loc.wait_for(state="visible", timeout=800)
                return f"[{attr}*='{kw}']", loc
            except Exception:
                pass
        # 按钮（文本）
        try:
            loc = page.get_by_role("button", name=kw).first
            loc.wait_for(state="visible", timeout=800)
            return f"role=button[name={kw}]", loc
        except Exception:
            pass
    return None, None


class Field:
    """每个方法返回命中的选择器（便于记录/排查），失败抛异常。"""

    @staticmethod
    def _resolve(page, field: str, timeout: int = 1500):
        sel, loc = _first_visible(page, CANDIDATES.get(field, []), timeout)
        if loc is None:
            sel, loc = _semantic(page, SEMANTIC.get(field, []))
        if loc is None:
            raise RuntimeError(f"{field}_selector_not_found（可用 --probe 打印页面结构后补充 CANDIDATES）")
        return sel, loc

    @staticmethod
    def upload(page, path: str) -> str:
        sel, loc = Field._resolve(page, "file")
        loc.set_input_files(path)
        return sel

    @staticmethod
    def title(page, text: str) -> str:
        sel, loc = Field._resolve(page, "title")
        loc.click()
        try:
            loc.fill(text)
        except Exception:
            page.keyboard.insert_text(text)
        return sel

    @staticmethod
    def desc(page, text: str) -> str:
        sel, loc = Field._resolve(page, "desc")
        loc.click()
        try:
            loc.fill(text)
        except Exception:
            page.keyboard.insert_text(text)
        return sel

    @staticmethod
    def cover(page, path: Optional[str]) -> Optional[str]:
        if not path:
            return None
        sel, loc = Field._resolve(page, "cover")
        loc.set_input_files(path)
        return sel

    @staticmethod
    def submit(page, dry_run: bool = True) -> str:
        sel, loc = Field._resolve(page, "submit")
        if not dry_run:
            loc.click()
        return sel


def probe(page) -> dict:
    """打印每个字段命中了哪个选择器，用于排查（不用真发）"""
    out = {}
    for f in ("file", "title", "desc", "cover", "submit"):
        try:
            sel, _ = Field._resolve(page, f, 800)
            out[f] = sel
        except Exception as e:
            out[f] = f"MISS({e})"
    # 附页面线索：所有 file input / contenteditable / 按钮文本
    def gather(js: str):
        try:
            return page.evaluate(js)
        except Exception:
            return []
    out["_fileInputs"] = gather("() => [...document.querySelectorAll('input[type=file]')].map(e => e.outerHTML.slice(0,120))")
    out["_editables"] = gather("() => [...document.querySelectorAll('[contenteditable=true]')].map(e => e.getAttribute('data-placeholder')||e.className).slice(0,10)")
    out["_buttons"] = gather("() => [...document.querySelectorAll('button')].map(e => (e.innerText||'').trim()).filter(Boolean).slice(0,30)")
    return out


if __name__ == "__main__":
    import argparse, json
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--cdp", type=int, default=0)
    ap.add_argument("--wait", type=int, default=15)
    a = ap.parse_args()
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        if a.cdp:
            b = p.chromium.connect_over_cdp(f"http://127.0.0.1:{a.cdp}")
            ctx = b.contexts[0] if b.contexts else b.new_context()
            pg = ctx.pages[0] if ctx.pages else ctx.new_page()
        else:
            b = p.chromium.launch(channel="chrome", headless=False)
            pg = b.new_context(locale="zh-CN").new_page()
        pg.goto(a.url, wait_until="domcontentloaded", timeout=60000)
        pg.wait_for_timeout(a.wait * 1000)
        print(json.dumps(probe(pg), ensure_ascii=False, indent=2))
