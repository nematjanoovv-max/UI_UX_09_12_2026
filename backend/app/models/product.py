from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.alert import Alert
    from app.models.price_history import PriceHistory

STATUS_INSUFFICIENT_DATA = "INSUFFICIENT_DATA"
STATUS_REAL_DISCOUNT = "REAL_DISCOUNT"
STATUS_FAKE_DISCOUNT = "FAKE_DISCOUNT"
STATUS_PRICE_INCREASED = "PRICE_INCREASED"
STATUS_NORMAL_PRICE = "NORMAL_PRICE"

DISCOUNT_STATUSES = (
    STATUS_INSUFFICIENT_DATA,
    STATUS_REAL_DISCOUNT,
    STATUS_FAKE_DISCOUNT,
    STATUS_PRICE_INCREASED,
    STATUS_NORMAL_PRICE,
)


class Product(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    url: Mapped[str] = mapped_column(String(1024), unique=True, nullable=False, index=True)
    store_name: Mapped[str] = mapped_column(String(100), nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False, default="UZS")
    current_price: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    price_uzs: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    original_price: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    target_price: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    discount_status: Mapped[str] = mapped_column(
        String(30), nullable=False, default=STATUS_INSUFFICIENT_DATA
    )
    is_all_time_low: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )

    price_history: Mapped[list[PriceHistory]] = relationship(
        back_populates="product",
        cascade="all, delete-orphan",
        order_by="PriceHistory.recorded_at",
    )
    alerts: Mapped[list[Alert]] = relationship(
        back_populates="product",
        cascade="all, delete-orphan",
    )
