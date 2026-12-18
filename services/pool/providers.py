"""
providers.py —— 真实供应商适配（参数映射来自逆向得到的前端调用脚本）

覆盖：
  图片  openai(GPT Image) / ark(豆包 Seedream) / dashscope(万相 2.6) / bfl(Flux) / minimax(H3)
  视频  ark(豆包 Seedance) / kling(可灵，AK:SK 自签 JWT) / dashscope(万相 2.7/3.0) / openai(/v1/videos)
  文本  openai 兼容 /chat/completions

统一入口：
    generate_image(req) -> list[url]
    generate_video(req) -> list[url]
依赖：requests（视频轮询用同步）
"""
from __future__ import annotations

import base64, hashlib, hmac, json, time, uuid
from dataclasses import dataclass
from typing import Any, Dict, List, Optional

try:
    import requests
except Exception:
    requests = None

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36"


@dataclass
class Req:
    provider: str            # openai | ark | dashscope | bfl | minimax | kling | custom
    base_url: str
    api_key: str
    model: str
    prompt: str
    images: List[str] = None            # data URL 或 https URL
    params: Dict[str, Any] = None       # size/ratio/seconds/resolution/count/quality/...
    video: bool = False


def _size(params: Dict[str, Any], default: str = "1024x1024") -> str:
    s = (params or {}).get("size") or default
    return s if "x" in str(s) else default


def _ratio(params: Dict[str, Any], default: str = "16:9") -> str:
    r = (params or {}).get("ratio")
    return r if r in {"16:9", "9:16", "1:1", "4:3", "3:4"} else default


def _secs(params: Dict[str, Any], default: int = 10) -> int:
    try:
        return max(2, min(30, int((params or {}).get("seconds") or default)))
    except Exception:
        return default


def _res(params: Dict[str, Any]) -> str:
    r = str((params or {}).get("resolution") or "720p").lower()
    if "4k" in r or "2160" in r:
        return "4K"
    if "2k" in r or "1440" in r:
        return "2K"
    return "1080P" if "1080" in r else "480P" if "480" in r else "720P"


def _data_url_to_bytes(u: str) -> Optional[bytes]:
    if not u or not u.startswith("data:"):
        return None
    try:
        return base64.b64decode(u.split(",", 1)[1])
    except Exception:
        return None


def _http(method: str, url: str, *, headers=None, json_body=None, data=None, files=None,
          timeout=180, proxy=None) -> Any:
    if requests is None:
        raise RuntimeError("需要 requests：pip install requests")
    proxies = {"http": proxy, "https": proxy} if proxy else None
    r = requests.request(method, url, headers={"User-Agent": UA, **(headers or {})},
                         json=json_body, data=data, files=files, timeout=timeout, proxies=proxies)
    if r.status_code >= 400:
        raise RuntimeError(f"{url} HTTP {r.status_code}: {r.text[:300]}")
    try:
        return r.json()
    except Exception:
        return r.text


def _poll(fn, done, interval=4, timeout=900):
    t0 = time.time()
    while time.time() - t0 < timeout:
        v = fn()
        r = done(v)
        if r is not None:
            return r
        time.sleep(interval)
    raise TimeoutError("轮询超时")


# --------------------------------------------------------------------------- #
# 图片
# --------------------------------------------------------------------------- #
def _img_openai(req: Req) -> List[str]:
    base = req.base_url.rstrip("/")
    if not req.images:
        body = {"model": req.model, "prompt": req.prompt, "n": int(req.params.get("count", 1)),
                "size": _size(req.params), "response_format": "b64_json"}
        if req.params.get("quality"):
            body["quality"] = req.params["quality"]
        d = _http("POST", f"{base}/images/generations",
                  headers={"Authorization": f"Bearer {req.api_key}", "Content-Type": "application/json"}, json_body=body)
    else:
        files, fields = [], {"model": req.model, "prompt": req.prompt,
                             "n": str(int(req.params.get("count", 1))), "size": _size(req.params),
                             "response_format": "b64_json"}
        for i, u in enumerate(req.images):
            raw = _data_url_to_bytes(u)
            if raw is None:
                continue
            field = "image[]" if len(req.images) > 1 else "image"
            files.append((field, (f"ref{i}.png", raw, "image/png")))
        d = _http("POST", f"{base}/images/edits", headers={"Authorization": f"Bearer {req.api_key}"},
                  data=fields, files=files)
    out = []
    for item in (d.get("data") or []):
        if item.get("b64_json"):
            out.append("data:image/png;base64," + item["b64_json"])
        elif item.get("url"):
            out.append(item["url"])
    return out


