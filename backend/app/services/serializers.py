from __future__ import annotations

from datetime import timedelta

from app.models.price_history import PriceHistory
from app.models.product import Product
from app.schemas.insights import ProductInsightsRead
from app.schemas.product import (
    PricePointRead,
    ProductDetailRead,
    ProductRead,
    VerdictRead,
)
from app.services.analytics import (
    PriceSample,
    compute_verdict,
    mark_anomalies,
    utcnow,
)
from app.services.insights import InsightSample, build_insights, compute_deal_score


def _original(product: Product) -> float | None:
    return float(product.original_price) if product.original_price is not None else None


def _last_change(rows: list[PriceHistory]) -> float | None:
    if len(rows) < 2:
        return None
    previous = float(rows[-2].price_uzs)
    current = float(rows[-1].price_uzs)
    if previous <= 0:
        return None
    return round((current - previous) / previous * 100, 2)


def serialize_product(product: Product, rows: list[PriceHistory]) -> ProductRead:
    until = utcnow() - timedelta(days=7)
    sparkline = [float(row.price_uzs) for row in rows if row.recorded_at >= until]
    samples = [PriceSample(float(row.price_uzs), row.recorded_at) for row in rows]
    verdict = compute_verdict(samples, original_price=_original(product)) if rows else None

    deal = compute_deal_score(verdict) if verdict else None
    base = ProductRead.model_validate(product)
    return base.model_copy(
        update={
            "real_discount_percent": verdict["d_real"] if verdict else None,
            "last_change_percent": _last_change(rows),
            "sparkline": sparkline,
            "deal_score": deal["score"] if deal else None,
            "deal_grade": deal["grade"] if deal else None,
            "deal_tone": deal["tone"] if deal else None,
        }
    )


def serialize_detail(
    product: Product,
    all_rows: list[PriceHistory],
    chart_rows: list[PriceHistory],
) -> ProductDetailRead:
    samples = [PriceSample(float(row.price_uzs), row.recorded_at) for row in all_rows]
    verdict = compute_verdict(samples, original_price=_original(product))
    masks, zscores = mark_anomalies([float(row.price_uzs) for row in all_rows])

    mask_by_id = {row.id: mask for row, mask in zip(all_rows, masks, strict=True)}
    z_by_id = {row.id: z for row, z in zip(all_rows, zscores, strict=True)}
    for row, mask in zip(all_rows, masks, strict=True):
        row.is_anomaly = mask

    insight_samples = [
        InsightSample(float(row.price_uzs), row.recorded_at, bool(mask))
        for row, mask in zip(all_rows, masks, strict=True)
    ]
    target_price = (
        float(product.target_price) if product.target_price is not None else None
    )
    insights = ProductInsightsRead(
        product_id=product.id,
        **build_insights(insight_samples, verdict, target_price=target_price),
    )

    base = serialize_product(product, all_rows)
    history = [
        PricePointRead(
            id=row.id,
            price=float(row.price),
            price_uzs=float(row.price_uzs),
            original_price=float(row.original_price)
            if row.original_price is not None
            else None,
            is_anomaly=mask_by_id.get(row.id, False),
            recorded_at=row.recorded_at,
            zscore=z_by_id.get(row.id),
        )
        for row in chart_rows
    ]
    return ProductDetailRead(
        **base.model_dump(),
        history=history,
        verdict=VerdictRead(**verdict),
        insights=insights,
    )
