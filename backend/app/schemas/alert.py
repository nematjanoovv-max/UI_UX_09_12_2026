from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AlertRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    product_name: str | None = None
    alert_type: str
    old_price: float
    new_price: float
    change_percent: float
    message: str
    is_read: bool
    created_at: datetime


class AlertCursor(BaseModel):
    items: list[AlertRead]
    unread_count: int
