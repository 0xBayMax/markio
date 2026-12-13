"""视频链接解析与音频下载，基于 yt-dlp，在用户本机直接下载（支持 YouTube、B 站等上千个站点）。"""
import asyncio
import logging
from pathlib import Path
from typing import Any, Dict, Optional

import yt_dlp

from app.services.media import ffmpeg_exe

logger = logging.getLogger(__name__)

_BASE_OPTS = {
    "quiet": True,
    "no_warnings": True,
    "noplaylist": True,
}


class VideoDownloaderClient:
    async def get_video_info(self, video_url: str) -> Optional[Dict[str, Any]]:
        """只取标题和时长，不下载。用于前端自动填写项目名称。"""
        def _extract():
            with yt_dlp.YoutubeDL(_BASE_OPTS) as ydl:
                return ydl.extract_info(video_url, download=False)

        info = await asyncio.to_thread(_extract)
        if not info:
            return None
        return {"title": info.get("title", "Unknown Title"), "duration": info.get("duration", 0)}

    async def download_audio(self, video_url: str, out_dir: Path) -> Path:
        """下载音轨到 out_dir，返回本地文件路径。"""
        opts = {
            **_BASE_OPTS,
            "format": "bestaudio/best",
            "outtmpl": str(out_dir / "source.%(ext)s"),
            "ffmpeg_location": ffmpeg_exe(),
        }

        def _download() -> Path:
            with yt_dlp.YoutubeDL(opts) as ydl:
                info = ydl.extract_info(video_url, download=True)
                if not info:
                    raise Exception("无法解析该链接。")
                return Path(ydl.prepare_filename(info))

        try:
            return await asyncio.to_thread(_download)
        except yt_dlp.utils.DownloadError as e:
            logger.error(f"yt-dlp 下载失败 {video_url}: {e}")
            raise Exception(f"视频链接下载失败：{e}")


video_downloader_client = VideoDownloaderClient()
