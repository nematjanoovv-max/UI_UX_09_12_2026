from __future__ import annotations

from datetime import timedelta
from decimal import Decimal
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, Query, Request, Response, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.exceptions import AppError
from app.core.rate_limit import limiter
from app.core.security import validate_public_url
from app.models.price_history import PriceHistory
from app.models.product import DISCOUNT_STATUSES, Product
from app.schemas.insights import ProductInsightsRead
from app.schemas.product import (
    ProductCreate,
    ProductDetailRead,
    ProductRead,
    ProductUpdate,
    RefreshResult,
    SeedResult,
)
from app.services import scraper
from app.services.analytics import PriceSample, compute_verdict, mark_anomalies, utcnow
from app.services.currency import convert_to_uzs
from app.services.insights import InsightSample, build_insights
from app.services.seed_service import seed_demo_dataset
from app.services.serializers import serialize_detail, serialize_product
from app.services.tracker import refresh_product

router = APIRouter(prefix="/products", tags=["products"])

SORTS = {"newest", "price_asc", "price_desc", "name_asc"}


def _money(value: float) -> Decimal:
    return Decimal(str(round(float(value), 2)))


async def _get_product_or_404(db: AsyncSession, product_id: int) -> Product:
    product = await db.get(Product, product_id)
    if product is None:
        raise AppError("PRODUCT_NOT_FOUND", "Mahsulot topilmadi.", status_code=404)
    return product


@router.get("", response_model=list[ProductRead])
async def list_products(
    search: str | None = Query(default=None, max_length=100),
    status_filter: str | None = Query(default=None, alias="status"),
    sort: str = Query(default="newest"),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
) -> list[ProductRead]:
    if status_filter and status_filter not in DISCOUNT_STATUSES:
        raise AppError("INVALID_STATUS", "Noma'lum status filtri.", status_code=422)
    if sort not in SORTS:
        raise AppError("INVALID_SORT", "Noma'lum saralash turi.", status_code=422)

    stmt = select(Product)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(Product.name.ilike(pattern), Product.store_name.ilike(pattern))
        )
    if status_filter:
        stmt = stmt.where(Product.discount_status == status_filter)

    if sort == "price_asc":
        stmt = stmt.order_by(Product.price_uzs.asc())
    elif sort == "price_desc":
        stmt = stmt.order_by(Product.price_uzs.desc())
    elif sort == "name_asc":
        stmt = stmt.order_by(Product.name.asc())
    else:
        stmt = stmt.order_by(Product.updated_at.desc(), Product.id.desc())

    products = (await db.execute(stmt.offset(offset).limit(limit))).scalars().all()
    if not products:
        return []

    since = utcnow() - timedelta(days=30)
    history = (
        (
            await db.execute(
                select(PriceHistory)
                .where(
                    PriceHistory.product_id.in_([product.id for product in products]),
                    PriceHistory.recorded_at >= since,
                )
                .order_by(PriceHistory.product_id, PriceHistory.recorded_at.asc())
            )
        )
        .scalars()
        .all()
    )
    grouped: dict[int, list[PriceHistory]] = {}
    for row in history:
        grouped.setdefault(row.product_id, []).append(row)
    return [serialize_product(product, grouped.get(product.id, [])) for product in products]


@router.post("", response_model=ProductRead, status_code=status.HTTP_201_CREATED)
@limiter.limit("30/minute")
async def create_product(
    request: Request,
    payload: ProductCreate,
    db: AsyncSession = Depends(get_db),
) -> ProductRead:
    url = payload.url.strip()
    host = await validate_public_url(url)
    duplicate = await db.scalar(select(Product.id).where(Product.url == url))
    if duplicate:
        raise AppError("DUPLICATE_PRODUCT", "Bu URL allaqachon kuzatilmoqda.", 409)

    scraped = await scraper.fetch_price(url, host)
    currency = (payload.currency or scraped.currency or "UZS").upper()
    price = float(scraped.price)
    price_uzs = await convert_to_uzs(price, currency)
    original_uzs = (
        await convert_to_uzs(scraped.original_price, currency)
        if scraped.original_price
        else None
    )

    product = Product(
        name=payload.name,
        url=url,
        store_name=payload.store_name or urlparse(url).netloc,
        currency=currency,
        current_price=_money(price),
        price_uzs=_money(price_uzs),
        original_price=_money(original_uzs) if original_uzs is not None else None,
        target_price=_money(payload.target_price) if payload.target_price is not None else None,
    )
    db.add(product)
    await db.flush()

    recorded_at = utcnow()
    history = PriceHistory(
        product_id=product.id,
        price=_money(price),
        price_uzs=_money(price_uzs),
        original_price=_money(original_uzs) if original_uzs is not None else None,
        recorded_at=recorded_at,
    )
    db.add(history)
    await db.flush()

    verdict = compute_verdict(
        [PriceSample(price_uzs, recorded_at)], original_price=original_uzs
    )
    product.discount_status = verdict["status"]
    product.is_all_time_low = verdict["is_all_time_low"]

    await db.commit()
    await db.refresh(product)
    return serialize_product(product, [history])


