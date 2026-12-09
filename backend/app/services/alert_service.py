from __future__ import annotations

from decimal import Decimal

import httpx
from loguru import logger
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.alert import (
    ALERT_FAKE_DISCOUNT,
    ALERT_PRICE_DROP,
    ALERT_TARGET_REACHED,
    Alert,
)
from app.models.product import Product

DROP_ALERT_THRESHOLD = -10.0


def format_uzs(value: float | Decimal) -> str:
    return f"{float(value):,.0f}".replace(",", " ") + " so'm"


async def send_telegram_message(message: str) -> dict:
    """Telegram'ga xabar yuboradi va natijani qaytaradi (diagnostika uchun)."""
    if not settings.telegram_bot_token or not settings.telegram_chat_id:
        return {"sent": False, "error": "TELEGRAM_BOT_TOKEN yoki TELEGRAM_CHAT_ID sozlanmagan"}
    url = f"https://api.telegram.org/bot{settings.telegram_bot_token}/sendMessage"
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            response = await client.post(
                url,
                json={
                    "chat_id": settings.telegram_chat_id,
                    "text": message[:4000],
                    "disable_web_page_preview": True,
                },
            )
    except Exception as exc:  # xato bo'lsa logga yoziladi, asosiy jarayon to'xtamaydi
        logger.warning("Telegram xabar yuborilmadi: {exc}", exc=exc)
        return {"sent": False, "error": str(exc)}

    if response.is_error:
        detail = response.text[:300]
        logger.warning(
            "Telegram xabar yuborilmadi: HTTP {status} — {detail}",
            status=response.status_code,
            detail=detail,
        )
        return {"sent": False, "error": f"HTTP {response.status_code}: {detail}"}
    return {"sent": True, "error": None}


async def _send_telegram(message: str) -> None:
    await send_telegram_message(message)


async def _create_alert(
    db: AsyncSession,
    product: Product,
    alert_type: str,
    old_price: float,
    new_price: float,
    change_percent: float,
    message: str,
) -> Alert:
    alert = Alert(
        product_id=product.id,
        alert_type=alert_type,
        old_price=Decimal(str(round(old_price, 2))),
        new_price=Decimal(str(round(new_price, 2))),
        change_percent=Decimal(str(round(change_percent, 2))),
        message=message,
    )
    db.add(alert)
    await db.flush()
    await _send_telegram(f"[PriceTracker] {message}")
    return alert


async def maybe_create_alerts(
    db: AsyncSession,
    product: Product,
    old_price: float,
    new_price: float,
    previous_status: str,
    verdict_status: str,
) -> int:
    """Narx >=10% tushsa yoki target_price ga yetsa alert yaratadi."""
    created = 0
    change_percent = ((new_price - old_price) / old_price * 100) if old_price > 0 else 0.0

    if old_price > 0 and change_percent <= DROP_ALERT_THRESHOLD:
        await _create_alert(
            db,
            product,
            ALERT_PRICE_DROP,
            old_price,
            new_price,
            change_percent,
            f"{product.name}: narx {abs(change_percent):.1f}% ga tushdi — "
            f"{format_uzs(old_price)} → {format_uzs(new_price)}",
        )
        created += 1

    target = float(product.target_price) if product.target_price is not None else None
    if target is not None and new_price <= target and old_price > target:
        await _create_alert(
            db,
            product,
            ALERT_TARGET_REACHED,
            old_price,
            new_price,
            change_percent,
            f"{product.name}: target narxga yetdi — {format_uzs(target)} "
            f"(hozir {format_uzs(new_price)})",
        )
        created += 1

    if verdict_status == ALERT_FAKE_DISCOUNT and previous_status != ALERT_FAKE_DISCOUNT:
        await _create_alert(
            db,
            product,
            ALERT_FAKE_DISCOUNT,
            old_price,
            new_price,
            change_percent,
            f"{product.name}: soxta chegirma aniqlandi — ko'rsatilgan chegirmaga ishonmang.",
        )
        created += 1

    return created
