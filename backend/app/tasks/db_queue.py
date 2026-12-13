"""后台任务队列：轮询 SQLite 中的待处理任务，在本机依次执行
下载/抽音轨 → 转写 → 翻译 → 整理文章，产物写入数据目录 outputs/MARKIO-xxxxxx/。"""
import asyncio
import logging
import shutil
import time
from pathlib import Path

from sqlalchemy import select, update

from app.core import user_settings
from app.core.config import settings
from app.db.session import AsyncSessionLocal
from app.models.task import Task, TaskStatus
from app.services import media, whisper_client
from app.services.llm_client import llm_client
from app.services.video_downloader import video_downloader_client

logger = logging.getLogger(__name__)

RUNNING_STATUSES = [
    TaskStatus.DOWNLOADING.value,
    TaskStatus.EXTRACTING_AUDIO.value,
    TaskStatus.TRANSCRIBING.value,
    TaskStatus.PROCESSING.value,
]

# 产物文件名（下载接口与「打开文件夹」都用这一份映射）
OUTPUT_FILES = {
    "srt": "字幕.srt",
    "transcript": "原文逐字稿.md",
    "transcript_translated": "翻译逐字稿.md",
    "article": "结构化文章.md",
}


def task_output_dir(task_id: int) -> Path:
    return settings.OUTPUT_DIR / f"MARKIO-{task_id:06d}"


def task_temp_dir(task_id: int) -> Path:
    return settings.TEMP_DIR / f"task_{task_id}"


