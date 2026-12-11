from __future__ import annotations

from datetime import datetime

from app.core.config import settings
from app.services.scraper import ScrapedPrice


async def _seeded_products(client) -> dict[str, dict]:
    response = await client.post("/api/v1/products/seed")
    assert response.status_code == 200, response.text
    listed = await client.get("/api/v1/products?limit=100")
    assert listed.status_code == 200
    return {item["name"]: item for item in listed.json()}


async def test_seeded_insights_are_explainable(client):
    products = await _seeded_products(client)
    samsung = products["Samsung Galaxy A55 128GB"]
    assert samsung["deal_score"] is not None
    assert samsung["deal_grade"]
    assert samsung["deal_tone"] in {"positive", "neutral", "warning", "danger"}

    detail = await client.get(f"/api/v1/products/{samsung['id']}?days=30")
    assert detail.status_code == 200
    insights = detail.json()["insights"]
    assert insights["deal_score"]["score"] is not None
    assert insights["deal_score"]["factors"]
    assert insights["target_outlook"]["target_source"] == "suggested"
    assert len(insights["target_outlook"]["horizons"]) == 3
    assert insights["target_outlook"]["recommendation"] in {
        "BUY",
        "WAIT",
        "WATCH",
        "AVOID",
    }
    assert "REAL_DISCOUNT" in {event["event_type"] for event in insights["events"]}

    iphone = products["iPhone 15 128GB"]
    fake = await client.get(f"/api/v1/products/{iphone['id']}/insights")
    assert fake.status_code == 200
    fake_body = fake.json()
    assert fake_body["deal_score"]["grade"] == "Soxta chegirma"
    assert fake_body["deal_score"]["tone"] == "danger"
    event_types = {event["event_type"] for event in fake_body["events"]}
    assert "FAKE_DISCOUNT" in event_types
    assert "PRICE_INFLATION" in event_types
    assert "soxta" in fake_body["investigation"]["headline"].lower()


async def test_custom_target_and_insufficient_data(client):
    products = await _seeded_products(client)
    samsung = products["Samsung Galaxy A55 128GB"]
    custom = await client.get(
        f"/api/v1/products/{samsung['id']}/insights?target={samsung['price_uzs'] * 0.9}"
    )
    assert custom.status_code == 200
    body = custom.json()
    assert body["target_outlook"]["target_source"] == "custom"
    assert body["target_outlook"]["target"] == round(samsung["price_uzs"] * 0.9, 2)

    invalid = await client.get(f"/api/v1/products/{samsung['id']}/insights?target=-5")
    assert invalid.status_code == 422

    macbook = products['MacBook Air M3 13"']
    mac_detail = await client.get(f"/api/v1/products/{macbook['id']}")
    assert mac_detail.status_code == 200
    mac_insights = mac_detail.json()["insights"]
    assert mac_insights["deal_score"]["score"] is None
    assert mac_insights["deal_score"]["grade"] == "Kuzatuv"
    assert mac_insights["investigation"]["confidence"] == "past"


async def test_scan_runs_and_system_feed(client, monkeypatch):
    empty_status = await client.get("/api/v1/system/status")
    assert empty_status.status_code == 200
    baseline = empty_status.json()
    assert baseline["products_total"] == 0
    assert baseline["last_scan"] is None
    assert datetime.fromisoformat(baseline["next_scan_at"]) > datetime.fromisoformat(
        baseline["generated_at"]
    )

    first_scan = await client.post(
        "/api/v1/cron/refresh-all", headers={"X-Cron-Secret": "test-secret"}
    )
    assert first_scan.status_code == 200
    assert first_scan.json()["scan_id"] is not None

    after_empty_scan = (await client.get("/api/v1/system/status")).json()
    assert after_empty_scan["last_scan"]["status"] == "SUCCESS"
    assert after_empty_scan["last_scan"]["total_products"] == 0

    await _seeded_products(client)

    async def fake_fetch(url: str, host: str) -> ScrapedPrice:
        return ScrapedPrice(price=1000.0, currency="UZS", original_price=None, source="test")

    monkeypatch.setattr("app.services.scraper.fetch_price", fake_fetch)
    monkeypatch.setattr(settings, "scrape_delay_min", 0.0)
    monkeypatch.setattr(settings, "scrape_delay_max", 0.0)

    scan = await client.post(
        "/api/v1/cron/refresh-all", headers={"X-Cron-Secret": "test-secret"}
    )
    assert scan.status_code == 200, scan.text
    scan_body = scan.json()
    assert scan_body["total"] == 6
    assert scan_body["refreshed"] == 6
    assert scan_body["failed"] == 0

    status = (await client.get("/api/v1/system/status")).json()
    assert status["products_total"] == 6
    assert status["history_points"] >= 400
    assert status["last_scan"]["id"] == scan_body["scan_id"]
    assert status["last_scan"]["status"] == "SUCCESS"
    assert status["last_scan"]["refreshed"] == 6
    assert status["status"] == "operational"

    feed = await client.get("/api/v1/system/activity?limit=40")
    assert feed.status_code == 200
    items = feed.json()["items"]
    assert items
    assert len(items) <= 40
    times = [item["occurred_at"] for item in items]
    assert times == sorted(times, reverse=True)
    kinds = {item["kind"] for item in items}
    assert "scan" in kinds
    assert "product" in kinds
    scan_item = next(item for item in items if item["kind"] == "scan")
    assert "6" in scan_item["description"]
