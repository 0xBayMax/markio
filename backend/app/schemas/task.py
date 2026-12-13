from pydantic import BaseModel
from typing import Optional, Dict, Any
from datetime import datetime

class TaskOptions(BaseModel):
    generate_srt: bool = True
    generate_transcript: bool = True
    translation: bool = False
    article_generation: bool = True

class TaskCreate(BaseModel):
    source_type: str # 'upload', 'link'
    # link：视频链接；upload：POST /tasks/upload 返回的 file_id
    source_url: Optional[str] = None
    project_name: Optional[str] = None
    options: TaskOptions

class TaskResponse(BaseModel):
    id: int
    project_name: Optional[str]
    source_type: str
    source_url: Optional[str]
    options: Dict[str, Any]
    status: str
    progress: float
    message: Optional[str]
    error_message: Optional[str]
    duration_seconds: Optional[float]
    created_at: datetime
    updated_at: Optional[datetime]

    class Config:
        from_attributes = True