def format_timestamp(seconds: float) -> str:
    """将秒数转换为 SRT 时间轴格式 00:00:00,000"""
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = int(seconds % 60)
    ms = int((seconds % 1) * 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def build_srt(transcript_data: dict) -> str:
    segments = transcript_data.get("segments") or []
    if not segments:
        # 接口没有返回时间轴时兜底为单条字幕
        return f"1\n00:00:00,000 --> 00:00:10,000\n{transcript_data.get('text', '')}\n"
    return "".join(
        f"{i+1}\n{format_timestamp(seg.get('start', 0))} --> {format_timestamp(seg.get('end', 0))}\n{seg.get('text', '').strip()}\n\n"
        for i, seg in enumerate(segments)
    )


class DBTaskQueue:
    def __init__(self, max_concurrent_tasks: int = 1):
        # 桌面版默认一次只跑一个任务：本地模型会吃满 CPU，排队比并发更快也更稳
        self.max_concurrent_tasks = max_concurrent_tasks
        self.current_tasks = 0
        self._running = False

    async def recover_interrupted(self):
        """上次退出时还在跑的任务无法续跑，标记为失败，避免一直显示「处理中」。"""
        async with AsyncSessionLocal() as session:
            await session.execute(
                update(Task)
                .where(Task.status.in_(RUNNING_STATUSES))
                .values(status=TaskStatus.FAILED.value, error_message="应用退出导致任务中断，请重新提交。")
            )
            await session.commit()

    async def fetch_and_lock_task(self) -> Task | None:
        async with AsyncSessionLocal() as session:
            result = await session.execute(
                select(Task).where(Task.status == TaskStatus.PENDING.value).order_by(Task.created_at.asc(), Task.id.asc()).limit(1)
            )
            task = result.scalars().first()
            if not task:
                return None
            res = await session.execute(
                update(Task)
                .where(Task.id == task.id, Task.status == TaskStatus.PENDING.value)
                .values(status=TaskStatus.DOWNLOADING.value, message="准备中…")
            )
            await session.commit()
            if res.rowcount > 0:
                await session.refresh(task)
                return task
            return None

    async def _update(self, task_id: int, **values):
        async with AsyncSessionLocal() as session:
            await session.execute(update(Task).where(Task.id == task_id).values(**values))
            await session.commit()

    async def process_task(self, task: Task):
        logger.info(f"Starting to process task {task.id}")
        self.current_tasks += 1
        work_dir = task_temp_dir(task.id)
        out_dir = task_output_dir(task.id)
        work_dir.mkdir(parents=True, exist_ok=True)
        options = task.options or {}
        cfg = user_settings.load()

        try:
            if not user_settings.asr_ready(cfg):
                raise Exception("语音转写还没配置，请先到「设置」里选择本地模型或填写转写 API。")
            if (options.get("translation") or options.get("article_generation")) and not user_settings.llm_ready(cfg):
                raise Exception("翻译 / 整理文章需要大模型，请先到「设置」里填写大模型接口。")

            # 1. 获取源文件
            if task.source_type == "link":
                await self._update(task.id, status=TaskStatus.DOWNLOADING.value, progress=0.02, message="正在通过 yt-dlp 下载视频音轨…")
                source = await video_downloader_client.download_audio(task.source_url, work_dir)
            elif task.source_type == "upload":
                source = settings.UPLOAD_DIR / (task.upload_file or "")
                if not task.upload_file or not source.exists():
                    raise Exception("找不到上传的文件，请重新提交。")
            else:
                raise ValueError(f"Unknown source_type: {task.source_type}")

            # 2. 抽取音轨
            await self._update(task.id, status=TaskStatus.EXTRACTING_AUDIO.value, progress=0.05, message="正在用 FFmpeg 提取音频…")
            audio = work_dir / "audio.mp3"
            await media.extract_audio(source, audio)
            duration = await media.get_duration(audio)
            await self._update(task.id, duration_seconds=duration, progress=0.1,
                               message=f"音频提取完成，时长 {int(duration // 60)} 分 {int(duration % 60)} 秒")
            if task.source_type == "upload":
                source.unlink(missing_ok=True)  # 上传副本用完即删，原文件仍在用户自己的目录里

            # 3. 语音转写（0.1 ~ 0.5）
            engine = f"本地模型 {cfg.local_model}" if cfg.asr_provider == "local" else f"在线接口 {cfg.asr_model}"
            await self._update(task.id, status=TaskStatus.TRANSCRIBING.value, progress=0.12, message=f"开始转写（{engine}）…")
            transcript_data = await whisper_client.transcribe(audio, cfg, self._progress_reporter(task.id, 0.12, 0.5))
            original_text = transcript_data.get("text", "")
            if not original_text:
                raise Exception("没有识别出任何文字，请确认音频里有人声。")

            out_dir.mkdir(parents=True, exist_ok=True)
            if options.get("generate_srt"):
                (out_dir / OUTPUT_FILES["srt"]).write_text(build_srt(transcript_data), encoding="utf-8")
            if options.get("generate_transcript"):
                (out_dir / OUTPUT_FILES["transcript"]).write_text(f"# 原文逐字稿\n\n{original_text}", encoding="utf-8")

            # 4. 翻译（0.5 ~ 0.65）
            text_for_article = original_text
            if options.get("translation"):
                await self._update(task.id, status=TaskStatus.PROCESSING.value, progress=0.5, message=f"正在翻译成中文（{cfg.llm_model}）…")
                text_for_article = await llm_client.translate_text(original_text, cfg)
                (out_dir / OUTPUT_FILES["transcript_translated"]).write_text(f"# 翻译逐字稿\n\n{text_for_article}", encoding="utf-8")

            # 5. 整理文章（0.65 ~ 0.95）
            if options.get("article_generation"):
                await self._update(task.id, status=TaskStatus.PROCESSING.value, progress=0.65, message=f"正在整理结构化文章（{cfg.llm_model}）…")
                article = await llm_client.generate_article(text_for_article, cfg)
                (out_dir / OUTPUT_FILES["article"]).write_text(article, encoding="utf-8")

            await self._update(task.id, status=TaskStatus.COMPLETED.value, progress=1.0, message="全部完成，文件已保存到本地。")
            logger.info(f"Task {task.id} completed successfully")

        except Exception as e:
            logger.exception(f"Task {task.id} failed")
            await self._update(task.id, status=TaskStatus.FAILED.value, error_message=str(e)[:1000], message="任务失败")
        finally:
            self.current_tasks -= 1
            shutil.rmtree(work_dir, ignore_errors=True)
            if task.source_type == "upload" and task.upload_file:
                (settings.UPLOAD_DIR / task.upload_file).unlink(missing_ok=True)

    def _progress_reporter(self, task_id: int, start: float, end: float):
        """把转写器的 0~1 进度映射到任务总进度区间，节流写库（本地模型在工作线程里回调）。"""
        loop = asyncio.get_running_loop()
        state = {"t": 0.0, "msg": None}

        def report(fraction: float, message: str):
            now = time.monotonic()
            if message == state["msg"] and now - state["t"] < 1.0 and fraction < 1.0:
                return
            state["t"], state["msg"] = now, message
            progress = start + (end - start) * max(0.0, min(fraction, 1.0))
            asyncio.run_coroutine_threadsafe(self._update(task_id, progress=progress, message=message), loop)

        return report

    async def run(self):
        """后台轮询主循环"""
        self._running = True
        await self.recover_interrupted()
        logger.info("DB Task Queue started.")
        while self._running:
            try:
                if self.current_tasks < self.max_concurrent_tasks:
                    task = await self.fetch_and_lock_task()
                    if task:
                        asyncio.create_task(self.process_task(task))
                        continue
                await asyncio.sleep(1)
            except Exception:
                # 不能让队列协程静默死掉，否则任务会一直卡在等待中
                logger.exception("Task queue loop error")
                await asyncio.sleep(2)

    def stop(self):
        self._running = False
        logger.info("DB Task Queue stopping...")


task_queue = DBTaskQueue()