def _img_ark(req: Req) -> List[str]:
    """火山方舟 Seedream：/images/generations，size 用 1024x1024，返回 b64 或 url"""
    base = req.base_url.rstrip("/")
    body = {"model": req.model, "prompt": req.prompt, "size": _size(req.params),
            "response_format": "url", "watermark": False}
    if req.images:
        body["image"] = req.images[0]
    d = _http("POST", f"{base}/images/generations",
              headers={"Authorization": f"Bearer {req.api_key}", "Content-Type": "application/json"}, json_body=body)
    out = []
    for item in (d.get("data") or []):
        out.append(item.get("url") or ("data:image/jpeg;base64," + item["b64_json"] if item.get("b64_json") else ""))
    return [u for u in out if u]


def _img_dashscope(req: Req) -> List[str]:
    """万相 2.6 文生图：multimodal-generation/generation（同步）"""
    base = req.base_url.rstrip("/")
    for tail in ("/compatible-mode/v1", "/api/v1"):
        if base.endswith(tail):
            base = base[: -len(tail)]
    content = [{"text": req.prompt}] + [{"image": u} for u in (req.images or [])]
    body = {"model": req.model, "input": {"messages": [{"role": "user", "content": content}]},
            "parameters": {"n": int(req.params.get("count", 1)), "size": _size(req.params),
                           "prompt_extend": True, "watermark": False}}
    d = _http("POST", f"{base}/api/v1/services/aigc/multimodal-generation/generation",
              headers={"Authorization": f"Bearer {req.api_key}", "Content-Type": "application/json"}, json_body=body)
    outs = []
    for ch in (((d.get("output") or {}).get("choices") or [{}])[0].get("message", {}) or {}).get("content", []) or []:
        if ch.get("image"):
            outs.append(ch["image"])
    return outs


def _img_bfl(req: Req) -> List[str]:
    """Black Forest Labs Flux：POST /v1/<model>，再轮询 /v1/get_result?id="""
    base = req.base_url.rstrip("/")
    body = {"prompt": req.prompt, "width": 1024, "height": 1024}
    d = _http("POST", f"{base}/v1/{req.model}", headers={"x-key": req.api_key, "Content-Type": "application/json"},
              json_body=body)
    task_id = d.get("id")
    if not task_id:
        raise RuntimeError("Flux 未返回 task id")
    def done(v):
        if v.get("status") == "Ready":
            return v.get("result", {}).get("sample")
        if v.get("status") in ("Error", "Failed"):
            raise RuntimeError(f"Flux 失败: {v}")
        return None
    url = _poll(lambda: _http("GET", f"{base}/v1/get_result", headers={"x-key": req.api_key}, params={"id": task_id}),
                done, 2, 300)
    return [url] if url else []


def _img_minimax(req: Req) -> List[str]:
    base = req.base_url.rstrip("/")
    path = "/images/edits" if req.images else "/images/generations"
    body = {"model": req.model, "prompt": req.prompt, "n": int(req.params.get("count", 1)),
            "size": _size(req.params), "response_format": "url", "output_format": "jpeg"}
    if req.images:
        body["images"] = [{"image_url": u} for u in req.images[:16]]
    d = _http("POST", f"{base}{path}", headers={"Authorization": f"Bearer {req.api_key}", "Content-Type": "application/json"},
              json_body=body)
    return [i.get("url") for i in (d.get("data") or []) if i.get("url")]


