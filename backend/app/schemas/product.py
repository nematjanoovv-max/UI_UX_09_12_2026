from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.insights import ProductInsightsRead


class ProductCreate(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    url: str = Field(min_length=10, max_length=1024)
    store_name: str | None = Field(default=None, max_length=100)
    currency: str | None = Field(default=None, max_length=10)
    target_price: float | None = Field(default=None, ge=0)

    @field_validator("url")
    @classmethod
    def _url_scheme(cls, value: str) -> str:
        value = value.strip()
        if not value.startswith(("http://", "https://")):
            raise ValueError("URL http:// yoki https:// bilan boshlanishi kerak")
        return value

    @field_validator("name")
    @classmethod
    def _strip_name(cls, value: str) -> str:
        return value.strip()


class ProductUpdate(BaseModel):
    target_price: float | None = Field(default=None, ge=0)
    is_active: bool | None = None


class PricePointRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    price: float
    price_uzs: float
    original_price: float | None = None
    is_anomaly: bool
    recorded_at: datetime
    zscore: float | None = None


class VerdictRead(BaseModel):
    status: str
    label: str
    message: str
    d_real: float | None = None
    p_curr: float
    p_med: float | None = None
    p_min: float | None = None
    p_orig: float | None = None
    is_all_time_low: bool = False
    presale_spike: bool = False
    sample_count: int = 0


class ProductRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    url: str
    store_name: str
    currency: str
    current_price: float
    price_uzs: float
    original_price: float | None = None
    target_price: float | None = None
    discount_status: str
    is_all_time_low: bool
    is_active: bool
    created_at: datetime
    updated_at: datetime
    real_discount_percent: float | None = None
    last_change_percent: float | None = None
    sparkline: list[float] = Field(default_factory=list)
    deal_score: int | None = None
    deal_grade: str | None = None
    deal_tone: str | None = None


class ProductDetailRead(ProductRead):
    history: list[PricePointRead] = Field(default_factory=list)
    verdict: VerdictRead
    insights: ProductInsightsRead | None = None


class RefreshResult(BaseModel):
    product_id: int
    name: str
    status: str
    old_price: float
    new_price: float
    change_percent: float
    alerts_created: int = 0


class SeedResult(BaseModel):
    created_products: int
    skipped_products: int
    created_history_points: int


class CronRefreshResult(BaseModel):
    scan_id: int | None = None
    total: int
    refreshed: int
    failed: int
    alerts_created: int
    duration_seconds: float
    errors: list[str] = Field(default_factory=list)
