import os
import sys
from pathlib import Path

from platformdirs import user_data_dir
from pydantic_settings import BaseSettings, SettingsConfigDict


def _default_web_dir() -> str:
    """前端构建产物所在目录：打包后在 PyInstaller 解压目录下，开发时取 frontend/dist。"""
    bundle_dir = getattr(sys, "_MEIPASS", None)
    if bundle_dir:
        return str(Path(bundle_dir) / "web")
    return str(Path(__file__).resolve().parents[3] / "frontend" / "dist")


class Settings(BaseSettings):
    """运行配置。所有项都可以用 MARKIO_ 前缀的环境变量覆盖，例如 MARKIO_DATA_DIR。"""

    model_config = SettingsConfigDict(env_prefix="MARKIO_", extra="ignore")

    PROJECT_NAME: str = "Markio"
    VERSION: str = "0.1.0"
    API_V1_STR: str = "/api/v1"

    # 用户数据目录：macOS ~/Library/Application Support/Markio，Windows %LOCALAPPDATA%\Markio
    DATA_DIR: Path = Path(user_data_dir("Markio", appauthor=False))

    # 桌面启动器每次启动生成的随机令牌；为空时（本地开发）不校验
    API_TOKEN: str = ""

    WEB_DIR: Path = Path(_default_web_dir())

    @property
    def DATABASE_URL(self) -> str:
        return f"sqlite+aiosqlite:///{self.DATA_DIR / 'markio.db'}"

    @property
    def OUTPUT_DIR(self) -> Path:
        return self.DATA_DIR / "outputs"

    @property
    def TEMP_DIR(self) -> Path:
        return self.DATA_DIR / "tmp"

    @property
    def UPLOAD_DIR(self) -> Path:
        return self.TEMP_DIR / "uploads"

    @property
    def MODELS_DIR(self) -> Path:
        return self.DATA_DIR / "models"

    @property
    def SETTINGS_FILE(self) -> Path:
        return self.DATA_DIR / "settings.json"

    @property
    def LOG_DIR(self) -> Path:
        return self.DATA_DIR / "logs"


settings = Settings()

for _d in (settings.DATA_DIR, settings.OUTPUT_DIR, settings.UPLOAD_DIR, settings.MODELS_DIR, settings.LOG_DIR):
    os.makedirs(_d, exist_ok=True)