# --------------------------------------------------------------------------- #
# 视频
# --------------------------------------------------------------------------- #
def _vid_ark(req: Req) -> List[str]:
    """火山方舟 Seedance：POST /contents/generations/tasks → 轮询 /contents/generations/tasks/{id}"""
    base = req.base_url.rstrip("/")
    content = [{"type": "text", "text": req.prompt}]
    imgs = req.images or []
    if imgs:
        content.append({"type": "image_url", "image_url": {"url": imgs[0]}})
        if len(imgs) > 1:
            content.append({"type": "image_url", "image_url": {"url": imgs[1]}, "role": "last_frame"})
    body = {"model": req.model,
            "content": content,
            "parameters": {"resolution": _res(req.params).lower(), "duration": _secs(req.params),
                           "ratio": _ratio(req.params), "watermark": False}}
    d = _http("POST", f"{base}/contents/generations/tasks",
              headers={"Authorization": f"Bearer {req.api_key}", "Content-Type": "application/json"}, json_body=body)
    tid = d.get("id")
    if not tid:
        raise RuntimeError(f"Ark 未返回任务 id: {d}")
    def done(v):
        st = (v or {}).get("status")
        if st == "succeeded":
            return ((v.get("content") or {}).get("video_url"))
        if st in ("failed", "canceled"):
            raise RuntimeError(f"Ark 任务失败: {v}")
        return None
    url = _poll(lambda: _http("GET", f"{base}/contents/generations/tasks/{tid}",
                              headers={"Authorization": f"Bearer {req.api_key}"}), done, 5, 1800)
    return [url] if url else []


