from datetime import datetime, timedelta, timezone

import requests
from django.core.cache import cache

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
CHUNK_SIZE = 50            # coordinates per request
CACHE_SECONDS = 30 * 60    # reuse forecasts for 30 minutes


class WeatherError(Exception):
    pass


def _cache_key(lat, lng, start_date, end_date):
    return f"wx:{lat:.2f}:{lng:.2f}:{start_date}:{end_date}"


def _fetch(points, start_date, end_date):
    resp = requests.get(
        FORECAST_URL,
        params={
            "latitude": ",".join(f"{lat:.4f}" for lat, _ in points),
            "longitude": ",".join(f"{lng:.4f}" for _, lng in points),
            "hourly": "wind_speed_10m,rain,snowfall",
            "wind_speed_unit": "mph",
            "precipitation_unit": "inch",
            "timezone": "UTC",
            "start_date": start_date,
            "end_date": end_date,
        },
        timeout=20,
    )
    if resp.status_code != 200:
        raise WeatherError(f"Weather service failed (status {resp.status_code}): {resp.text[:200]}")
    data = resp.json()
    # One location -> a dict, many locations -> a list
    return data if isinstance(data, list) else [data]


def get_hourly_forecast(points, start_date, end_date):
    """
    points: list of (lat, lng). Dates are ISO strings like '2026-12-15'.
    Returns a list (same order as points) of
    {"times": [...], "wind": [...], "rain": [...], "snow": [...]}.
    """
    results = [None] * len(points)
    missing = []

    for i, (lat, lng) in enumerate(points):
        cached = cache.get(_cache_key(lat, lng, start_date, end_date))
        if cached:
            results[i] = cached
        else:
            missing.append(i)

    for s in range(0, len(missing), CHUNK_SIZE):
        chunk = missing[s:s + CHUNK_SIZE]
        data = _fetch([points[i] for i in chunk], start_date, end_date)
        for idx, item in zip(chunk, data):
            hourly = item["hourly"]
            forecast = {
                "times": hourly["time"],
                "wind": [v or 0 for v in hourly["wind_speed_10m"]],
                "rain": [v or 0 for v in hourly["rain"]],
                "snow": [v or 0 for v in hourly["snowfall"]],
            }
            results[idx] = forecast
            lat, lng = points[idx]
            cache.set(_cache_key(lat, lng, start_date, end_date), forecast, CACHE_SECONDS)

    return results


def weather_at(forecast, when):
    """Pick the forecast hour closest to `when` (a timezone-aware datetime)."""
    first = datetime.fromisoformat(forecast["times"][0]).replace(tzinfo=timezone.utc)
    hours = (when.astimezone(timezone.utc) - first + timedelta(minutes=30)) // timedelta(hours=1)
    i = max(0, min(len(forecast["times"]) - 1, hours))
    return {
        "time": forecast["times"][i],
        "wind": forecast["wind"][i],
        "rain": forecast["rain"][i],
        "snow": forecast["snow"][i],
    }