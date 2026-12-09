from __future__ import annotations


async def test_health_endpoint(client):
    response = await client.get("/api/v1/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["database"] == "connected"
    assert response.headers["X-Request-ID"].startswith("req_")
    assert "X-Process-Time" in response.headers
