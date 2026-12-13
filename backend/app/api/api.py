from fastapi import APIRouter
from app.api.endpoints import tasks, app_settings

api_router = APIRouter()

api_router.include_router(tasks.router, prefix="/tasks", tags=["tasks"])
api_router.include_router(app_settings.router, prefix="/settings", tags=["settings"])
