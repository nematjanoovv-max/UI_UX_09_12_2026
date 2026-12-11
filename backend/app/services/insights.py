"""Narx laboratoriyasi: Deal Score, rentgen eventlari va target prognozi.

Bu modul faqat mavjud narx tarixiga tayanadi. Ehtimollar tarixiy
tebranishlardan olingan empirik baho bo'lib, kafolat emas.
"""

from __future__ import annotations

import statistics
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta

from app.models.product import (
    STATUS_FAKE_DISCOUNT,
    STATUS_INSUFFICIENT_DATA,
    STATUS_NORMAL_PRICE,
    STATUS_PRICE_INCREASED,
    STATUS_REAL_DISCOUNT,
)
from app.services.analytics import utcnow

TARGET_HORIZONS = (7, 30, 60)


@dataclass(frozen=True)
class InsightSample:
    price_uzs: float
    recorded_at: datetime
    is_anomaly: bool = False


def _as_naive(value: datetime) -> datetime:
    if value.tzinfo is not None:
        return value.astimezone(UTC).replace(tzinfo=None)
    return value


def _ordered(samples: Sequence[InsightSample]) -> list[InsightSample]:
    return sorted(
        (
            InsightSample(
                float(item.price_uzs),
                _as_naive(item.recorded_at),
                bool(item.is_anomaly),
            )
            for item in samples
        ),
        key=lambda item: item.recorded_at,
    )


def _money(value: float) -> str:
    return f"{round(value):,}".replace(",", " ") + " so'm"


def _clamp(value: float, low: float = 0, high: float = 100) -> int:
    return int(round(min(high, max(low, value))))


def _factor(
    key: str, label: str, points: int, tone: str, detail: str
) -> dict:
    return {
        "key": key,
        "label": label,
        "points": points,
        "tone": tone,
        "detail": detail,
    }


def compute_deal_score(verdict: dict) -> dict:
    """0–100 oralig'idagi tushuntirilgan deal score."""
    sample_count = int(verdict.get("sample_count") or 0)
    status = verdict.get("status", STATUS_INSUFFICIENT_DATA)

    if sample_count < 3:
        return {
            "score": None,
            "grade": "Kuzatuv",
            "tone": "neutral",
            "factors": [
                _factor(
                    "data",
                    "Ma'lumot yetarli emas",
                    0,
                    "neutral",
                    "Ishonchli ball uchun kamida 3 ta o'lchov kerak.",
                )
            ],
        }

    base = 50
    factors: list[dict] = []
    d_real = verdict.get("d_real")

    if d_real is not None:
        if d_real >= 20:
            factors.append(
                _factor(
                    "median_gap",
                    "Medianadan farq",
                    32,
                    "positive",
                    f"Joriy narx 30 kunlik medianadan {d_real:.1f}% past.",
                )
            )
        elif d_real >= 10:
            factors.append(
                _factor(
                    "median_gap",
                    "Medianadan farq",
                    26,
                    "positive",
                    f"Joriy narx medianadan {d_real:.1f}% past.",
                )
            )
        elif d_real >= 5:
            factors.append(
                _factor(
                    "median_gap",
                    "Medianadan farq",
                    16,
                    "positive",
                    f"Narx medianadan {d_real:.1f}% past.",
                )
            )
        elif d_real > 0:
            factors.append(
                _factor(
                    "median_gap",
                    "Medianadan farq",
                    8,
                    "positive",
                    f"Narx medianadan {d_real:.1f}% past, lekin farq kichik.",
                )
            )
        else:
            factors.append(
                _factor(
                    "median_gap",
                    "Medianadan farq",
                    -14,
                    "warning",
                    f"Narx medianadan {abs(d_real):.1f}% yuqori.",
                )
            )

    if status == STATUS_FAKE_DISCOUNT:
        factors.append(
            _factor(
                "status",
                "Chegirma ishonchliligi",
                -28,
                "danger",
                "Ko'rsatilgan chegirma medianaga mos emas yoki sun'iy oshirilgan.",
            )
        )
    elif status == STATUS_PRICE_INCREASED:
        factors.append(
            _factor(
                "status",
                "Narx darajasi",
                -20,
                "warning",
                "Narx odatdagi diapazondan sezilarli yuqori.",
            )
        )

    if verdict.get("presale_spike"):
        factors.append(
            _factor(
                "presale_spike",
                "Chegirma oldi manipulyatsiyasi",
                -12,
                "danger",
                "Chegirmadan oldin narx sun'iy ravishda oshirilgan.",
            )
        )

    if verdict.get("is_all_time_low"):
        factors.append(
            _factor(
                "all_time_low",
                "Tarixiy eng past",
                8,
                "positive",
                "Bu narx butun kuzatuv tarixidagi eng past ko'rsatkich.",
            )
        )

    if sample_count >= 30:
        confidence_points, confidence_detail = 10, f"{sample_count} ta o'lchov — yuqori ishonch."
    elif sample_count >= 14:
        confidence_points, confidence_detail = 7, f"{sample_count} ta o'lchov — yaxshi ishonch."
    elif sample_count >= 7:
        confidence_points, confidence_detail = 3, f"{sample_count} ta o'lchov — o'rtacha ishonch."
    else:
        confidence_points, confidence_detail = 0, f"{sample_count} ta o'lchov — past ishonch."

    factors.append(
        _factor(
            "confidence",
            "Ma'lumot ishonchliligi",
            confidence_points,
            "neutral",
            confidence_detail,
        )
    )

    score = _clamp(base + sum(item["points"] for item in factors))

    if status == STATUS_FAKE_DISCOUNT:
        grade, tone = "Soxta chegirma", "danger"
    elif status == STATUS_PRICE_INCREASED:
        grade, tone = "Narx oshgan", "warning"
    elif score >= 80:
        grade, tone = "Kuchli imkoniyat", "positive"
    elif score >= 65:
        grade, tone = "Yaxshi chegirma", "positive"
    elif score >= 50:
        grade, tone = "O'rtacha", "neutral"
    elif score >= 35:
        grade, tone = "Ehtiyotkorlik", "warning"
    else:
        grade, tone = "Xarid qilmang", "danger"

    return {"score": score, "grade": grade, "tone": tone, "factors": factors}


