"""Chegirma haqiqiyligi tahlili (spec 4-bo'lim).

Barcha hisob-kitoblar `price_uzs` asosida bajariladi. ML anomaliya detektori
repo ildizidagi `ml/anomaly_detector.py` modulidan olinadi.
"""

from __future__ import annotations

import statistics
import sys
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path

_PROJECT_ROOT = Path(__file__).resolve().parents[3]
if str(_PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(_PROJECT_ROOT))

from ml.anomaly_detector import detect_anomalies  # noqa: E402

from app.models.product import (  # noqa: E402
    STATUS_FAKE_DISCOUNT,
    STATUS_INSUFFICIENT_DATA,
    STATUS_NORMAL_PRICE,
    STATUS_PRICE_INCREASED,
    STATUS_REAL_DISCOUNT,
)

PRESALE_SPIKE_RATIO = 1.15
REAL_DISCOUNT_MIN_PERCENT = 10.0
INCREASE_RATIO = 1.05
MEDIAN_FAKE_RATIO = 0.98

STATUS_LABELS = {
    STATUS_REAL_DISCOUNT: "Haqiqiy chegirma",
    STATUS_FAKE_DISCOUNT: "Soxta chegirma",
    STATUS_PRICE_INCREASED: "Narx oshgan",
    STATUS_NORMAL_PRICE: "Odatiy narx",
    STATUS_INSUFFICIENT_DATA: "Kuzatuv boshlandi",
}


@dataclass(frozen=True)
class PriceSample:
    price_uzs: float
    recorded_at: datetime


def utcnow() -> datetime:
    """SQLite TIMESTAMP bilan mos, timezone'siz UTC vaqt."""
    return datetime.now(UTC).replace(tzinfo=None)


def _as_naive(value: datetime) -> datetime:
    if value.tzinfo is not None:
        return value.astimezone(UTC).replace(tzinfo=None)
    return value


def compute_verdict(
    samples: Sequence[PriceSample],
    original_price: float | None = None,
    now: datetime | None = None,
) -> dict:
    """30 kunlik oyna asosida chegirma verdictini qaytaradi."""
    now = _as_naive(now) if now else utcnow()
    ordered = sorted(
        (PriceSample(float(item.price_uzs), _as_naive(item.recorded_at)) for item in samples),
        key=lambda item: item.recorded_at,
    )
    if not ordered:
        return {
            "status": STATUS_INSUFFICIENT_DATA,
            "label": STATUS_LABELS[STATUS_INSUFFICIENT_DATA],
            "message": "Tahlil uchun kamida 3 ta o'lchov kerak.",
            "d_real": None,
            "p_curr": 0.0,
            "p_med": None,
            "p_min": None,
            "p_orig": original_price,
            "is_all_time_low": False,
            "presale_spike": False,
            "sample_count": 0,
        }

    current = ordered[-1].price_uzs
    window_30d = [item for item in ordered if item.recorded_at >= now - timedelta(days=30)]
    prices_30d = [item.price_uzs for item in window_30d] or [item.price_uzs for item in ordered]
    all_prices = [item.price_uzs for item in ordered]
    n = len(window_30d) if window_30d else len(ordered)
    p_med = statistics.median(prices_30d)
    p_min = min(all_prices)

    base = {
        "p_curr": round(current, 2),
        "p_med": round(p_med, 2),
        "p_min": round(p_min, 2),
        "p_orig": round(float(original_price), 2) if original_price else None,
        "d_real": None,
        "is_all_time_low": False,
        "presale_spike": False,
        "sample_count": n,
    }

    if n < 3:
        return {
            **base,
            "status": STATUS_INSUFFICIENT_DATA,
            "label": STATUS_LABELS[STATUS_INSUFFICIENT_DATA],
            "message": "Kuzatuv boshlandi — tahlil uchun kamida 3 ta o'lchov kerak.",
        }

    d_real = ((p_med - current) / p_med * 100) if p_med > 0 else 0.0
    base["d_real"] = round(d_real, 2)

    discount_claimed = bool(original_price and original_price > current)
    at_median_level = current >= p_med * MEDIAN_FAKE_RATIO

    older = [item for item in window_30d if item.recorded_at < now - timedelta(days=7)]
    recent = [item for item in window_30d if item.recorded_at >= now - timedelta(days=7)]
    presale_spike = False
    if older and recent:
        old_median = statistics.median([item.price_uzs for item in older])
        recent_peak = max(item.price_uzs for item in recent)
        presale_spike = (
            recent_peak >= old_median * PRESALE_SPIKE_RATIO
            and current <= old_median * 1.02
        )
    base["presale_spike"] = presale_spike

    if discount_claimed and (at_median_level or presale_spike):
        reason = (
            "narx 30 kunlik mediana darajasida turibdi"
            if at_median_level
            else "so'nggi 7 kunda narx sun'iy oshirilib, keyin eski darajaga qaytarilgan"
        )
        return {
            **base,
            "status": STATUS_FAKE_DISCOUNT,
            "label": STATUS_LABELS[STATUS_FAKE_DISCOUNT],
            "message": f"Ko'rsatilgan chegirma ishonchli emas: {reason}.",
        }

    if d_real >= REAL_DISCOUNT_MIN_PERCENT:
        is_all_time_low = current <= p_min + 0.01
        suffix = " Bu tarixiy eng past narx!" if is_all_time_low else ""
        base["is_all_time_low"] = is_all_time_low
        return {
            **base,
            "status": STATUS_REAL_DISCOUNT,
            "label": STATUS_LABELS[STATUS_REAL_DISCOUNT],
            "message": (
                f"Narx 30 kunlik medianadan {abs(d_real):.1f}% past — "
                f"chegirma haqiqiy.{suffix}"
            ),
        }

    if current > p_med * INCREASE_RATIO:
        return {
            **base,
            "status": STATUS_PRICE_INCREASED,
            "label": STATUS_LABELS[STATUS_PRICE_INCREASED],
            "message": (
                "Narx 30 kunlik medianadan sezilarli yuqori — "
                "hozir xarid qilish tavsiya etilmaydi."
            ),
        }

    return {
        **base,
        "status": STATUS_NORMAL_PRICE,
        "label": STATUS_LABELS[STATUS_NORMAL_PRICE],
        "message": "Narx odatdagi diapazonda — sezilarli o'zgarish yo'q.",
    }


def mark_anomalies(values: Sequence[float]) -> tuple[list[bool], list[float]]:
    report = detect_anomalies([float(value) for value in values])
    return report.masks, report.zscores
