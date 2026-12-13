"""「设置」页接口：读写模型服务配置、测试连接、查看本地模型下载状态。"""
from typing import Literal

from fastapi import APIRouter, HTTPException

from app.core import user_settings
from app.core.config import settings
from app.core.user_settings import UserSettingsUpdate
from app.api.endpoints.tasks import open_in_file_manager
from app.services.llm_client import llm_client
from app.services.whisper_client import LOCAL_MODELS, api_whisper, local_whisper

router = APIRouter()


def _public(s: user_settings.UserSettings) -> dict:
    """返回给前端的配置：Key 只给掩码，前端不回传就不会覆盖已保存的 Key。"""
    data = s.model_dump()
    data["asr_api_key"] = user_settings.mask_key(s.asr_api_key)
    data["llm_api_key"] = user_settings.mask_key(s.llm_api_key)
    data["asr_ready"] = user_settings.asr_ready(s)
    data["llm_ready"] = user_settings.llm_ready(s)
    return data


@router.get("")
async def get_settings():
    return _public(user_settings.load())


@router.put("")
async def update_settings(update: UserSettingsUpdate):
    return _public(user_settings.save(update))


@router.get("/local-models")
async def list_local_models():
    return [
        {"name": name, "size": size, "downloaded": local_whisper.is_downloaded(name)}
        for name, (_, size) in LOCAL_MODELS.items()
    ]


@router.post("/test/{target}")
async def test_connection(target: Literal["llm", "asr"]):
    """用已保存的配置发一次最小请求，验证地址、Key、模型名是否可用。"""
    cfg = user_settings.load()
    try:
        if target == "llm":
            reply = await llm_client.chat("请只回复两个字：成功", cfg)
            return {"ok": True, "detail": f"模型已响应：{reply[:50]}"}
        if cfg.asr_provider == "local":
            raise HTTPException(status_code=400, detail="本地模型无需测试连接，首次转写时会自动下载")
        await api_whisper.test(cfg)
        return {"ok": True, "detail": "转写接口可用"}
    except HTTPException:
        raise
    except Exception as e:
        return {"ok": False, "detail": str(e)[:500]}


@router.get("/system")
async def system_info():
    return {"version": settings.VERSION, "data_dir": str(settings.DATA_DIR)}


@router.post("/open-data-dir")
async def open_data_dir():
    open_in_file_manager(settings.DATA_DIR)
    return {"path": str(settings.DATA_DIR)}
