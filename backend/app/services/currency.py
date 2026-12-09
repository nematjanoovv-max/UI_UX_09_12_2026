from __future__ import annotations

import time
from typing import Any

import httpx
from loguru import logger

from app.core.config import settings

RATES_CACHE: dict[str, Any] = {"rates": {}, "fetched_at": 0.0}

FALLBACK_RATES: dict[str, float] = {
    "UZS": 1.0,
    "USD": settings.fallback_usd_uzs,
    "EUR": settings.fallback_eur_uzs,
}


def _cache_is_fresh() -> bool:
    if not RATES_CACHE["rates"]:
        return False
    age = time.time() - float(RATES_CACHE["fetched_at"])
    return age < settings.cbu_cache_ttl_seconds


async def get_rates(force_refresh: bool = False) -> dict[str, float]:
    """CBU ochiq API'dan kurslarni oladi (24 soatlik kesh), xatoda fallback."""
    if not force_refresh and _cache_is_fresh():
        return dict(RATES_CACHE["rates"])

    rates = dict(FALLBACK_RATES)
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            response = await client.get(settings.cbu_api_url)
            response.raise_for_status()
            payload = response.json()
            fetched: dict[str, float] = {"UZS": 1.0}
            for item in payload:
                code = str(item.get("Ccy", "")).upper()
                rate = item.get("Rate")
                if code in {"USD", "EUR"} and rate not in (None, ""):
                    value = float(str(rate).replace(",", "."))
                    if value > 0:
                        fetched[code] = value
            if "USD" in fetched and "EUR" in fetched:
                rates = fetched
                logger.info("CBU kurslari yangilandi: USD={usd}, EUR={eur}",
                            usd=rates["USD"], eur=rates["EUR"])
            else:
                logger.warning("CBU javobi to'liq emas — fallback kurslar ishlatiladi.")
    except Exception as exc:  # network / parsing problems must not break the app
        logger.warning("CBU API ishlamadi ({exc}) — fallback kurslar ishlatiladi.", exc=exc)

    RATES_CACHE["rates"] = rates
    RATES_CACHE["fetched_at"] = time.time()
    return dict(rates)


async def convert_to_uzs(amount: float, currency: str) -> float:
    currency = (currency or "UZS").upper()
    if currency == "UZS":
        return round(float(amount), 2)
    rates = await get_rates()
    rate = rates.get(currency)
    if rate is None:
        logger.warning("Noma'lum valyuta '{currency}' — UZS kursi 1 deb olindi.", currency=currency)
        rate = 1.0
    return round(float(amount) * float(rate), 2)


def reset_rates_cache() -> None:
    RATES_CACHE["rates"] = {}
    RATES_CACHE["fetched_at"] = 0.0
