import asyncio
import hmac
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse

import app.models  # noqa: F401  注册所有模型到 Base.metadata
from app.api.api import api_router
from app.core.config import settings
from app.db.session import Base, engine
from app.tasks.db_queue import task_queue

logger = logging.getLogger(__name__)

# 只接受本机访问。校验 Host 头可以挡住 DNS 重绑定攻击（恶意网页把自己的域名解析到 127.0.0.1）
_ALLOWED_HOSTS = {"127.0.0.1", "localhost", "::1"}


@asynccontextmanager
async def lifespan(_: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    queue_task = asyncio.create_task(task_queue.run())
    logger.info(f"Markio {settings.VERSION} started, data dir: {settings.DATA_DIR}")
    yield
    task_queue.stop()
    queue_task.cancel()


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    lifespan=lifespan,
)


@app.middleware("http")
async def local_only(request: Request, call_next):
    host = (request.headers.get("host") or "").rsplit(":", 1)[0].strip("[]")
    if host not in _ALLOWED_HOSTS:
        return JSONResponse(status_code=403, content={"detail": "Forbidden host"})
    # 桌面版启动时生成随机令牌，只有 Markio 自己的窗口知道；防止本机其它网页偷调接口消耗你的 API 额度
    if settings.API_TOKEN and request.url.path.startswith("/api/"):
        token = request.headers.get("x-markio-token", "")
        if not hmac.compare_digest(token, settings.API_TOKEN):
            return JSONResponse(status_code=401, content={"detail": "Invalid token"})
    return await call_next(request)


# 统一处理 422 验证错误，提取内部的 msg
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request, exc: RequestValidationError):
    errors = exc.errors()
    error_msg = errors[0].get('msg') if errors else "参数校验失败"
    # FastAPI 默认会把 ValueError 的提示加上 "Value error, " 前缀，我们把它去掉
    if error_msg.startswith("Value error, "):
        error_msg = error_msg.replace("Value error, ", "")
    return JSONResponse(status_code=422, content={"detail": error_msg})


app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/health")
async def health_check():
    return {"status": "ok", "project": settings.PROJECT_NAME, "version": settings.VERSION}


@app.get("/{full_path:path}", include_in_schema=False)
async def serve_frontend(full_path: str):
    """托管前端构建产物（单页应用，未知路径回落到 index.html）。"""
    web_dir = Path(settings.WEB_DIR).resolve()
    index = web_dir / "index.html"
    if full_path.startswith("api/") or not index.exists():
        return JSONResponse(status_code=404, content={"detail": "Not Found"})
    candidate = (web_dir / full_path).resolve()
    if full_path and candidate.is_file() and candidate.is_relative_to(web_dir):
        return FileResponse(candidate)
    return FileResponse(index)