def _event(
    event_type: str,
    label: str,
    description: str,
    occurred_at: datetime,
    price: float | None,
    severity: str,
    previous_price: float | None = None,
    change_percent: float | None = None,
) -> dict:
    return {
        "event_type": event_type,
        "label": label,
        "description": description,
        "occurred_at": occurred_at,
        "price": round(price, 2) if price is not None else None,
        "previous_price": round(previous_price, 2) if previous_price is not None else None,
        "change_percent": change_percent,
        "severity": severity,
    }


def build_events(
    ordered: Sequence[InsightSample], verdict: dict, target_price: float | None
) -> list[dict]:
    if not ordered:
        return []

    latest = ordered[-1]
    events: list[dict] = []

    anomaly_seen: set[tuple[int, str]] = set()
    recent_anomalies: list[InsightSample] = []
    for sample in reversed([item for item in ordered if item.is_anomaly]):
        key = (round(sample.price_uzs), sample.recorded_at.date().isoformat())
        if key in anomaly_seen:
            continue
        anomaly_seen.add(key)
        recent_anomalies.append(sample)
        if len(recent_anomalies) == 3:
            break
    for sample in reversed(recent_anomalies):
        events.append(
            _event(
                "ANOMALY",
                "Keskin narx o'zgarishi",
                "ML detektori keskin o'zgarishni anomaliya deb belgiladi.",
                sample.recorded_at,
                sample.price_uzs,
                "warning",
            )
        )

    if verdict.get("presale_spike"):
        window = [
            item for item in ordered if item.recorded_at >= latest.recorded_at - timedelta(days=30)
        ] or list(ordered)
        peak = max(window, key=lambda item: item.price_uzs)
        median = verdict.get("p_med")
        if median:
            pct = (peak.price_uzs - median) / median * 100
            events.append(
                _event(
                    "PRICE_INFLATION",
                    "Sun'iy narx oshishi",
                    f"Chegirmadan oldin narx medianadan {pct:.0f}% yuqori bo'lgan.",
                    peak.recorded_at,
                    peak.price_uzs,
                    "danger",
                )
            )

    status = verdict.get("status")
    d_real = verdict.get("d_real")
    if status == STATUS_REAL_DISCOUNT:
        events.append(
            _event(
                "REAL_DISCOUNT",
                "Haqiqiy chegirma",
                f"Narx 30 kunlik medianadan {abs(d_real or 0):.1f}% past.",
                latest.recorded_at,
                latest.price_uzs,
                "positive",
            )
        )
    elif status == STATUS_FAKE_DISCOUNT:
        events.append(
            _event(
                "FAKE_DISCOUNT",
                "Soxta chegirma",
                "Narx mediana darajasida — e'lon qilingan chegirma ishonchsiz.",
                latest.recorded_at,
                latest.price_uzs,
                "danger",
            )
        )
    elif status == STATUS_PRICE_INCREASED:
        events.append(
            _event(
                "PRICE_INCREASED",
                "Narx oshgan",
                "Joriy narx 30 kunlik medianadan sezilarli yuqori.",
                latest.recorded_at,
                latest.price_uzs,
                "warning",
            )
        )
    elif status == STATUS_NORMAL_PRICE:
        events.append(
            _event(
                "NORMAL",
                "Barqaror narx",
                "Narx odatdagi diapazonda — keskin o'zgarish yo'q.",
                latest.recorded_at,
                latest.price_uzs,
                "neutral",
            )
        )

    if verdict.get("is_all_time_low"):
        events.append(
            _event(
                "ALL_TIME_LOW",
                "Tarixiy eng past",
                "Narx butun kuzatuv tarixidagi eng past darajaga tushdi.",
                latest.recorded_at,
                latest.price_uzs,
                "positive",
            )
        )

    if target_price is not None and latest.price_uzs <= target_price:
        events.append(
            _event(
                "TARGET_REACHED",
                "Target bajarildi",
                f"Narx {_money(target_price)} targetidan pastga tushdi.",
                latest.recorded_at,
                latest.price_uzs,
                "positive",
            )
        )

    deduped: dict[tuple[str, str], dict] = {}
    for item in events:
        deduped[(item["event_type"], item["occurred_at"].isoformat())] = item
    return sorted(deduped.values(), key=lambda item: item["occurred_at"], reverse=True)[:8]


