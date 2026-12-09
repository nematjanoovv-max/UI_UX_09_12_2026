from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Central application configuration (Pydantic v2 settings)."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "PriceTracker API"
    app_version: str = "1.0.0"
    environment: str = "development"
    api_v1_prefix: str = "/api/v1"

    database_url: str = "sqlite+aiosqlite:///./price_tracker.db"

    allowed_domains: list[str] = [
        "uzum.uz",
        "olx.uz",
        "texnomart.uz",
        "demo.pricetracker.uz",
    ]
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    cron_secret: str = "change-me-in-production"

    request_timeout: float = 12.0
    scrape_delay_min: float = 2.0
    scrape_delay_max: float = 5.0
    user_agent: str = "PriceTrackerEduBot/1.0"

    cbu_api_url: str = "https://cbu.uz/oz/arkhiv-kursov-valyut/json/"
    cbu_cache_ttl_seconds: int = 86_400
    fallback_usd_uzs: float = 12_850.0
    fallback_eur_uzs: float = 13_900.0

    telegram_bot_token: str | None = None
    telegram_chat_id: str | None = None

    seed_csv_path: str = "../data/processed/seed_prices.csv"
    seed_demo_data: bool = False

    @field_validator("allowed_domains", "cors_origins", mode="before")
    @classmethod
    def _split_csv(cls, value: object) -> object:
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        return value

    @property
    def is_production(self) -> bool:
        return self.environment.lower() in {"production", "prod"}


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
