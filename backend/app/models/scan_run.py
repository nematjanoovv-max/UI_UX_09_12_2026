from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, Float, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base

SCAN_RUNNING = "RUNNING"
SCAN_SUCCESS = "SUCCESS"
SCAN_PARTIAL = "PARTIAL"
SCAN_FAILED = "FAILED"


class ScanRun(Base):
    __tablename__ = "scan_runs"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    started_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    duration_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)
    total_products: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    refreshed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    failed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    alerts_created: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    triggered_by: Mapped[str] = mapped_column(String(30), nullable=False, default="cron")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default=SCAN_RUNNING)