def build_investigation(verdict: dict, target_price: float | None) -> dict:
    status = verdict.get("status", STATUS_INSUFFICIENT_DATA)
    sample_count = int(verdict.get("sample_count") or 0)
    median = verdict.get("p_med")
    current = verdict.get("p_curr")
    d_real = verdict.get("d_real")
    claimed = verdict.get("p_orig")

    evidence: list[dict] = []
    if median is not None and current is not None:
        evidence.append(
            {
                "label": "30 kunlik mediana",
                "detail": f"{_money(median)} — joriy narx {_money(current)}.",
                "tone": "neutral",
            }
        )
    if d_real is not None:
        tone = "positive" if d_real >= 10 else "warning" if d_real <= 0 else "neutral"
        direction = "past" if d_real >= 0 else "yuqori"
        evidence.append(
            {
                "label": "Medianadan farq",
                "detail": f"Narx medianadan {abs(d_real):.1f}% {direction}.",
                "tone": tone,
            }
        )
    if verdict.get("presale_spike"):
        evidence.append(
            {
                "label": "Chegirma oldi harakati",
                "detail": "So'nggi 7 kunda narx sun'iy oshirilib, keyin qaytarilgan.",
                "tone": "danger",
            }
        )
    if claimed and current and claimed > current:
        claimed_pct = (claimed - current) / claimed * 100
        evidence.append(
            {
                "label": "E'lon qilingan chegirma",
                "detail": (
                    f"Eski narx {_money(claimed)} — e'lon qilingan chegirma "
                    f"{claimed_pct:.1f}%."
                ),
                "tone": "neutral",
            }
        )
    if sample_count:
        evidence.append(
            {
                "label": "Namuna hajmi",
                "detail": f"{sample_count} ta o'lchov tahlil qilindi.",
                "tone": "neutral",
            }
        )
    if target_price is not None:
        evidence.append(
            {
                "label": "Target",
                "detail": f"Belgilangan target: {_money(target_price)}.",
                "tone": "neutral",
            }
        )

    confidence = "yuqori" if sample_count >= 14 else "o'rta" if sample_count >= 7 else "past"

    if status == STATUS_FAKE_DISCOUNT:
        headline = "Bu soxta chegirma — narx o'yini"
        summary = (
            "Tarix ko'rsatishicha, joriy narx mediana darajasida yoki chegirmadan "
            "oldin sun'iy oshirilgan. E'lon qilingan chegirmaga ishonmang."
        )
    elif status == STATUS_REAL_DISCOUNT:
        headline = "Bu chegirma haqiqiy ko'rinadi"
        summary = (
            "Narx 30 kunlik medianadan sezilarli past. Talab yuqori bo'lsa ham, "
            "hozirgi narx tarixiy jihatdan qulay darajada."
        )
    elif status == STATUS_PRICE_INCREASED:
        headline = "Hozir xarid qilish shart emas"
        summary = (
            "Narx odatdagi diapazondan yuqori. Tarixga ko'ra pasayishni kutish "
            "yaxshiroq strategiya bo'lishi mumkin."
        )
    elif status == STATUS_INSUFFICIENT_DATA:
        headline = "Hali xulosa uchun ma'lumot kam"
        summary = (
            "Tizim kuzatuvni boshladi. Ishonchli xulosa uchun kamida 3 ta o'lchov, "
            "trend uchun esa 7–14 kun kerak."
        )
    else:
        headline = "Narx barqaror"
        summary = (
            "Keskin o'zgarish yo'q. Target narx belgilab, narx tushishini "
            "kuzatishda davom etish mumkin."
        )

    return {
        "headline": headline,
        "summary": summary,
        "evidence": evidence[:6],
        "confidence": confidence,
    }


