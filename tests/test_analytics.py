from __future__ import annotations

from datetime import timedelta

from app.services.analytics import PriceSample, compute_verdict, utcnow


def _series(points: list[tuple[int, float]]) -> list[PriceSample]:
    now = utcnow()
    return [PriceSample(price, now - timedelta(days=days)) for days, price in points]


def test_real_discount_and_all_time_low():
    points = [(days, 3_200_000.0) for days in range(40, 1, -1)]
    points += [(1, 2_900_000.0), (0, 2_600_000.0)]
    verdict = compute_verdict(_series(points), original_price=3_600_000.0)
    assert verdict["status"] == "REAL_DISCOUNT"
    assert verdict["d_real"] is not None and verdict["d_real"] >= 10
    assert verdict["is_all_time_low"] is True

    lower_history = [(45, 2_500_000.0)]
    lower_history += [(days, 3_200_000.0) for days in range(40, 0, -1)]
    lower_history += [(0, 2_850_000.0)]
    verdict2 = compute_verdict(_series(lower_history), original_price=3_600_000.0)
    assert verdict2["status"] == "REAL_DISCOUNT"
    assert verdict2["is_all_time_low"] is False


def test_fake_discount_presale_spike():
    points = [(days, 1_000_000.0) for days in range(30, 7, -1)]
    points += [
        (6, 1_000_000.0),
        (5, 1_200_000.0),
        (4, 1_150_000.0),
        (3, 1_050_000.0),
        (2, 1_010_000.0),
        (0, 970_000.0),
    ]
    verdict = compute_verdict(_series(points), original_price=1_300_000.0)
    assert verdict["presale_spike"] is True
    assert verdict["status"] == "FAKE_DISCOUNT"


def test_normal_and_increased_prices():
    normal_points = [(days, 1_200_000.0) for days in range(20, -1, -1)]
    normal_points[-1] = (0, 1_150_000.0)
    normal = compute_verdict(_series(normal_points), original_price=1_250_000.0)
    assert normal["status"] == "NORMAL_PRICE"

    increased_points = [(days, 4_000_000.0) for days in range(20, 0, -1)]
    increased_points += [(0, 4_400_000.0)]
    increased = compute_verdict(_series(increased_points), original_price=4_000_000.0)
    assert increased["status"] == "PRICE_INCREASED"
