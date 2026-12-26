from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[1] / ".env", extra="ignore"
    )

    frontend_origin: str = "http://localhost:5173"

    sarvam_api_key: str = ""
    sarvam_chat_model: str = "sarvam-105b-conversations"

    # sample: one invented customer. deepvue: real Aadhaar, PAN and selfie checks.
    identity_mode: Literal["sample", "deepvue"] = "sample"
    deepvue_client_id: str = ""
    deepvue_client_secret: str = ""
    deepvue_base_url: str = "https://api.sandbox.deepvue.ai"

    mysql_host: str = "127.0.0.1"
    mysql_port: int = 3306
    mysql_user: str = "root"
    mysql_password: str = ""
    mysql_database: str = "panchachuli"


settings = Settings()
