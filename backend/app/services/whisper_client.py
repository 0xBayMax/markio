"""语音转写：本机 faster-whisper，或在线接口（OpenAI 兼容 / 智谱 GLM / 通义 Qwen / MiniMax）。"""
import asyncio
import base64
import logging
import os
import re
import subprocess
import threading
import wave
from pathlib import Path
from typing import Callable, Optional

import httpx

from app.core.config import settings
from app.core.user_settings import UserSettings
from app.services import media

logger = logging.getLogger(__name__)

# 进度回调：参数为 0~1 的转写进度和一句给用户看的说明
ProgressFn = Callable[[float, str], None]

# 设置页可选的本地模型（名称 → HuggingFace 仓库、约略大小）
LOCAL_MODELS = {
    "tiny": ("Systran/faster-whisper-tiny", "75 MB"),
    "base": ("Systran/faster-whisper-base", "145 MB"),
    "small": ("Systran/faster-whisper-small", "485 MB"),
    "medium": ("Systran/faster-whisper-medium", "1.5 GB"),
    "large-v3-turbo": ("mobiuslabsgmbh/faster-whisper-large-v3-turbo", "1.6 GB"),
    "large-v3": ("Systran/faster-whisper-large-v3", "3.1 GB"),
}
_MODEL_FILES = ["config.json", "preprocessor_config.json", "model.bin", "tokenizer.json", "vocabulary.*"]


def format_segments(segments: list[dict]) -> str:
    """一行一句、前面带 "- "，句子之间空一行（与云端版产物格式一致）。"""
    lines = [f"- {s['text'].strip()}" for s in segments if s.get("text", "").strip()]
    return "\n\n".join(lines)


SAMPLE_RATE = 16000

# 只收短音频的接口：按静音切成不超过这个秒数的片段再逐段识别
#   GLM-ASR 单次 ≤30 秒；Qwen3-ASR 兼容模式按 30 秒处理；MiniMax 单次 ≤500 秒
API_CHUNK_LIMIT = {"glm": 28, "qwen": 30, "minimax": 300}


def decode_pcm(audio: Path) -> "np.ndarray":
    """用随包的 ffmpeg 解码成 16kHz 单声道 float32。
    不走 faster-whisper 自带的 PyAV 解码：新版 PyAV 改了接口会直接报错。"""
    import numpy as np
    out = subprocess.run(
        [media.ffmpeg_exe(), "-nostdin", "-i", str(audio), "-f", "f32le", "-ac", "1", "-ar", str(SAMPLE_RATE), "-"],
        capture_output=True, check=True, **media.NO_WINDOW,
    ).stdout
    return np.frombuffer(out, np.float32)


def vad_chunks(pcm, max_seconds: float) -> list[tuple[float, float]]:
    """用 faster-whisper 自带的 Silero VAD 找出说话段，相邻段合并到不超过 max_seconds。
    返回 [(开始秒, 结束秒)]；整段静音时返回空列表。"""
    from faster_whisper.vad import VadOptions, get_speech_timestamps
    options = VadOptions(max_speech_duration_s=max_seconds, min_silence_duration_ms=300, speech_pad_ms=200)
    chunks: list[tuple[float, float]] = []
    for ts in get_speech_timestamps(pcm, options):
        start, end = ts["start"] / SAMPLE_RATE, ts["end"] / SAMPLE_RATE
        if chunks and end - chunks[-1][0] <= max_seconds:
            chunks[-1] = (chunks[-1][0], end)
        else:
            chunks.append((start, end))
    return chunks


def write_wav(pcm, start: float, end: float, path: Path) -> None:
    import numpy as np
    piece = pcm[int(start * SAMPLE_RATE):int(end * SAMPLE_RATE)]
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SAMPLE_RATE)
        w.writeframes((np.clip(piece, -1, 1) * 32767).astype("<i2").tobytes())


def spread_segments(text: str, start: float, end: float) -> list[dict]:
    """接口只返回整段文字时：按句切开，按字数比例分配这一片的时长，生成近似时间轴。"""
    sentences = [x.strip() for x in re.split(r"(?<=[。！？.!?])\s*", text.strip()) if x.strip()]
    total = sum(len(x) for x in sentences) or 1
    segments, t = [], start
    for sentence in sentences:
        length = (end - start) * len(sentence) / total
        segments.append({"start": t, "end": t + length, "text": sentence})
        t += length
    return segments