@router.get("/{product_id}", response_model=ProductDetailRead)
async def get_product_detail(
    product_id: int,
    days: int = Query(default=30, ge=1, le=365),
    db: AsyncSession = Depends(get_db),
) -> ProductDetailRead:
    product = await _get_product_or_404(db, product_id)
    since = utcnow() - timedelta(days=365)
    all_rows = (
        (
            await db.execute(
                select(PriceHistory)
                .where(
                    PriceHistory.product_id == product_id,
                    PriceHistory.recorded_at >= since,
                )
                .order_by(PriceHistory.recorded_at.asc())
            )
        )
        .scalars()
        .all()
    )
    cutoff = utcnow() - timedelta(days=days)
    chart_rows = [row for row in all_rows if row.recorded_at >= cutoff]
    detail = serialize_detail(product, all_rows, chart_rows)
    await db.commit()
    return detail


@router.get("/{product_id}/insights", response_model=ProductInsightsRead)
async def get_product_insights(
    product_id: int,
    target: float | None = Query(default=None, ge=0),
    db: AsyncSession = Depends(get_db),
) -> ProductInsightsRead:
    product = await _get_product_or_404(db, product_id)
    since = utcnow() - timedelta(days=365)
    rows = (
        (
            await db.execute(
                select(PriceHistory)
                .where(
                    PriceHistory.product_id == product_id,
                    PriceHistory.recorded_at >= since,
                )
                .order_by(PriceHistory.recorded_at.asc())
            )
        )
        .scalars()
        .all()
    )
    samples = [PriceSample(float(row.price_uzs), row.recorded_at) for row in rows]
    verdict = compute_verdict(
        samples,
        original_price=(
            float(product.original_price) if product.original_price is not None else None
        ),
    )
    masks, _ = mark_anomalies([float(row.price_uzs) for row in rows])
    insight_samples = [
        InsightSample(float(row.price_uzs), row.recorded_at, bool(mask))
        for row, mask in zip(rows, masks, strict=True)
    ]
    target_price = (
        float(product.target_price) if product.target_price is not None else None
    )
    insights = build_insights(
        insight_samples,
        verdict,
        target_price=target_price,
        requested_target=target,
    )
    return ProductInsightsRead(product_id=product_id, **insights)


@router.patch("/{product_id}", response_model=ProductRead)
async def update_product(
    product_id: int,
    payload: ProductUpdate,
    db: AsyncSession = Depends(get_db),
) -> ProductRead:
    product = await _get_product_or_404(db, product_id)
    fields = payload.model_fields_set
    if not fields:
        raise AppError("EMPTY_UPDATE", "Yangilash uchun kamida bitta maydon yuboring.", 422)
    if "target_price" in fields:
        product.target_price = (
            _money(payload.target_price) if payload.target_price is not None else None
        )
    if "is_active" in fields and payload.is_active is not None:
        product.is_active = payload.is_active

    await db.commit()
    await db.refresh(product)
    since = utcnow() - timedelta(days=30)
    rows = (
        (
            await db.execute(
                select(PriceHistory)
                .where(
                    PriceHistory.product_id == product.id,
                    PriceHistory.recorded_at >= since,
                )
                .order_by(PriceHistory.recorded_at.asc())
            )
        )
        .scalars()
        .all()
    )
    return serialize_product(product, rows)


@router.post("/{product_id}/refresh", response_model=RefreshResult)
async def refresh_product_endpoint(
    product_id: int,
    db: AsyncSession = Depends(get_db),
) -> RefreshResult:
    product = await _get_product_or_404(db, product_id)
    result = await refresh_product(db, product)
    await db.commit()
    return RefreshResult(**result)


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_product(product_id: int, db: AsyncSession = Depends(get_db)) -> Response:
    product = await _get_product_or_404(db, product_id)
    await db.delete(product)
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/seed", response_model=SeedResult)
async def seed_products(db: AsyncSession = Depends(get_db)) -> SeedResult:
    result = await seed_demo_dataset(db)
    return SeedResult(**result)
