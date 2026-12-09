"""60–90 kunlik demo datasetni bazaga yuklash."""

from __future__ import annotations

import csv
from datetime import timedelta
from decimal import Decimal
from pathlib import Path
from urllib.parse import urlparse

from loguru import logger
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.price_history import PriceHistory
from app.models.product import Product
from app.services.analytics import (
    PriceSample,
    compute_verdict,
    mark_anomalies,
    utcnow,
)


def _resolve_seed_path() -> Path:
    candidates = [
        Path(settings.seed_csv_path),
        Path(__file__).resolve().parents[3] / "data" / "processed" / "seed_prices.csv",
        Path.cwd() / "data" / "processed" / "seed_prices.csv",
    ]
    for candidate in candidates:
        if candidate.exists():
            return candidate
    raise FileNotFoundError("seed_prices.csv topilmadi — data/processed papkasini tekshiring.")


def _num(value: str | None) -> float | None:
    if value is None or str(value).strip() == "":
        return None
    return float(str(value).replace(",", "").strip())


async def seed_demo_dataset(db: AsyncSession) -> dict:
    path = _resolve_seed_path()
    grouped: dict[str, list[dict]] = {}
    with path.open(newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            grouped.setdefault(row["product_slug"], []).append(row)

    created_products = 0
    skipped_products = 0
    created_points = 0
    now = utcnow()

    for rows in grouped.values():
        rows.sort(key=lambda item: int(item["days_ago"]), reverse=True)
        url = rows[0]["url"]
        existing = await db.scalar(select(Product.id).where(Product.url == url))
        if existing:
            skipped_products += 1
            continue

        latest = rows[-1]
        original = _num(latest.get("original_price"))
        product = Product(
            name=latest["name"],
            url=url,
            store_name=latest.get("store_name") or urlparse(url).netloc,
            currency=latest.get("currency") or "UZS",
            current_price=Decimal(str(_num(latest["price"]))),
            price_uzs=Decimal(str(_num(latest["price"]))),
            original_price=Decimal(str(original)) if original is not None else None,
        )
        db.add(product)
        await db.flush()

        history_rows: list[PriceHistory] = []
        for row in rows:
            price = _num(row["price"])
            if price is None:
                continue
            day_original = _num(row.get("original_price"))
            history = PriceHistory(
                product_id=product.id,
                price=Decimal(str(price)),
                price_uzs=Decimal(str(price)),
                original_price=Decimal(str(day_original)) if day_original is not None else None,
                recorded_at=now - timedelta(days=int(row["days_ago"])),
            )
            db.add(history)
            history_rows.append(history)
        await db.flush()
        created_points += len(history_rows)

        samples = [PriceSample(float(row.price_uzs), row.recorded_at) for row in history_rows]
        verdict = compute_verdict(samples, original_price=original)
        masks, _ = mark_anomalies([float(row.price_uzs) for row in history_rows])
        for history, mask in zip(history_rows, masks, strict=True):
            history.is_anomaly = mask

        product.discount_status = verdict["status"]
        product.is_all_time_low = verdict["is_all_time_low"]
        created_products += 1
        logger.info("Seed: {name} -> {status}", name=product.name, status=verdict["status"])

    await db.commit()
    logger.info(
        "Seed yakunlandi: {created} mahsulot, {points} o'lchov, {skipped} o'tkazib yuborildi.",
        created=created_products,
        points=created_points,
        skipped=skipped_products,
    )
    return {
        "created_products": created_products,
        "skipped_products": skipped_products,
        "created_history_points": created_points,
    }


SEED_ADVISORY_LOCK_KEY = 5_263_956


async def seed_if_empty() -> bool:
    """Baza bo'sh bo'lsa demo datasetni yuklaydi (startup/demo rejim uchun).

    Serverless muhitda bir nechta instance bir vaqtda ishga tushishi mumkin —
    Postgres advisory lock va IntegrityError ushlash orqali dublikat seed'ning
    oldini olamiz.
    """
    from app.core.database import SessionLocal, engine

    async with SessionLocal() as db:
        try:
            if engine.dialect.name == "postgresql":
                await db.execute(text(f"SELECT pg_advisory_xact_lock({SEED_ADVISORY_LOCK_KEY})"))
            count = await db.scalar(select(func.count()).select_from(Product))
            if count:
                await db.rollback()
                return False
            await seed_demo_dataset(db)
            return True
        except IntegrityError:
            await db.rollback()
            logger.info("Seed: boshqa instance avval yukladi — o'tkazib yuborildi.")
            return False
