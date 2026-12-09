from __future__ import annotations


async def test_add_product_and_insufficient_data(client):
    response = await client.post(
        "/api/v1/products",
        json={
            "name": "Yangi demo mahsulot",
            "url": "https://demo.pricetracker.uz/p/yangi-mahsulot-test",
        },
    )
    assert response.status_code == 201, response.text
    product = response.json()
    assert product["discount_status"] == "INSUFFICIENT_DATA"
    assert product["price_uzs"] > 0

    detail = await client.get(f"/api/v1/products/{product['id']}?days=30")
    assert detail.status_code == 200
    body = detail.json()
    assert len(body["history"]) == 1
    assert body["verdict"]["status"] == "INSUFFICIENT_DATA"
    assert "kamida 3" in body["verdict"]["message"].lower()

    duplicate = await client.post(
        "/api/v1/products",
        json={"name": "Dublikat", "url": "https://demo.pricetracker.uz/p/yangi-mahsulot-test"},
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["error"]["code"] == "DUPLICATE_PRODUCT"


async def test_reject_unallowed_domain_and_ssrf_private_ip(client, monkeypatch):
    response = await client.post(
        "/api/v1/products",
        json={"name": "Ruxsatsiz sayt", "url": "https://evil-shop.example/product/1"},
    )
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "DOMAIN_NOT_ALLOWED"

    monkeypatch.setattr(
        "app.core.security._resolve_host_ips",
        lambda host: ["127.0.0.1"],
    )
    ssrf = await client.post(
        "/api/v1/products",
        json={"name": "SSRF urinish", "url": "https://uzum.uz/product/12345"},
    )
    assert ssrf.status_code == 400
    assert ssrf.json()["error"]["code"] == "PRIVATE_IP_BLOCKED"


async def test_currency_normalization_to_uzs(client, monkeypatch):
    from app.services import currency
    from app.services.scraper import ScrapedPrice

    async def fake_rates(force_refresh: bool = False) -> dict[str, float]:
        return {"UZS": 1.0, "USD": 12_850.0, "EUR": 13_900.0}

    async def fake_fetch(url: str, host: str) -> ScrapedPrice:
        return ScrapedPrice(price=100.0, currency="USD", original_price=None, source="test")

    monkeypatch.setattr(currency, "get_rates", fake_rates)
    monkeypatch.setattr("app.services.scraper.fetch_price", fake_fetch)

    response = await client.post(
        "/api/v1/products",
        json={
            "name": "USD mahsulot",
            "url": "https://demo.pricetracker.uz/p/usd-mahsulot",
            "currency": "USD",
        },
    )
    assert response.status_code == 201, response.text
    product = response.json()
    assert product["currency"] == "USD"
    assert product["current_price"] == 100.0
    assert product["price_uzs"] == 1_285_000.0
