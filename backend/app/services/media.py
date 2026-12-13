"""本地 FFmpeg 处理：抽音轨、取时长、切片。

FFmpeg 由 imageio-ffmpeg 随包提供，用户不需要自己安装。
"""
import asyncio
import logging
import re
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg

logger = logging.getLogger(__name__)

# 在线转写接口（如 OpenAI）单文件上限 25MB，按 10 分钟一片切开，前后重叠 2 秒避免切断句子
CHUNK_SECONDS = 600
OVERLAP_SECONDS = 2


# Windows 上打包成窗口程序后，每次调用 ffmpeg 都会弹出一个黑色控制台窗口，用这个标志隐藏
NO_WINDOW = {"creationflags": subprocess.CREATE_NO_WINDOW} if sys.platform == "win32" else {}


def ffmpeg_exe() -> str:
    return imageio_ffmpeg.get_ffmpeg_exe()


async def _run(args: list[str]) -> tuple[int, str]:
    proc = await asyncio.create_subprocess_exec(
        ffmpeg_exe(), "-hide_banner", *args,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
        **NO_WINDOW,
    )
    _, stderr = await proc.communicate()
    return proc.returncode, stderr.decode(errors="ignore")


async def extract_audio(src: Path, dst: Path) -> None:
    """剥离视频画面，转成 16kHz 单声道 mp3（体积小，转写模型的标准输入）。"""
    code, err = await _run(["-y", "-i", str(src), "-vn", "-ac", "1", "-ar", "16000",
                            "-c:a", "libmp3lame", "-q:a", "5", str(dst)])
    if code != 0:
        logger.error(f"FFmpeg 抽取音频失败: {err[-2000:]}")
        raise Exception("无法从该文件中提取音频，请确认它是有效的音频或视频文件。")


async def get_duration(path: Path) -> float:
    """从 ffmpeg 的输出里解析时长（随包的 ffmpeg 不带 ffprobe）。"""
    _, err = await _run(["-i", str(path)])
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", err)
    if not m:
        return 0.0
    h, mi, s = m.groups()
    return int(h) * 3600 + int(mi) * 60 + float(s)


async def split_audio(src: Path, out_dir: Path, duration: float) -> list[Path]:
    """切成 10 分钟一片（含 2 秒重叠）。不足一片时直接返回原文件。"""
    if duration <= CHUNK_SECONDS:
        return [src]
    chunks = []
    index = 0
    start = 0.0
    while start < duration:
        dst = out_dir / f"chunk_{index:03d}.mp3"
        code, err = await _run(["-y", "-ss", str(start), "-t", str(CHUNK_SECONDS + OVERLAP_SECONDS),
                                "-i", str(src), "-c", "copy", str(dst)])
        if code != 0:
            logger.error(f"FFmpeg 切片失败: {err[-2000:]}")
            raise Exception("音频切片失败。")
        chunks.append(dst)
        index += 1
        start += CHUNK_SECONDS
    return chunks


async def make_silence(dst: Path, seconds: float = 1.0) -> None:
    """生成一段静音 mp3，用于「测试连接」。"""
    code, err = await _run(["-y", "-f", "lavfi", "-i", "anullsrc=r=16000:cl=mono",
                            "-t", str(seconds), "-c:a", "libmp3lame", str(dst)])
    if code != 0:
        raise Exception(f"生成测试音频失败: {err[-500:]}")