def _kling_jwt(ak: str, sk: str) -> str:
    def b64u(b: bytes) -> str:
        return base64.urlsafe_b64encode(b).decode().rstrip("=")
    now = int(time.time())
    head = b64u(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    pay = b64u(json.dumps({"iss": ak, "exp": now + 1800, "nbf": now - 5}).encode())
    sig = hmac.new(sk.encode(), f"{head}.{pay}".encode(), hashlib.sha256).digest()
    return f"{head}.{pay}.{b64u(sig)}"


def _vid_kling(req: Req) -> List[str]:
    """可灵：api_key 填 AccessKey:SecretKey；POST /v1/videos/{text2video|image2video}，轮询 /v1/videos/{kind}/{id}"""
    base = req.base_url.rstrip("/")
    parts = [p for p in str(req.api_key).replace("|", ":").replace(",", ":").split(":") if p]
    if len(parts) < 2:
        raise RuntimeError("可灵 key 需填成 AccessKey:SecretKey")
    token = _kling_jwt(parts[0], parts[1])
    kind = "image2video" if req.images else "text2video"
    body: Dict[str, Any] = {"model_name": req.model, "prompt": req.prompt,
                            "duration": str(_secs(req.params, 5)), "mode": "pro"}
    if req.images:
        body["image"] = req.images[0]
        if len(req.images) > 1:
            body["image_tail"] = req.images[1]
    else:
        body["aspect_ratio"] = _ratio(req.params)
    d = _http("POST", f"{base}/v1/videos/{kind}",
              headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"}, json_body=body)
    tid = ((d.get("data") or {}).get("task_id"))
    if not tid:
        raise RuntimeError(f"可灵未返回 task_id: {d}")
    def done(v):
        dd = v.get("data") or {}
        if dd.get("task_status") == "succeed":
            return ((dd.get("task_result") or {}).get("videos") or [{}])[0].get("url")
        if dd.get("task_status") == "failed":
            raise RuntimeError(f"可灵任务失败: {dd.get('task_status_msg')}")
        return None
    url = _poll(lambda: _http("GET", f"{base}/v1/videos/{kind}/{tid}",
                              headers={"Authorization": f"Bearer {_kling_jwt(parts[0], parts[1])}"}), done, 6, 1800)
    return [url] if url else []


def _vid_dashscope(req: Req) -> List[str]:
    """万相：POST /api/v1/services/aigc/video-synthesis（X-DashScope-Async）→ 轮询 /api/v1/tasks/{id}"""
    base = req.base_url.rstrip("/")
    for tail in ("/compatible-mode/v1", "/api/v1"):
        if base.endswith(tail):
            base = base[: -len(tail)]
    imgs = req.images or []
    params = {"resolution": _res(req.params), "duration": _secs(req.params), "prompt_extend": True, "watermark": False}
    inp: Dict[str, Any] = {"prompt": req.prompt}
    if "wan3" in req.model:
        media = []
        if imgs:
            media.append({"type": "first_frame", "url": imgs[0]})
            if len(imgs) > 1:
                media.append({"type": "last_frame", "url": imgs[1]})
        if media:
            inp["media"] = media
        params["ratio"] = "adaptive" if imgs else _ratio(req.params)
    elif "i2v" in req.model:
        if not imgs:
            raise RuntimeError("图生视频需要一张首帧")
        inp["img_url"] = imgs[0]
    else:
        params["ratio"] = _ratio(req.params)
    d = _http("POST", f"{base}/api/v1/services/aigc/video-synthesis",
              headers={"Authorization": f"Bearer {req.api_key}", "Content-Type": "application/json",
                       "X-DashScope-Async": "enable"},
              json_body={"model": req.model, "input": inp, "parameters": params})
    tid = (d.get("output") or {}).get("task_id")
    if not tid:
        raise RuntimeError(f"万相未返回 task_id: {d}")
    def done(v):
        o = v.get("output") or {}
        if o.get("task_status") == "SUCCEEDED":
            return o.get("video_url")
        if o.get("task_status") in ("FAILED", "CANCELED"):
            raise RuntimeError(f"万相失败: {o.get('message')}")
        return None
    url = _poll(lambda: _http("GET", f"{base}/api/v1/tasks/{tid}",
                              headers={"Authorization": f"Bearer {req.api_key}"}), done, 8, 1800)
    return [url] if url else []


def _vid_openai(req: Req) -> List[str]:
    """OpenAI 兼容 /v1/videos（multipart），轮询 /v1/videos/{id}"""
    base = req.base_url.rstrip("/")
    data = {"model": req.model, "prompt": req.prompt, "seconds": str(_secs(req.params)),
            "size": _size(req.params, "1280x720"), "resolution_name": _res(req.params).lower(),
            "mode": "frames" if req.images else "reference"}
    files = []
    if req.images:
        for name, u in zip(("first_frame", "last_frame"), req.images[:2]):
            raw = _data_url_to_bytes(u)
            if raw:
                files.append((name, (f"{name}.png", raw, "image/png")))
    d = _http("POST", f"{base}/videos", headers={"Authorization": f"Bearer {req.api_key}"}, data=data, files=files or None)
    tid = d.get("id")
    if not tid:
        raise RuntimeError(f"/v1/videos 未返回 id: {d}")
    def done(v):
        if v.get("status") in ("failed", "cancelled"):
            raise RuntimeError(f"视频失败: {v.get('error')}")
        return v.get("video_url") or v.get("url")
    url = _poll(lambda: _http("GET", f"{base}/videos/{tid}", headers={"Authorization": f"Bearer {req.api_key}"}),
                done, 5, 1800)
    return [url] if url else []


IMAGE_ADAPTERS = {
    "openai": _img_openai, "ark": _img_ark, "dashscope": _img_dashscope,
    "bfl": _img_bfl, "minimax": _img_minimax, "custom": _img_openai,
}
VIDEO_ADAPTERS = {
    "ark": _vid_ark, "kling": _vid_kling, "dashscope": _vid_dashscope,
    "openai": _vid_openai, "custom": _vid_openai,
}


def generate_image(req: Req) -> List[str]:
    fn = IMAGE_ADAPTERS.get(req.provider)
    if not fn:
        raise RuntimeError(f"未知图片供应商 {req.provider}，可选 {list(IMAGE_ADAPTERS)}")
    return fn(req)


def generate_video(req: Req) -> List[str]:
    fn = VIDEO_ADAPTERS.get(req.provider)
    if not fn:
        raise RuntimeError(f"未知视频供应商 {req.provider}，可选 {list(VIDEO_ADAPTERS)}")
    return fn(req)
