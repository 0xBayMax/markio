"""用户在「设置」页填写的模型服务配置，保存在数据目录下的 settings.json。

API Key 只存在用户自己的电脑上，不会发给 Markio（Markio 没有服务器）。
"""
import json
import logging
import os
import threading
from typing import Literal, Optional

from pydantic import BaseModel

from app.core.config import settings

logger = logging.getLogger(__name__)

_lock = threading.Lock()


class UserSettings(BaseModel):
    # 语音转写：local = 本机 faster-whisper；api = OpenAI 兼容的 /audio/transcriptions 接口
    asr_provider: Literal["local", "api"] = "local"
    local_model: str = "small"
    # HuggingFace 镜像地址（国内可填 https://hf-mirror.com），仅用于下载本地模型
    hf_endpoint: str = ""
    # 识别语言，留空自动检测（如 zh、en、ja）
    language: str = ""

    # 在线接口的协议：openai = /audio/transcriptions；glm / qwen / minimax = 各家自己的格式
    asr_api_type: Literal["openai", "glm", "qwen", "minimax"] = "openai"
    asr_base_url: str = "https://api.openai.com/v1"
    asr_api_key: str = ""
    asr_model: str = "whisper-1"

    # 翻译 / 整理文章用的大模型，OpenAI 兼容的 /chat/completions 接口（含 Ollama、LM Studio）
    llm_base_url: str = "https://api.deepseek.com/v1"
    llm_api_key: str = ""
    llm_model: str = "deepseek-chat"


class UserSettingsUpdate(BaseModel):
    """PUT /settings 的入参：字段为 None 表示不修改（前端不回传已保存的 Key）。"""
    asr_provider: Optional[Literal["local", "api"]] = None
    local_model: Optional[str] = None
    hf_endpoint: Optional[str] = None
    language: Optional[str] = None
    asr_api_type: Optional[Literal["openai", "glm", "qwen", "minimax"]] = None
    asr_base_url: Optional[str] = None
    asr_api_key: Optional[str] = None
    asr_model: Optional[str] = None
    llm_base_url: Optional[str] = None
    llm_api_key: Optional[str] = None
    llm_model: Optional[str] = None


def load() -> UserSettings:
    path = settings.SETTINGS_FILE
    if not path.exists():
        return UserSettings()
    try:
        return UserSettings(**json.loads(path.read_text(encoding="utf-8")))
    except Exception as e:
        logger.error(f"settings.json 解析失败，使用默认配置: {e}")
        return UserSettings()


def save(update: UserSettingsUpdate) -> UserSettings:
    with _lock:
        current = load().model_dump()
        for key, value in update.model_dump(exclude_none=True).items():
            current[key] = value.strip() if isinstance(value, str) else value
        new = UserSettings(**current)
        path = settings.SETTINGS_FILE
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(new.model_dump(), ensure_ascii=False, indent=2), encoding="utf-8")
        if os.name == "posix":
            os.chmod(tmp, 0o600)
        os.replace(tmp, path)
        return new


def mask_key(key: str) -> str:
    if not key:
        return ""
    return f"••••{key[-4:]}" if len(key) > 8 else "••••"


def llm_ready(s: UserSettings) -> bool:
    # 本地服务（Ollama / LM Studio）不需要 Key，所以只检查地址和模型名
    return bool(s.llm_base_url and s.llm_model)


def asr_ready(s: UserSettings) -> bool:
    if s.asr_provider == "local":
        return bool(s.local_model)
    return bool(s.asr_base_url and s.asr_model)
