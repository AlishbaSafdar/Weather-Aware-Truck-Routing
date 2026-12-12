from datetime import timedelta

from .risk import assess
from .sampling import build_checkpoints
from .weather import weather_at

HEATMAP_INTERVAL_MILES = 25
HOURS = 49  # slider positions 0..48


def corridor_points(routes, departure, interval=HEATMAP_INTERVAL_MILES):
    """
    Points every ~25 miles along every route. Points that almost overlap
    (for example near the start where routes share a road) are merged.
    """
    unique = {}
    for route in routes:
        for cp in build_checkpoints(route, departure, interval):
            key = (round(cp["lat"], 1), round(cp["lng"], 1))
            unique.setdefault(key, (cp["lat"], cp["lng"]))
    return list(unique.values())


def build_heatmap(points, forecasts, departure, load_lb):
    """For every point: the risk level (0-4) for each of the next 48 hours."""
    start = departure.replace(minute=0, second=0, microsecond=0)
    heatmap = []
    for (lat, lng), forecast in zip(points, forecasts):
        levels = []
        for h in range(HOURS):
            w = weather_at(forecast, start + timedelta(hours=h))
            levels.append(assess(w["wind"], w["rain"], w["snow"], load_lb).level)
        heatmap.append({"lat": round(lat, 4), "lng": round(lng, 4), "risk": levels})
    return heatmap