def _daily_prices(ordered: Sequence[InsightSample]) -> list[float]:
    by_day: dict[date, float] = {}
    for item in ordered:
        by_day[item.recorded_at.date()] = item.price_uzs
    return [by_day[key] for key in sorted(by_day)]


def build_target_outlook(
    ordered: Sequence[InsightSample],
    verdict: dict,
    target: float,
    target_source: str,
) -> dict:
    current = float(verdict.get("p_curr") or (ordered[-1].price_uzs if ordered else 0))
    status = verdict.get("status")
    prices = _daily_prices(ordered)
    horizons: list[dict] = []

    target_already_met = current > 0 and current <= target

    for horizon in TARGET_HORIZONS:
        probability: float | None = None
        expected_days: int | None = None
        windows = 0

        if target_already_met:
            probability = 100.0
            expected_days = 0
        elif len(prices) > horizon:
            windows = len(prices) - horizon
            hits: list[int] = []
            for start in range(windows):
                future = prices[start + 1 : start + horizon + 1]
                for offset, value in enumerate(future, start=1):
                    if value <= target:
                        hits.append(offset - start)
                        break
            if windows >= 5:
                probability = round(len(hits) / windows * 100, 1)
                if hits:
                    expected_days = int(round(statistics.median(hits)))

        if probability is None:
            label = "Ma'lumot kam"
        elif probability >= 60:
            label = "Yuqori ehtimol"
        elif probability >= 35:
            label = "O'rtacha"
        else:
            label = "Past"

        horizons.append(
            {
                "days": horizon,
                "probability": probability,
                "expected_days": expected_days,
                "sample_windows": windows,
                "label": label,
            }
        )

    h30 = next((item for item in horizons if item["days"] == 30), None)
    p30 = h30["probability"] if h30 else None
    expected_days = h30["expected_days"] if h30 else None

    if target_already_met:
        recommendation = "BUY"
        recommendation_label = "Sotib olish mumkin"
        reason = "Narx targetdan past — belgilangan maqsad bajarilgan."
    elif status == STATUS_FAKE_DISCOUNT:
        recommendation = "AVOID"
        recommendation_label = "Kutmang"
        reason = "Chegirma soxta; narx mediana atrofida, yaxshiroq taklifni kuting."
    elif status == STATUS_PRICE_INCREASED:
        recommendation = "WAIT"
        recommendation_label = "Kuting"
        reason = "Narx odatdagi darajadan yuqori; pasayish ehtimoli kuzatilmoqda."
    elif p30 is not None and p30 >= 60:
        recommendation = "WAIT"
        recommendation_label = "Kutish mantiqiy"
        reason = f"Tarixga ko'ra 30 kunda targetga tushish ehtimoli {p30:.0f}%."
    elif p30 is not None and p30 <= 20 and status == STATUS_REAL_DISCOUNT:
        recommendation = "BUY"
        recommendation_label = "Sotib olish mumkin"
        reason = "Narx allaqachon past va yanada tushish ehtimoli kichik."
    else:
        recommendation = "WATCH"
        recommendation_label = "Kuzatishda davom"
        reason = "Hozircha aniq signal yo'q; target va trendni kuzatib turing."

    if len(prices) < 8:
        confidence = "past"
    elif len(prices) >= 60:
        confidence = "yuqori"
    else:
        confidence = "o'rta"

    return {
        "target": round(target, 2),
        "target_source": target_source,
        "recommendation": recommendation,
        "recommendation_label": recommendation_label,
        "reason": reason,
        "confidence": confidence,
        "expected_days": expected_days,
        "horizons": horizons,
        "note": (
            "Ehtimollar 365 kunlik tarixiy tebranishlarga asoslangan empirik baho. "
            "Bu kafolat emas."
        ),
    }


def build_insights(
    samples: Sequence[InsightSample],
    verdict: dict,
    target_price: float | None = None,
    requested_target: float | None = None,
) -> dict:
    ordered = _ordered(samples)
    current = float(verdict.get("p_curr") or (ordered[-1].price_uzs if ordered else 0))

    if requested_target is not None:
        target = float(requested_target)
        target_source = "custom"
    elif target_price is not None:
        target = float(target_price)
        target_source = "saved"
    else:
        target = round(current * 0.9 / 1000) * 1000
        target_source = "suggested"

    deal_score = compute_deal_score(verdict)
    events = build_events(ordered, verdict, target)
    investigation = build_investigation(verdict, target)
    outlook = build_target_outlook(ordered, verdict, target, target_source)

    return {
        "deal_score": deal_score,
        "events": events,
        "target_outlook": outlook,
        "investigation": investigation,
        "median_price": verdict.get("p_med"),
        "generated_at": utcnow(),
    }
