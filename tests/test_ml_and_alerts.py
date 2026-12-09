from __future__ import annotations

from app.services.scraper import ScrapedPrice
from ml.anomaly_detector import detect_anomalies, iqr_anomalies, zscore_anomalies


def test_ml_anomaly_detection():
    values = [100.0, 102.0, 101.0, 100.0, 500.0, 99.0, 101.0]
    report = detect_anomalies(values)
    assert 4 in report.indices
    assert report.count == 1
    assert zscore_anomalies(values)[4] is True
    assert iqr_anomalies([1, 2, 3, 4, 5]) == [False] * 5
    assert detect_anomalies([10.0, 10.0]).count == 0


async def test_ml_anomaly_detection_and_alert_generation(client, monkeypatch):
    created = await client.post(
        "/api/v1/products",
        json={
            "name": "Logitech MX Master 3S",
            "url": "https://demo.pricetracker.uz/p/logitech-mx-master-3s",
        },
    )
    assert created.status_code == 201, created.text
    product = created.json()
    assert product["price_uzs"] == 1_150_000.0

    patched = await client.patch(
        f"/api/v1/products/{product['id']}", json={"target_price": 1_100_000}
    )
    assert patched.status_code == 200
    assert patched.json()["target_price"] == 1_100_000.0

    async def fake_fetch(url: str, host: str) -> ScrapedPrice:
        return ScrapedPrice(price=1_000_000.0, currency="UZS", original_price=None,
                            source="test")

    monkeypatch.setattr("app.services.scraper.fetch_price", fake_fetch)

    refreshed = await client.post(f"/api/v1/products/{product['id']}/refresh")
    assert refreshed.status_code == 200, refreshed.text
    result = refreshed.json()
    assert result["new_price"] == 1_000_000.0
    assert result["change_percent"] <= -10
    assert result["alerts_created"] >= 2

    alerts = await client.get("/api/v1/alerts?unread_only=true")
    assert alerts.status_code == 200
    body = alerts.json()
    assert body["unread_count"] >= 2
    alert_types = {item["alert_type"] for item in body["items"]}
    assert "PRICE_DROP" in alert_types
    assert "TARGET_REACHED" in alert_types

    first_alert = body["items"][0]["id"]
    marked = await client.patch(f"/api/v1/alerts/{first_alert}/read")
    assert marked.status_code == 200
    all_read = await client.patch("/api/v1/alerts/read-all")
    assert all_read.status_code == 200
    after = await client.get("/api/v1/alerts?unread_only=true")
    assert after.json()["unread_count"] == 0