def split_sentences(text: str) -> str:
    """接口只返回纯文本、没有分段时，按句末标点手动分句。"""
    parts = re.split(r"([。！？.!?])", text)
    sentences, current = [], ""
    for part in parts:
        current += part
        if part in "。！？.!?":
            if current.strip():
                sentences.append(current.strip())
            current = ""
    if current.strip():
        sentences.append(current.strip())
    return "\n\n".join(f"- {s}" for s in sentences)


class LocalWhisper:
    """本机运行的 faster-whisper。模型首次使用时下载到数据目录，之后离线可用。"""

    def __init__(self):
        self._model = None
        self._model_name: Optional[str] = None
        self._lock = threading.Lock()

    @staticmethod
    def is_downloaded(name: str) -> bool:
        from huggingface_hub import try_to_load_from_cache
        repo = LOCAL_MODELS.get(name, (None,))[0]
        if not repo:
            return False
        path = try_to_load_from_cache(repo, "model.bin", cache_dir=str(settings.MODELS_DIR))
        return isinstance(path, str)

    def _load(self, name: str, hf_endpoint: str, progress: ProgressFn):
        from faster_whisper import WhisperModel
        from huggingface_hub import snapshot_download

        if name not in LOCAL_MODELS:
            raise Exception(f"未知的本地模型: {name}")
        if self._model is not None and self._model_name == name:
            return self._model

        repo, size = LOCAL_MODELS[name]
        if not self.is_downloaded(name):
            progress(0.0, f"首次使用，正在下载模型 {name}（约 {size}）…")
        try:
            model_dir = snapshot_download(
                repo,
                cache_dir=str(settings.MODELS_DIR),
                allow_patterns=_MODEL_FILES,
                endpoint=hf_endpoint or None,
            )
        except Exception as e:
            raise Exception(
                f"模型下载失败：{e}。国内网络可在「设置」里把 HuggingFace 镜像填为 https://hf-mirror.com 后重试。"
            )
        progress(0.0, f"正在加载模型 {name}…")
        self._model = WhisperModel(model_dir, device="auto", compute_type="auto")
        self._model_name = name
        return self._model

    def _transcribe_sync(self, audio: Path, cfg: UserSettings, progress: ProgressFn) -> dict:
        with self._lock:  # 同一时间只跑一个本地模型，避免 CPU/内存被打满
            model = self._load(cfg.local_model, cfg.hf_endpoint, progress)
            pcm = decode_pcm(audio)
            language = cfg.language or model.detect_language(pcm, vad_filter=True)[0]
            # Whisper 转写中文时常混出繁体字，给一句简体提示把输出拉回简体
            prompt = "以下是普通话的句子，使用简体中文。" if language.startswith("zh") else None
            seg_iter, info = model.transcribe(pcm, language=language, initial_prompt=prompt, vad_filter=True)
            progress(0.0, f"识别语言：{info.language}，开始转写…")
            segments = []
            for seg in seg_iter:
                segments.append({"start": seg.start, "end": seg.end, "text": seg.text.strip()})
                if info.duration:
                    progress(min(seg.end / info.duration, 1.0), "本地模型转写中…")
            return {"text": format_segments(segments), "segments": segments}

    async def transcribe(self, audio: Path, cfg: UserSettings, progress: ProgressFn) -> dict:
        return await asyncio.to_thread(self._transcribe_sync, audio, cfg, progress)


def _auth(cfg: UserSettings) -> dict:
    return {"Authorization": f"Bearer {cfg.asr_api_key}"} if cfg.asr_api_key else {}


def _message_text(data: dict) -> str:
    """chat.completion 结构里取文字（content 可能是字符串，也可能是分段列表）。"""
    content = ((data.get("choices") or [{}])[0].get("message") or {}).get("content") or ""
    if isinstance(content, list):
        content = "".join(part.get("text", "") for part in content if isinstance(part, dict))
    return content


async def _request_glm(client: httpx.AsyncClient, wav: Path, cfg: UserSettings) -> httpx.Response:
    # 智谱 GLM-ASR：multipart，只收 wav/mp3、≤30 秒；不支持指定语言
    return await client.post(
        cfg.asr_base_url.rstrip("/") + "/audio/transcriptions",
        headers=_auth(cfg),
        data={"model": cfg.asr_model, "stream": "false"},
        files={"file": (wav.name, wav.read_bytes(), "audio/wav")},
    )


