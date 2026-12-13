import os
import tempfile

# 必须在导入 app 之前指定临时数据目录，避免测试写进真实的用户数据目录
os.environ["MARKIO_DATA_DIR"] = tempfile.mkdtemp(prefix="markio-test-")

import httpx
import pytest
import pytest_asyncio

from app.db.session import Base, engine
from app.main import app


@pytest_asyncio.fixture
async def client():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://127.0.0.1") as c:
        yield c
