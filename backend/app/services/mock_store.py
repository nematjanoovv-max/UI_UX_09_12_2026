"""Demo/fallback do'koni.

Tashqi sayt 403/429 qaytarsa yoki internet uzilsa, tizim shu modul evaziga
uzluksiz ishlaydi. Narxlar URL slug'iga bog'liq deterministik tarzda tanlanadi,
shu bilan testlar va demo ham barqaror bo'ladi.
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass
from urllib.parse import urlparse

MOCK_DOMAIN = "demo.pricetracker.uz"

# Seed datasetdagi 6 ta stsenariy uchun "joriy" narxlar (UZS).
KNOWN_PRICES: dict[str, tuple[float, float | None]] = {
    "samsung-galaxy-a55": (2_850_000.0, 3_600_000.0),
    "iphone-15": (12_000_000.0, 15_000_000.0),
    "airpods-pro-2": (2_600_000.0, 3_100_000.0),
    "xiaomi-tv-a2": (4_400_000.0, 4_000_000.0),
    "logitech-mx-master-3s": (1_150_000.0, 1_250_000.0),
    "macbook-air-m3": (15_300_000.0, 15_900_000.0),
}


@dataclass
class MockPrice:
    price: float
    currency: str = "UZS"
    original_price: float | None = None
    store_name: str = "Demo Store"
    product_name: str | None = None


def slug_from_url(url: str) -> str:
    path = urlparse(url).path.strip("/")
    return path.split("/")[-1].lower() if path else ""


def get_mock_price(url: str) -> MockPrice:
    slug = slug_from_url(url)
    if slug in KNOWN_PRICES:
        price, original = KNOWN_PRICES[slug]
        return MockPrice(price=price, original_price=original)

    digest = hashlib.sha256(slug.encode()).hexdigest()
    base = 150_000 + int(digest[:8], 16) % 4_000_000
    original = base + int(digest[8:12], 16) % 500_000
    return MockPrice(
        price=float(base),
        original_price=float(original),
        product_name=slug.replace("-", " ").title() if slug else None,
    )
