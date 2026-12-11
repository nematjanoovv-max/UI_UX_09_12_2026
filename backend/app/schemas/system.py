from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ScanRunRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    started_at: datetime
    finished_at: datetime | None = None
    duration_seconds: float | None = None
    total_products: int
    refreshed: int
    failed: int
    alerts_created: int
    triggered_by: str
    status: str


class SystemStatusRead(BaseModel):
    status: str
    products_total: int
    products_active: int
    history_points: int
    alerts_total: int
    alerts_unread: int
    anomalies_24h: int
    last_scan: ScanRunRead | None = None
    next_scan_at: datetime
    generated_at: datetime


class ActivityItemRead(BaseModel):
    id: str
    kind: str
    title: str
    description: str
    occurred_at: datetime
    tone: str
    product_id: int | None = None
    product_name: str | None = None


class ActivityFeedRead(BaseModel):
    items: list[ActivityItemRead]
