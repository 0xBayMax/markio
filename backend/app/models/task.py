from sqlalchemy import Column, Integer, String, DateTime, Float, JSON
from sqlalchemy.sql import func
import enum
from app.db.session import Base

class TaskStatus(str, enum.Enum):
    PENDING = "pending"
    DOWNLOADING = "downloading"
    EXTRACTING_AUDIO = "extracting_audio"
    TRANSCRIBING = "transcribing"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"

class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)

    # 项目与任务源
    project_name = Column(String(255), nullable=True)
    source_type = Column(String(50)) # 'upload', 'link'
    source_url = Column(String(1024), nullable=True) # 外部链接
    upload_file = Column(String(512), nullable=True) # 上传到本地临时目录的文件名

    # 任务配置项 (JSON: 包含哪些处理节点开启)
    options = Column(JSON, default={})

    # 任务状态
    status = Column(String(50), default=TaskStatus.PENDING.value)
    progress = Column(Float, default=0.0)
    message = Column(String(512), nullable=True) # 当前步骤说明，展示在工作台的运行日志里
    error_message = Column(String(1024), nullable=True)

    duration_seconds = Column(Float, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
