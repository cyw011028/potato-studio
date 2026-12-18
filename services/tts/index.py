"""
services/tts —— 本机配音 / 转写（对应 MuseCanvas 18613 端口 MuseTTS.exe）

逆向得到的契约：
  GET  /health                        （组件未安装时 web 侧反代返回 503）
  GET  /v1/voice/status               组件状态 + 可用音色
  GET  /v1/voice/options              音色/格式/语速选项
  POST /v1/voice/link                 绑定参考音频（声音复刻素材）
  POST /v1/audio/speech               OpenAI 形状：{ model, input, voice, response_format, speed, instructions }
  GET  /components/voice/status       与 /v1/voice/status 同源（web 反代前缀）
  POST /components/voice/configure    选/装组件
  POST /v1/audio/transcriptions       语音转文字（faster-whisper / SenseVoice）

实现：多后端可插拔——
  * piper（本地 .onnx 模型，离线）
  * espeak-ng（系统命令，最快兜底）
  * edge-tts（在线，音质好）
  * 全都没有时返回明确错误 code=voice_backend_missing，并把依赖提示写进 message
"""
from __future__ import annotations

import io, os, shutil, subprocess, tempfile, time, wave, hashlib
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.responses import Response, JSONResponse
from pydantic import BaseModel

DATA = Path(os.environ.get("MC_TTS_DATA", "./data/tts"))
DATA.mkdir(parents=True, exist_ok=True)
KEY = os.environ.get("MC_TTS_KEY", "")
MODEL_DIR = Path(os.environ.get("MC_TTS_ROOT", DATA / "models"))
VOICES_DIR = MODEL_DIR / "voices"
VOICES_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="MuseTTS (rebuilt)", version="0.23.7-compat")

def which(bins: List[str]) -> Optional[str]:
    for b in bins:
        p = shutil.which(b)
        if p:
            return p
    return None

def detect_backend() -> Dict[str, Any]:
    espeak = which(["espeak-ng", "espeak"])
    piper = which(["piper"])
    edge = None
    try:
        import edge_tts  # noqa
        edge = "edge-tts"
    except Exception:
        pass
    whisper = None
    try:
        import faster_whisper  # noqa
        whisper = "faster-whisper"
    except Exception:
        pass
    return {"espeak": espeak, "piper": piper, "edge": edge, "asr": whisper}

VOICES = [
    {"id": "zh-CN-XiaoxiaoNeural", "name": "晓晓（中文女·自然多情绪）", "lang": "zh-CN"},
    {"id": "zh-CN-XiaoyiNeural", "name": "晓伊（中文女·年轻自然）", "lang": "zh-CN"},
    {"id": "zh-CN-liaoning-XiaobeiNeural", "name": "晓北（中文女·犀利强势）", "lang": "zh-CN"},
    {"id": "zh-CN-YunxiNeural", "name": "云希（中文男·沉稳自然）", "lang": "zh-CN"},
    {"id": "zh-CN-YunjianNeural", "name": "云健（中文男·解说权威）", "lang": "zh-CN"},
    {"id": "en-US-AriaNeural", "name": "Aria（英文女·自然多情绪）", "lang": "en-US"},
    {"id": "en-US-JennyNeural", "name": "Jenny（英文女·年轻自然）", "lang": "en-US"},
    {"id": "en-US-AvaNeural", "name": "Ava（英文女·干练职场）", "lang": "en-US"},
    {"id": "en-US-EmmaNeural", "name": "Emma（英文女·沉稳权威）", "lang": "en-US"},
    {"id": "en-US-GuyNeural", "name": "Guy（英文男）", "lang": "en-US"},
    {"id": "zh-CN-female", "name": "中文女声（默认）", "lang": "zh-CN"},
    {"id": "zh-CN-male", "name": "中文男声（默认）", "lang": "zh-CN"},
    {"id": "en-US-female", "name": "English Female（默认）", "lang": "en-US"},
    {"id": "Alloy", "name": "Alloy（OpenAI 兼容名）", "lang": "multi"},
]

