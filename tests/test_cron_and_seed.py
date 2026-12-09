from __future__ import annotations


async def test_telegram_test_endpoint_secret_protection(client):
    missing = await client.post("/api/v1/cron/telegram-test")
    assert missing.status_code == 401
    assert missing.json()["error"]["code"] == "INVALID_CRON_SECRET"


async def test_cron_endpoint_secret_protection(client):
    missing = await client.post("/api/v1/cron/refresh-all")
    assert missing.status_code == 401
    assert missing.json()["error"]["code"] == "INVALID_CRON_SECRET"

    wrong = await client.post(
        "/api/v1/cron/refresh-all", headers={"X-Cron-Secret": "noto'g'ri"}
    )
    assert wrong.status_code == 401

    valid = await client.post(
        "/api/v1/cron/refresh-all", headers={"X-Cron-Secret": "test-secret"}
    )
    assert valid.status_code == 200, valid.text
    body = valid.json()
    assert body["total"] == 0
    assert body["failed"] == 0


async def test_seed_dataset_statuses(client):
    seeded = await client.post("/api/v1/products/seed")
    assert seeded.status_code == 200, seeded.text
    stats = seeded.json()
    assert stats["created_products"] == 6
    assert stats["created_history_points"] >= 400

    again = await client.post("/api/v1/products/seed")
    assert again.status_code == 200
    assert again.json()["created_products"] == 0
    assert again.json()["skipped_products"] == 6

    response = await client.get("/api/v1/products?limit=100")
    assert response.status_code == 200
    products = {item["name"]: item for item in response.json()}
    assert len(products) == 6

    assert products["Samsung Galaxy A55 128GB"]["discount_status"] == "REAL_DISCOUNT"
    assert products["iPhone 15 128GB"]["discount_status"] == "FAKE_DISCOUNT"
    assert products["AirPods Pro 2 (USB-C)"]["discount_status"] == "REAL_DISCOUNT"
    assert products["AirPods Pro 2 (USB-C)"]["is_all_time_low"] is True
    assert products['Xiaomi TV A2 43"']['discount_status'] == "PRICE_INCREASED"
    assert products["Logitech MX Master 3S"]["discount_status"] == "NORMAL_PRICE"
    assert products['MacBook Air M3 13"']['discount_status'] == "INSUFFICIENT_DATA"

    macbook_id = products['MacBook Air M3 13"']['id']
    detail = await client.get(f"/api/v1/products/{macbook_id}?days=90")
    assert detail.status_code == 200
    verify = detail.json()["verdict"]
    assert verify["status"] == "INSUFFICIENT_DATA"
    assert verify["sample_count"] == 2

    iphone_id = products["iPhone 15 128GB"]["id"]
    iphone_detail = await client.get(f"/api/v1/products/{iphone_id}?days=30")
    assert iphone_detail.status_code == 200
    iphone_verdict = iphone_detail.json()["verdict"]
    assert iphone_verdict["status"] == "FAKE_DISCOUNT"
    assert iphone_verdict["presale_spike"] is True
    anomalies = [point for point in iphone_detail.json()["history"] if point["is_anomaly"]]
    assert anomalies