async def _request_qwen(client: httpx.AsyncClient, wav: Path, cfg: UserSettings) -> httpx.Response:
    # 通义 Qwen3-ASR：走兼容模式的 /chat/completions，音频以 base64 放在 input_audio 里
    audio_b64 = base64.b64encode(wav.read_bytes()).decode()
    asr_options = {"enable_itn": False}
    if cfg.language:
        asr_options["language"] = cfg.language
    body = {
        "model": cfg.asr_model,
        "messages": [{"role": "user", "content": [
            {"type": "input_audio", "input_audio": {"data": f"data:audio/wav;base64,{audio_b64}"}},
        ]}],
        "stream": False,
        "asr_options": asr_options,
    }
    return await client.post(cfg.asr_base_url.rstrip("/") + "/chat/completions", headers=_auth(cfg), json=body)


async def _request_minimax(client: httpx.AsyncClient, wav: Path, cfg: UserSettings) -> httpx.Response:
    # MiniMax：multipart，≤500 秒；语言放在 HTTP 头 language 里
    headers = _auth(cfg)
    if cfg.language:
        headers["language"] = cfg.language
    return await client.post(
        cfg.asr_base_url.rstrip("/") + "/speech_to_text",
        headers=headers,
        data={"model": cfg.asr_model, "response_format": "verbose_json", "timestamp_level": "sentence"},
        files={"file": (wav.name, wav.read_bytes(), "audio/wav")},
    )


_REQUESTS = {"glm": _request_glm, "qwen": _request_qwen, "minimax": _request_minimax}


def parse_api_result(api_type: str, data: dict) -> dict:
    """把三家的返回统一成 {"text", "segments"}，segments 的时间相对这一片的开头。"""
    base_resp = data.get("base_resp") or {}
    if base_resp.get("status_code", 0) != 0:  # MiniMax 出错时 HTTP 仍是 200
        raise Exception(f"转写接口报错：{base_resp.get('status_msg') or base_resp}")
    if api_type == "qwen":
        return {"text": _message_text(data), "segments": []}
    if api_type == "glm":
        return {"text": data.get("text") or _message_text(data), "segments": []}
    segments = [
        {"start": float(x.get("start", 0)), "end": float(x.get("end", 0)), "text": (x.get("text") or "").strip()}
        for x in data.get("segments") or []
    ]
    return {"text": data.get("text") or "", "segments": segments}


