import os
import shutil
import subprocess
import sys
import uuid
from pathlib import Path
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import user_settings
from app.core.config import settings
from app.db.session import get_db
from app.models.task import Task, TaskStatus
from app.schemas.task import TaskCreate, TaskResponse
from app.services.video_downloader import video_downloader_client
from app.tasks.db_queue import OUTPUT_FILES, task_output_dir

router = APIRouter()


def open_in_file_manager(path: Path) -> None:
    """在访达 / 资源管理器中打开目录。"""
    if sys.platform == "darwin":
        subprocess.Popen(["open", str(path)])
    elif os.name == "nt":
        os.startfile(str(path))  # type: ignore[attr-defined]
    else:
        subprocess.Popen(["xdg-open", str(path)])


@router.post("/upload")
def upload_file(file: UploadFile = File(...)):
    """把用户选择的文件复制到本地临时目录，返回 file_id 供创建任务使用。处理完会自动删除这份副本。
    （同步函数：FastAPI 会放到线程池执行，大文件拷贝不阻塞事件循环）"""
    ext = Path(file.filename or "").suffix.lower()[:10]
    file_id = f"{uuid.uuid4().hex}{ext}"
    dst = settings.UPLOAD_DIR / file_id
    with open(dst, "wb") as f:
        shutil.copyfileobj(file.file, f, length=1024 * 1024)
    return {"file_id": file_id}


@router.get("/estimate-duration")
async def estimate_duration(url: str):
    """解析视频链接的标题和时长（用于自动填写项目名称）"""
    try:
        info = await video_downloader_client.get_video_info(url)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
    if not info:
        raise HTTPException(status_code=400, detail="Could not extract video info.")
    return {"duration": info.get("duration", 0), "title": info.get("title", "Unknown Title")}


@router.post("/", response_model=TaskResponse)
async def create_task(req: TaskCreate, db: AsyncSession = Depends(get_db)):
    if not req.source_url:
        raise HTTPException(status_code=400, detail="缺少视频链接或上传文件")

    upload_file_name = None
    if req.source_type == "upload":
        # file_id 只能是上传接口生成的文件名，防止路径穿越
        if Path(req.source_url).name != req.source_url or not (settings.UPLOAD_DIR / req.source_url).exists():
            raise HTTPException(status_code=400, detail="上传的文件不存在，请重新选择文件")
        upload_file_name = req.source_url
    elif req.source_type != "link":
        raise HTTPException(status_code=400, detail="不支持的来源类型")

    cfg = user_settings.load()
    if not user_settings.asr_ready(cfg):
        raise HTTPException(status_code=400, detail="请先到「设置」里配置语音转写（本地模型或在线 API）")
    if (req.options.translation or req.options.article_generation) and not user_settings.llm_ready(cfg):
        raise HTTPException(status_code=400, detail="翻译 / 整理文章需要大模型，请先到「设置」里填写大模型接口")

    new_task = Task(
        source_type=req.source_type,
        source_url=req.source_url if req.source_type == "link" else None,
        upload_file=upload_file_name,
        project_name=req.project_name,
        status=TaskStatus.PENDING.value,
        message="排队中…",
        options=req.options.model_dump(),
    )
    db.add(new_task)
    await db.commit()
    await db.refresh(new_task)
    return new_task


@router.get("/", response_model=list[TaskResponse])
async def list_tasks(
    skip: int = Query(0, ge=0),
    limit: int = Query(1000, ge=1),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Task).order_by(desc(Task.created_at), desc(Task.id)).offset(skip).limit(limit))
    return result.scalars().all()


async def _get_task(db: AsyncSession, task_id: int) -> Task:
    task = await db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@router.get("/{task_id}", response_model=TaskResponse)
async def get_task(task_id: int, db: AsyncSession = Depends(get_db)):
    return await _get_task(db, task_id)


@router.get("/{task_id}/download/{file_type}")
async def download_file(task_id: int, file_type: str, db: AsyncSession = Depends(get_db)):
    task = await _get_task(db, task_id)
    if task.status != TaskStatus.COMPLETED.value or file_type not in OUTPUT_FILES:
        raise HTTPException(status_code=404, detail="Task or file not found")

    path = task_output_dir(task_id) / OUTPUT_FILES[file_type]
    if not path.exists():
        raise HTTPException(status_code=404, detail="文件不存在，可能已被手动删除")

    # 下载文件名形如「项目名称_原文逐字稿.md」，非安全字符替换为下划线
    safe_project_name = "".join(c if c.isalnum() or c in (" ", "-", "_") else "_" for c in (task.project_name or "未命名项目"))
    download_name = f"{safe_project_name}_{OUTPUT_FILES[file_type]}"
    headers = {"Content-Disposition": f"attachment; filename*=UTF-8''{quote(download_name)}"}
    return FileResponse(path=path, headers=headers)


@router.post("/{task_id}/reveal")
async def reveal_output(task_id: int, db: AsyncSession = Depends(get_db)):
    """在访达 / 资源管理器中打开该任务的产物目录。"""
    await _get_task(db, task_id)
    out_dir = task_output_dir(task_id)
    if not out_dir.exists():
        raise HTTPException(status_code=404, detail="该任务还没有产物文件")
    open_in_file_manager(out_dir)
    return {"path": str(out_dir)}


class BatchDeleteRequest(BaseModel):
    task_ids: list[int]


async def _delete(db: AsyncSession, task: Task) -> None:
    if task.status in (TaskStatus.PENDING.value, TaskStatus.COMPLETED.value, TaskStatus.FAILED.value):
        shutil.rmtree(task_output_dir(task.id), ignore_errors=True)
        if task.upload_file:
            (settings.UPLOAD_DIR / task.upload_file).unlink(missing_ok=True)
        await db.delete(task)
    else:
        raise HTTPException(status_code=400, detail="任务正在处理中，完成后才能删除")


@router.post("/batch-delete")
async def batch_delete_tasks(req: BatchDeleteRequest, db: AsyncSession = Depends(get_db)):
    if not req.task_ids:
        return {"status": "success", "deleted_count": 0}
    result = await db.execute(select(Task).where(Task.id.in_(req.task_ids)))
    tasks = result.scalars().all()
    for task in tasks:
        await _delete(db, task)
    await db.commit()
    return {"status": "success", "deleted_count": len(tasks)}


@router.delete("/{task_id}")
async def delete_task(task_id: int, db: AsyncSession = Depends(get_db)):
    """删除任务记录及其本地产物文件。"""
    task = await _get_task(db, task_id)
    await _delete(db, task)
    await db.commit()
    return {"status": "success", "message": "Task deleted successfully"}
