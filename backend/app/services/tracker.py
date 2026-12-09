"""Mahsulot narxini yangilash orkestratsiyasi (refresh / cron uchun)."""

from __future__ import annotations

from decimal import Decimal
from urllib.parse import urlparse

from loguru import logger
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.price_history import PriceHistory
from app.models.product import Product
from app.services import scraper
from app.services.alert_service import maybe_create_alerts
from app.services.analytics import (
    PriceSample,
    compute_verdict,
    mark_anomalies,
    utcnow,
)
from app.services.currency import convert_to_uzs


def _money(value: float) -> Decimal:
    return Decimal(str(round(float(value), 2)))


async def refresh_product(db: AsyncSession, product: Product) -> dict:
    """Yangi o'lchov qo'shadi, verdictni qayta hisoblaydi va alertlarni tekshiradi."""
    host = urlparse(product.url).hostname or ""
    scraped = await scraper.fetch_price(product.url, host)
    currency = (scraped.currency or product.currency or "UZS").upper()
    price_uzs = await convert_to_uzs(scraped.price, currency)
    original_uzs = (
        await convert_to_uzs(scraped.original_price, currency)
        if scraped.original_price
        else None
    )

    old_price = float(product.price_uzs)
    previous_status = product.discount_status
    original_price = (
        _money(original_uzs) if original_uzs is not None else product.original_price
    )

    db.add(
        PriceHistory(
            product_id=product.id,
            price=_money(scraped.price),
            price_uzs=_money(price_uzs),
            original_price=_money(original_uzs) if original_uzs is not None else None,
            recorded_at=utcnow(),
        )
    )
    await db.flush()

    rows = (
        (
            await db.execute(
                select(PriceHistory)
                .where(PriceHistory.product_id == product.id)
                .order_by(PriceHistory.recorded_at.asc())
            )
        )
        .scalars()
        .all()
    )
    samples = [PriceSample(float(row.price_uzs), row.recorded_at) for row in rows]
    verdict = compute_verdict(
        samples,
        original_price=float(original_price) if original_price is not None else None,
    )
    masks, _ = mark_anomalies([float(row.price_uzs) for row in rows])
    for row, is_anomaly in zip(rows, masks, strict=True):
        row.is_anomaly = is_anomaly

    product.currency = currency
    product.current_price = _money(scraped.price)
    product.price_uzs = _money(price_uzs)
    product.original_price = original_price
    product.discount_status = verdict["status"]
    product.is_all_time_low = verdict["is_all_time_low"]

    alerts_created = await maybe_create_alerts(
        db,
        product,
        old_price=old_price,
        new_price=price_uzs,
        previous_status=previous_status,
        verdict_status=verdict["status"],
    )
    change_percent = ((price_uzs - old_price) / old_price * 100) if old_price > 0 else 0.0
    logger.info(
        "Yangilandi: {name} — {old} → {new} UZS ({change:+.2f}%), status={status}",
        name=product.name,
        old=old_price,
        new=price_uzs,
        change=change_percent,
        status=verdict["status"],
    )
    return {
        "product_id": product.id,
        "name": product.name,
        "status": verdict["status"],
        "old_price": round(old_price, 2),
        "new_price": round(price_uzs, 2),
        "change_percent": round(change_percent, 2),
        "alerts_created": alerts_created,
    }
