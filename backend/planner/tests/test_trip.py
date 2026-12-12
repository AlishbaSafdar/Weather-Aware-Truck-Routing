from datetime import datetime, timezone
from unittest.mock import patch

from planner.services.risk import NO_TRAVEL
from planner.services.trip import plan_trip

DEPART = datetime(2026, 12, 15, 8, 0, tzinfo=timezone.utc)
PLACE = {"name": "Somewhere", "lat": 30.0, "lng": -100.0}


def fake_route(rid, miles, minutes):
    return {
        "id": rid,
        "distance_mi": miles,
        "duration_min": minutes,
        "polyline": "dummy",
        "points": [(30.0 + rid, -100.0 + i * 0.1) for i in range(11)],
        "segment_miles": [miles / 10] * 10,
        "segment_seconds": [minutes * 6.0] * 10,
    }


def make_forecast(route0_wind):
    """Route 0 runs along latitude 30, route 1 along latitude 31 (always calm)."""
    def fake_forecast(points, start_date, end_date):
        times = [f"2026-12-15T{h:02d}:00" for h in range(24)]
        out = []
        for lat, _lng in points:
            wind = route0_wind if lat < 30.5 else 5
            out.append({"times": times, "wind": [wind] * 24, "rain": [0] * 24, "snow": [0] * 24})
        return out
    return fake_forecast


def run(load_lb, route0_wind=50):
    routes = [fake_route(0, 500, 480), fake_route(1, 520, 520)]
    with patch("planner.services.trip.geocode", return_value=PLACE), \
         patch("planner.services.trip.get_routes", return_value=routes), \
         patch("planner.services.trip.get_hourly_forecast", side_effect=make_forecast(route0_wind)):
        return plan_trip("A", "B", DEPART, load_lb, 50)


def test_heavy_load_avoids_no_travel_route_even_if_slower():
    result = run(42_000)
    windy = result["routes"][0]["summary"]["miles_by_level"]
    assert windy["No Travel"] > 0
    assert result["recommended_route_id"] == 1


def test_light_load_in_same_wind_is_severe_not_no_travel():
    result = run(20_000)
    windy = result["routes"][0]["summary"]["miles_by_level"]
    assert windy["No Travel"] == 0
    assert windy["Severe"] > 0
    assert result["recommended_route_id"] == 1


def test_calm_weather_picks_the_fastest_route():
    result = run(42_000, route0_wind=5)
    assert result["recommended_route_id"] == 0
    assert result["explanation"].startswith("Fastest route")


def test_heatmap_has_49_hours_per_point():
    result = run(42_000)
    assert len(result["heatmap"]) > 0
    assert all(len(p["risk"]) == 49 for p in result["heatmap"])
    assert any(p["risk"][0] == NO_TRAVEL for p in result["heatmap"])