@app.get("/health")
def health():
    b = detect_backend()
    ok = any([b["espeak"], b["piper"], b["edge"]])
    return {"ok": ok, "service": "tts", "backends": b, "voices": len(VOICES)}

@app.get("/v1/voice/status")
@app.get("/components/voice/status")
def voice_status():
    b = detect_backend()
    return {"ok": any([b["espeak"], b["piper"], b["edge"]]), "installed": any([b["espeak"], b["piper"], b["edge"]]),
            "backends": b, "voices": VOICES, "modelDir": str(MODEL_DIR)}

@app.get("/v1/voice/options")
def voice_options():
    return {"ok": True, "voices": VOICES,
            "formats": ["mp3", "wav", "opus", "aac", "flac"],
            "speed": {"min": 0.5, "max": 2.0, "default": 1.0}}

class LinkIn(BaseModel):
    name: str
    audioPath: Optional[str] = None
    audioBase64: Optional[str] = None

@app.post("/v1/voice/link")
def voice_link(item: LinkIn):
    """保存参考音频（声音复刻素材）；真实复刻模型接入后在此训练/索引。"""
    if not item.audioBase64 and not item.audioPath:
        raise HTTPException(400, "需要 audioPath 或 audioBase64")
    import base64
    raw = base64.b64decode(item.audioBase64) if item.audioBase64 else Path(item.audioPath).read_bytes()
    digest = hashlib.sha256(raw).hexdigest()[:16]
    dest = VOICES_DIR / f"{item.name}-{digest}.wav"
    dest.write_bytes(raw)
    return {"ok": True, "voiceId": f"custom:{item.name}:{digest}", "path": str(dest),
            "note": "参考音频已保存；接入复刻模型（如 Qwen-TTS/CosyVoice）后即可用于合成"}

@app.post("/components/voice/configure")
def configure(payload: Dict[str, Any] = None):
    return {"ok": True, "backend": payload or {}, "note": "选择/安装组件；生产中在此触发下载与校验"}

class SpeechIn(BaseModel):
    model: str = "tts-1"
    input: str
    voice: str = "zh-CN-female"
    response_format: str = "mp3"
    speed: float = 1.0
    instructions: Optional[str] = None

