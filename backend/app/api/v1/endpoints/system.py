from __future__ import annotations

from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.alert import (
    ALERT_FAKE_DISCOUNT,
    ALERT_PRICE_DROP,
    ALERT_TARGET_REACHED,
    Alert,
)
from app.models.price_history import PriceHistory
from app.models.product import Product
from app.models.scan_run import (
    SCAN_FAILED,
    SCAN_PARTIAL,
    SCAN_RUNNING,
    ScanRun,
)
from app.schemas.system import (
    ActivityFeedRead,
    ActivityItemRead,
    ScanRunRead,
    SystemStatusRead,
)
from app.services.analytics import utcnow

router = APIRouter(prefix="/system", tags=["system"])

SCAN_INTERVAL_HOURS = 6

ALERT_TITLES = {
    ALERT_PRICE_DROP: "Narx tushdi",
    ALERT_TARGET_REACHED: "Target bajarildi",
    ALERT_FAKE_DISCOUNT: "Soxta chegirma aniqlandi",
}

ALERT_TONES = {
    ALERT_PRICE_DROP: "positive",
    ALERT_TARGET_REACHED: "positive",
    ALERT_FAKE_DISCOUNT: "danger",
}


def _money(value: float) -> str:
    return f"{round(value):,}".replace(",", " ") + " so'm"


def _next_scan_at(now: datetime) -> datetime:
    anchor = now.replace(minute=0, second=0, microsecond=0)
    hours = SCAN_INTERVAL_HOURS - (anchor.hour % SCAN_INTERVAL_HOURS)
    return anchor + timedelta(hours=hours)


def _scan_activity(run: ScanRun) -> ActivityItemRead:
    if run.status == SCAN_RUNNING:
        description = f"{run.total_products} ta mahsulot tekshirilmoqda."
        tone = "neutral"
    elif run.status == SCAN_FAILED:
        description = f"{run.failed} ta mahsulotda xatolik yuz berdi."
        tone = "danger"
    elif run.status == SCAN_PARTIAL:
        description = (
            f"{run.refreshed} ta yangilandi, {run.failed} ta xatolik, "
            f"{run.alerts_created} ta alert."
        )
        tone = "warning"
    else:
        description = f"{run.refreshed} ta mahsulot yangilandi"
        if run.alerts_created:
            description += f", {run.alerts_created} ta yangi alert."
        else:
            description += "."
        tone = "positive"

    return ActivityItemRead(
        id=f"scan-{run.id}",
        kind="scan",
        title="Narx skaneri yakunlandi" if run.status != SCAN_RUNNING else "Skaner ishlamoqda",
        description=description,
        occurred_at=run.finished_at or run.started_at,
        tone=tone,
    )


@router.get("/status", response_model=SystemStatusRead)
async def get_system_status(db: AsyncSession = Depends(get_db)) -> SystemStatusRead:
    now = utcnow()
    products_total = await db.scalar(select(func.count()).select_from(Product))
    products_active = await db.scalar(
        select(func.count()).select_from(Product).where(Product.is_active.is_(True))
    )
    history_points = await db.scalar(select(func.count()).select_from(PriceHistory))
    alerts_total = await db.scalar(select(func.count()).select_from(Alert))
    alerts_unread = await db.scalar(
        select(func.count()).select_from(Alert).where(Alert.is_read.is_(False))
    )
    anomalies_24h = await db.scalar(
        select(func.count())
        .select_from(PriceHistory)
        .where(
            PriceHistory.is_anomaly.is_(True),
            PriceHistory.recorded_at >= now - timedelta(hours=24),
        )
    )
    last_scan = await db.scalar(
        select(ScanRun).order_by(ScanRun.id.desc()).limit(1)
    )
    last_scan_read = ScanRunRead.model_validate(last_scan) if last_scan else None

    health = "operational"
    if last_scan_read is not None and last_scan_read.status == SCAN_FAILED:
        health = "degraded"

    return SystemStatusRead(
        status=health,
        products_total=int(products_total or 0),
        products_active=int(products_active or 0),
        history_points=int(history_points or 0),
        alerts_total=int(alerts_total or 0),
        alerts_unread=int(alerts_unread or 0),
        anomalies_24h=int(anomalies_24h or 0),
        last_scan=last_scan_read,
        next_scan_at=_next_scan_at(now),
        generated_at=now,
    )


@router.get("/activity", response_model=ActivityFeedRead)
async def get_activity(
    limit: int = Query(default=20, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
) -> ActivityFeedRead:
    items: list[ActivityItemRead] = []

    scans = (
        (await db.execute(select(ScanRun).order_by(ScanRun.id.desc()).limit(limit)))
        .scalars()
        .all()
    )
    items.extend(_scan_activity(run) for run in scans)

    alert_rows = (
        await db.execute(
            select(Alert, Product.name)
            .join(Product, Alert.product_id == Product.id)
            .order_by(Alert.created_at.desc(), Alert.id.desc())
            .limit(limit)
        )
    ).all()
    items.extend(
        ActivityItemRead(
            id=f"alert-{alert.id}",
            kind="alert",
            title=ALERT_TITLES.get(alert.alert_type, "Yangi bildirishnoma"),
            description=alert.message,
            occurred_at=alert.created_at,
            tone=ALERT_TONES.get(alert.alert_type, "neutral"),
            product_id=alert.product_id,
            product_name=product_name,
        )
        for alert, product_name in alert_rows
    )

    anomaly_rows = (
        await db.execute(
            select(PriceHistory, Product.name)
            .join(Product, PriceHistory.product_id == Product.id)
            .where(PriceHistory.is_anomaly.is_(True))
            .order_by(PriceHistory.recorded_at.desc())
            .limit(60)
        )
    ).all()
    anomaly_groups: dict[int, dict] = {}
    for history, product_name in anomaly_rows:
        group = anomaly_groups.get(history.product_id)
        if group is None:
            anomaly_groups[history.product_id] = {
                "history": history,
                "product_name": product_name,
                "count": 1,
            }
        else:
            group["count"] += 1
    items.extend(
        ActivityItemRead(
            id=f"anomaly-{group['history'].id}",
            kind="anomaly",
            title="Narx anomaliyasi",
            description=(
                f"{group['product_name']} — {group['count']} ta anomaliya, "
                f"so'nggi {_money(float(group['history'].price_uzs))}."
            ),
            occurred_at=group["history"].recorded_at,
            tone="warning",
            product_id=group["history"].product_id,
            product_name=group["product_name"],
        )
        for group in list(anomaly_groups.values())[:4]
    )

    created = (
        (
            await db.execute(
                select(Product).order_by(Product.created_at.desc(), Product.id.desc()).limit(limit)
            )
        )
        .scalars()
        .all()
    )
    items.extend(
        ActivityItemRead(
            id=f"product-{product.id}",
            kind="product",
            title="Yangi mahsulot qo'shildi",
            description=f"{product.name} — {_money(float(product.price_uzs))}.",
            occurred_at=product.created_at,
            tone="neutral",
            product_id=product.id,
            product_name=product.name,
        )
        for product in created
    )

    items.sort(key=lambda item: item.occurred_at, reverse=True)
    return ActivityFeedRead(items=items[:limit])