class ApiWhisper:
    """在线转写接口。
    openai：OpenAI 兼容（OpenAI、Groq、硅基流动等），长音频固定 10 分钟一片并发识别；
    glm / qwen / minimax：只收短音频，先按静音切片再并发识别。"""

    def __init__(self):
        self._concurrency = asyncio.Semaphore(3)

    async def _post(self, path: Path, cfg: UserSettings, response_format: str) -> httpx.Response:
        url = cfg.asr_base_url.rstrip("/") + "/audio/transcriptions"
        headers = {"Authorization": f"Bearer {cfg.asr_api_key}"} if cfg.asr_api_key else {}
        data = {"model": cfg.asr_model, "response_format": response_format}
        if cfg.language:
            data["language"] = cfg.language
        async with httpx.AsyncClient(timeout=300.0) as client:
            with open(path, "rb") as f:
                files = {"file": (os.path.basename(path), f, "audio/mpeg")}
                return await client.post(url, headers=headers, data=data, files=files)

    async def _transcribe_chunk(self, path: Path, cfg: UserSettings, offset: float) -> dict:
        retry_delays = [5, 15, 30, 60]  # 429/5xx 退避重试
        response_format = "verbose_json"
        async with self._concurrency:
            attempt = 0
            while True:
                resp = await self._post(path, cfg, response_format)
                # 部分模型（如 gpt-4o-transcribe）不支持 verbose_json，降级为 json 只拿纯文本
                if resp.status_code == 400 and response_format == "verbose_json" and "response_format" in resp.text:
                    response_format = "json"
                    continue
                if resp.status_code in (429, 500, 502, 503, 504) and attempt < len(retry_delays):
                    logger.warning(f"转写接口返回 {resp.status_code}，{retry_delays[attempt]} 秒后重试")
                    await asyncio.sleep(retry_delays[attempt])
                    attempt += 1
                    continue
                if resp.status_code >= 400:
                    raise Exception(f"转写接口返回 {resp.status_code}：{resp.text[:300]}")
                break
        data = resp.json()
        segments = [
            {"start": s.get("start", 0) + offset, "end": s.get("end", 0) + offset, "text": s.get("text", "").strip()}
            for s in data.get("segments", []) or []
        ]
        return {"text": data.get("text", ""), "segments": segments}

    async def _send(self, request, client: httpx.AsyncClient, wav: Path, cfg: UserSettings) -> dict:
        retry_delays = [5, 15, 30, 60]  # 429/5xx 退避重试
        async with self._concurrency:
            for attempt in range(len(retry_delays) + 1):
                resp = await request(client, wav, cfg)
                if resp.status_code in (429, 500, 502, 503, 504) and attempt < len(retry_delays):
                    logger.warning(f"转写接口返回 {resp.status_code}，{retry_delays[attempt]} 秒后重试")
                    await asyncio.sleep(retry_delays[attempt])
                    continue
                if resp.status_code >= 400:
                    raise Exception(f"转写接口返回 {resp.status_code}：{resp.text[:300]}")
                return parse_api_result(cfg.asr_api_type, resp.json())

    async def _transcribe_vad(self, audio: Path, cfg: UserSettings, progress: ProgressFn) -> dict:
        pcm = await asyncio.to_thread(decode_pcm, audio)
        chunks = await asyncio.to_thread(vad_chunks, pcm, API_CHUNK_LIMIT[cfg.asr_api_type])
        if not chunks:
            return {"text": "", "segments": []}
        progress(0.0, f"调用在线接口转写（按停顿切成 {len(chunks)} 段）…")
        request = _REQUESTS[cfg.asr_api_type]
        done = 0

        async def run(client: httpx.AsyncClient, i: int, start: float, end: float) -> list[dict]:
            nonlocal done
            wav = audio.parent / f"vad_{i:04d}.wav"
            write_wav(pcm, start, end, wav)
            try:
                result = await self._send(request, client, wav, cfg)
            finally:
                wav.unlink(missing_ok=True)
            done += 1
            progress(done / len(chunks), f"已完成 {done}/{len(chunks)} 段")
            if result["segments"]:
                return [{**x, "start": x["start"] + start, "end": x["end"] + start} for x in result["segments"]]
            return spread_segments(result["text"], start, end)

        async with httpx.AsyncClient(timeout=300.0) as client:
            results = await asyncio.gather(*(run(client, i, s, e) for i, (s, e) in enumerate(chunks)))
        segments = [x for part in results for x in part if x["text"]]
        return {"text": format_segments(segments), "segments": segments}

    async def transcribe(self, audio: Path, cfg: UserSettings, progress: ProgressFn) -> dict:
        if cfg.asr_api_type in _REQUESTS:
            return await self._transcribe_vad(audio, cfg, progress)
        duration = await media.get_duration(audio)
        chunks = await media.split_audio(audio, audio.parent, duration)
        progress(0.0, f"调用在线接口转写（{len(chunks)} 段）…")

        done = 0

        async def run(i: int, chunk: Path):
            nonlocal done
            result = await self._transcribe_chunk(chunk, cfg, float(i * media.CHUNK_SECONDS))
            done += 1
            progress(done / len(chunks), f"已完成 {done}/{len(chunks)} 段")
            return result

        results = await asyncio.gather(*(run(i, c) for i, c in enumerate(chunks)))

        segments, texts = [], []
        for i, result in enumerate(results):
            texts.append(result["text"])
            for seg in result["segments"]:
                # 重叠区里的句子交给下一片（它有完整上下文），这里丢弃
                if i < len(results) - 1 and seg["start"] >= (i + 1) * media.CHUNK_SECONDS:
                    continue
                segments.append(seg)

        if segments:
            return {"text": format_segments(segments), "segments": segments}
        # 接口没给分段时间轴：只能拼接纯文本，SRT 会退化为单条字幕
        return {"text": split_sentences(" ".join(t.strip() for t in texts if t.strip())), "segments": []}

    async def test(self, cfg: UserSettings) -> None:
        if cfg.asr_api_type in _REQUESTS:
            import numpy as np
            wav = settings.TEMP_DIR / "asr_test.wav"
            write_wav(np.zeros(SAMPLE_RATE, np.float32), 0, 1, wav)
            try:
                async with httpx.AsyncClient(timeout=60.0) as client:
                    await self._send(_REQUESTS[cfg.asr_api_type], client, wav, cfg)
            finally:
                wav.unlink(missing_ok=True)
            return
        tmp = settings.TEMP_DIR / "asr_test.mp3"
        await media.make_silence(tmp)
        try:
            await self._transcribe_chunk(tmp, cfg, 0.0)
        finally:
            tmp.unlink(missing_ok=True)


local_whisper = LocalWhisper()
api_whisper = ApiWhisper()


async def transcribe(audio: Path, cfg: UserSettings, progress: ProgressFn) -> dict:
    if cfg.asr_provider == "local":
        return await local_whisper.transcribe(audio, cfg, progress)
    return await api_whisper.transcribe(audio, cfg, progress)