@app.post("/v1/audio/speech")
def speech(item: SpeechIn):
    b = detect_backend()
    text = item.input.strip()
    if not text:
        raise HTTPException(400, "input 为空")

    # 1) piper：本地 onnx
    if b["piper"]:
        model = next(iter(VOICES_DIR.glob("*.onnx")), None)
        if model:
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
                out = f.name
            p = subprocess.run([b["piper"], "--model", str(model), "--output_file", out],
                               input=text.encode("utf-8"), capture_output=True)
            if p.returncode == 0:
                data = Path(out).read_bytes()
                return _respond(data, item.response_format)

    # 2) edge-tts（在线，支持多角色独立音色与基于 instructions 的情绪语调/语速调节）
    if b["edge"]:
        try:
            import asyncio, edge_tts
            alias_map = {
                "zh-CN-female": "zh-CN-XiaoxiaoNeural",
                "zh-CN-male": "zh-CN-YunxiNeural",
                "en-US-female": "en-US-AriaNeural",
                "en-US-male": "en-US-GuyNeural",
                "Alloy": "en-US-AriaNeural",
            }
            if item.voice in alias_map:
                voice = alias_map[item.voice]
            elif "Neural" in item.voice:
                voice = item.voice
            else:
                voice = "zh-CN-XiaoxiaoNeural" if item.voice.startswith("zh") else "en-US-AriaNeural"

            rate_delta = int((item.speed - 1) * 100)
            pitch_hz = 0
            inst = (item.instructions or "").lower()
            if any(k in inst for k in ("惊讶", "错愕", "恐慌", "震惊", "shock", "surprise")):
                pitch_hz += 10; rate_delta += 8
            elif any(k in inst for k in ("急切", "举报", "紧张", "urgent")):
                pitch_hz += 5; rate_delta += 10
            elif any(k in inst for k in ("强势", "不耐烦", "威胁", "冷硬", "压迫", "stern", "cold")):
                pitch_hz -= 4; rate_delta += 5
            elif any(k in inst for k in ("权威", "果断", "沉稳", "冷静", "镇定", "calm", "firm")):
                pitch_hz -= 6; rate_delta -= 4
            elif any(k in inst for k in ("敷衍", "安抚", "贪婪", "得意", "顺从", "smug")):
                pitch_hz += 3; rate_delta -= 2
            rate = f"{max(-50, min(80, rate_delta)):+d}%"
            pitch = f"{max(-30, min(30, pitch_hz)):+d}Hz"

            async def run():
                buf = io.BytesIO()
                comm = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch)
                async for chunk in comm.stream():
                    if chunk["type"] == "audio":
                        buf.write(chunk["data"])
                return buf.getvalue()
            data = asyncio.run(run())
            if data:
                return _respond(data, item.response_format, src_ext=".mp3")
        except Exception:
            pass

    # 3) espeak-ng（离线兜底，生成 wav）
    if b["espeak"]:
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
            out = f.name
        subprocess.run([b["espeak"], "-v", "zh" if item.voice.startswith("zh") else "en", "-s",
                        str(int(175 * item.speed)), "-w", out, text], capture_output=True)
        if Path(out).exists() and Path(out).stat().st_size > 44:
            return _respond(Path(out).read_bytes(), item.response_format, src_ext=".wav")

    return JSONResponse(status_code=503, content={
        "ok": False, "code": "voice_backend_missing",
        "message": "未检测到可用语音后端：装 piper(推荐离线)、espeak-ng(最快) 或 pip install edge-tts(在线)"
    })

def _respond(data: bytes, fmt: str, src_ext: str = ".wav") -> Response:
    mime = {"mp3": "audio/mpeg", "opus": "audio/ogg", "aac": "audio/aac", "flac": "audio/flac", "wav": "audio/wav"}.get(fmt, "audio/wav")
    if f".{fmt}" == src_ext:
        return Response(data, media_type=mime)
    ff = shutil.which("ffmpeg")
    if ff:
        with tempfile.NamedTemporaryFile(suffix=src_ext, delete=False) as src, tempfile.NamedTemporaryFile(suffix=f".{fmt}", delete=False) as dst:
            src.write(data); src.flush()
            subprocess.run([ff, "-y", "-i", src.name, dst.name], capture_output=True)
            if Path(dst.name).exists() and Path(dst.name).stat().st_size > 0:
                data = Path(dst.name).read_bytes()
    return Response(data, media_type=mime)

@app.post("/v1/audio/transcriptions")
async def transcriptions(file: UploadFile = File(...), model: str = Form("whisper-1")):
    b = detect_backend()
    raw = await file.read()
    tmp = Path(tempfile.mkstemp(suffix=Path(file.filename or "a.wav").suffix or ".wav")[1])
    tmp.write_bytes(raw)
    if b["asr"]:
        try:
            from faster_whisper import WhisperModel
            m = WhisperModel(os.environ.get("WHISPER_MODEL", "small"), device="cpu", compute_type="int8")
            segs, _ = m.transcribe(str(tmp))
            return {"text": "".join(s.text for s in segs), "backend": "faster-whisper"}
        except Exception as e:
            return {"text": "", "error": str(e)}
    return JSONResponse(status_code=503, content={
        "ok": False, "code": "asr_backend_missing",
        "message": "未安装 faster-whisper：pip install faster-whisper，并把模型放到 WHISPER_MODEL 目录"
    })

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=int(os.environ.get("MC_TTS_PORT", "18613")))
