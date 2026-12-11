from __future__ import annotations

import asyncio
import random
import time

from fastapi import APIRouter, Depends
from loguru import logger
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.security import require_cron_secret
from app.models.product import Product
from app.models.scan_run import SCAN_FAILED, SCAN_PARTIAL, SCAN_RUNNING, SCAN_SUCCESS, ScanRun
from app.schemas.product import CronRefreshResult
from app.services.alert_service import send_telegram_message
from app.services.analytics import utcnow
from app.services.tracker import refresh_product

router = APIRouter(prefix="/cron", tags=["cron"])


@router.post("/telegram-test", dependencies=[Depends(require_cron_secret)])
async def telegram_test() -> dict:
    result = await send_telegram_message(
        "Price Tracker: Telegram test xabari — alert tizimi tayyor."
    )
    return {"ok": result["sent"], **result}


@router.post(
    "/refresh-all",
    response_model=CronRefreshResult,
    dependencies=[Depends(require_cron_secret)],
)
async def refresh_all(db: AsyncSession = Depends(get_db)) -> CronRefreshResult:
    started = time.perf_counter()
    product_ids = (
        (await db.execute(select(Product.id).where(Product.is_active.is_(True))))
        .scalars()
        .all()
    )

    run = ScanRun(status=SCAN_RUNNING, triggered_by="cron", total_products=len(product_ids))
    db.add(run)
    await db.commit()
    await db.refresh(run)

    refreshed = 0
    failed = 0
    alerts_created = 0
    errors: list[str] = []

    for index, product_id in enumerate(product_ids):
        try:
            product = await db.get(Product, product_id)
            if product is None:
                continue
            result = await refresh_product(db, product)
            await db.commit()
            refreshed += 1
            alerts_created += int(result["alerts_created"])
        except Exception as exc:
            await db.rollback()
            failed += 1
            errors.append(f"product_id={product_id}: {type(exc).__name__}: {exc}")
            logger.exception("Cron refresh xatosi (product_id={product_id})",
                             product_id=product_id)
        if index < len(product_ids) - 1 and settings.scrape_delay_min > 0:
            await asyncio.sleep(
                random.uniform(settings.scrape_delay_min, settings.scrape_delay_max)
            )

    duration = round(time.perf_counter() - started, 2)
    run.finished_at = utcnow()
    run.duration_seconds = duration
    run.refreshed = refreshed
    run.failed = failed
    run.alerts_created = alerts_created
    if failed == 0:
        run.status = SCAN_SUCCESS
    elif refreshed > 0:
        run.status = SCAN_PARTIAL
    else:
        run.status = SCAN_FAILED
    await db.commit()

    logger.info(
        "Cron refresh: {refreshed}/{total} yangilandi, {failed} xato, {alerts} alert ({duration}s)",
        refreshed=refreshed,
        total=len(product_ids),
        failed=failed,
        alerts=alerts_created,
        duration=duration,
    )
    return CronRefreshResult(
        scan_id=run.id,
        total=len(product_ids),
        refreshed=refreshed,
        failed=failed,
        alerts_created=alerts_created,
        duration_seconds=duration,
        errors=errors,
    )
