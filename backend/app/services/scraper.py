"""Yengil narx parseri — Playwright/Selenium YO'Q.

Faqat httpx.AsyncClient + BeautifulSoup (lxml) ishlatiladi. Har bir so'rov oldidan
robots.txt tekshiriladi, xatolar yuz berganda mock_store zaxira manbasi ishlaydi.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from urllib.parse import urljoin, urlparse
from urllib.robotparser import RobotFileParser

import httpx
from bs4 import BeautifulSoup
from loguru import logger
from tenacity import retry, retry_if_exception_type, stop_after_attempt, wait_exponential

from app.core.config import settings
from app.services import mock_store

PRICE_PATTERN = re.compile(r"[-+]?\d[\d\s\u00a0]*[.,]?\d*")
CURRENCY_SYMBOLS = {"$": "USD", "€": "EUR", "so'm": "UZS", "сўм": "UZS", "uzs": "UZS"}


@dataclass
class ScrapedPrice:
    price: float
    currency: str
    original_price: float | None = None
    product_name: str | None = None
    source: str = "scraper"


def parse_number(raw: str | None) -> float | None:
    if not raw:
        return None
    text = str(raw).strip().lower()
    cleaned = PRICE_PATTERN.search(text)
    if not cleaned:
        return None
    digits = cleaned.group(0).replace(" ", "").replace("\u00a0", "")
    if "," in digits and "." in digits:
        digits = digits.replace(".", "").replace(",", ".")
    elif "," in digits:
        head, _, tail = digits.partition(",")
        digits = f"{head}.{tail}" if len(tail) == 2 else digits.replace(",", "")
    elif digits.count(".") == 1 and len(digits.split(".")[1]) == 3:
        digits = digits.replace(".", "")
    try:
        value = float(digits)
    except ValueError:
        return None
    return value if value > 0 else None


def _detect_currency(raw: str | None, fallback: str = "UZS") -> str:
    text = (raw or "").lower()
    for symbol, code in CURRENCY_SYMBOLS.items():
        if symbol in text:
            return code
    return fallback


def _walk_json_ld(node: object) -> dict | None:
    if isinstance(node, list):
        for item in node:
            found = _walk_json_ld(item)
            if found:
                return found
    elif isinstance(node, dict):
        if "offers" in node or "price" in node:
            return node
        for value in node.values():
            found = _walk_json_ld(value)
            if found:
                return found
    return None


def extract_price_from_html(html: str, base_url: str) -> ScrapedPrice | None:
    soup = BeautifulSoup(html, "lxml")

    for script in soup.find_all("script", type="application/ld+json"):
        try:
            data = json.loads(script.string or "{}")
        except (json.JSONDecodeError, TypeError):
            continue
        product = _walk_json_ld(data)
        if not product:
            continue
        offers = product.get("offers", product)
        if isinstance(offers, list):
            offers = offers[0] if offers else {}
        price = parse_number(str(offers.get("price") or offers.get("lowPrice") or ""))
        if price:
            currency = _detect_currency(str(offers.get("priceCurrency") or ""),
                                        _detect_currency(str(offers.get("price", ""))))
            return ScrapedPrice(price=price, currency=currency,
                                product_name=product.get("name"))

    meta_price = soup.select_one(
        'meta[property="product:price:amount"], meta[itemprop="price"], '
        'meta[property="og:price:amount"]'
    )
    meta_currency = soup.select_one(
        'meta[property="product:price:currency"], meta[itemprop="priceCurrency"]'
    )
    meta_original = soup.select_one(
        'meta[property="product:original_price"], meta[itemprop="priceOld"], '
        'meta[property="og:price:original_amount"]'
    )
    if meta_price and (value := parse_number(meta_price.get("content"))):
        return ScrapedPrice(
            price=value,
            currency=_detect_currency(meta_currency.get("content") if meta_currency else None),
            original_price=parse_number(meta_original.get("content") if meta_original else None),
        )

    for selector in ("[data-price]", ".price-current", ".product-price", ".price", "del"):
        node = soup.select_one(selector)
        if node is None:
            continue
        raw = node.get("data-price") or node.get("content") or node.get_text(" ", strip=True)
        if (value := parse_number(raw)):
            return ScrapedPrice(price=value, currency=_detect_currency(node.get_text()))

    return None


async def _robots_allows(client: httpx.AsyncClient, url: str) -> bool:
    parsed = urlparse(url)
    robots_url = urljoin(f"{parsed.scheme}://{parsed.netloc}", "/robots.txt")
    try:
        response = await client.get(robots_url, timeout=min(settings.request_timeout, 8.0))
        if response.status_code >= 400:
            return True
        parser = RobotFileParser()
        parser.parse(response.text.splitlines())
        return parser.can_fetch(settings.user_agent, url)
    except httpx.HTTPError:
        logger.warning("robots.txt tekshirib bo'lmadi ({url}) — davom etiladi.", url=robots_url)
        return True


@retry(
    stop=stop_after_attempt(2),
    wait=wait_exponential(multiplier=1, min=1, max=4),
    retry=retry_if_exception_type(httpx.TransportError),
    reraise=True,
)
async def _fetch_html(client: httpx.AsyncClient, url: str) -> str:
    response = await client.get(url)
    response.raise_for_status()
    return response.text


async def fetch_price(url: str, host: str) -> ScrapedPrice:
    """Narxni oladi; muvaffaqiyatsizlikda mock do'kon bilan uzluksiz davom etadi."""
    if host == mock_store.MOCK_DOMAIN:
        mock = mock_store.get_mock_price(url)
        return ScrapedPrice(
            price=mock.price,
            currency=mock.currency,
            original_price=mock.original_price,
            product_name=mock.product_name,
            source="mock",
        )

    try:
        async with httpx.AsyncClient(
            timeout=settings.request_timeout,
            follow_redirects=True,
            headers={"User-Agent": settings.user_agent},
        ) as client:
            if not await _robots_allows(client, url):
                raise httpx.HTTPError("robots.txt ruxsat bermadi")
            html = await _fetch_html(client, url)
        parsed = extract_price_from_html(html, url)
        if parsed is None:
            raise ValueError("Narx HTML ichidan topilmadi")
        parsed.source = "scraper"
        return parsed
    except Exception as exc:
        logger.warning(
            "Scraping muvaffaqiyatsiz ({url}): {exc}. Mock zaxira manba ishlatiladi.",
            url=url,
            exc=exc,
        )
        mock = mock_store.get_mock_price(url)
        return ScrapedPrice(
            price=mock.price,
            currency=mock.currency,
            original_price=mock.original_price,
            product_name=mock.product_name,
            source="mock-fallback",
        )
