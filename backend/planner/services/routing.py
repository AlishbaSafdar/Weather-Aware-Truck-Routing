import polyline
import requests
from django.conf import settings

from .geo import is_same_route

DIRECTIONS_URL = "https://api.mapbox.com/directions/v5/mapbox/driving/{coords}"
METERS_PER_MILE = 1609.344
# If Mapbox gives fewer than 3 routes, ask again while avoiding these road types
EXCLUDE_FALLBACKS = ["toll", "motorway"]


class RoutingError(Exception):
    pass


def _request(coords, exclude=None):
    params = {
        "alternatives": "true",
        "geometries": "polyline6",
        "overview": "full",
        "annotations": "distance,duration",
        "access_token": settings.MAPBOX_TOKEN,
    }
    if exclude:
        params["exclude"] = exclude
    resp = requests.get(DIRECTIONS_URL.format(coords=coords), params=params, timeout=20)
    if resp.status_code != 200:
        raise RoutingError(f"Mapbox directions failed (status {resp.status_code})")
    return resp.json().get("routes", [])


def _parse(r):
    ann = r["legs"][0]["annotation"]
    return {
        "distance_mi": r["distance"] / METERS_PER_MILE,
        "duration_min": r["duration"] / 60,
        "polyline": r["geometry"],
        "points": polyline.decode(r["geometry"], 6),  # list of (lat, lng)
        "segment_miles": [d / METERS_PER_MILE for d in ann["distance"]],
        "segment_seconds": ann["duration"],
    }


def get_routes(origin, destination, max_routes=3):
    coords = f"{origin['lng']},{origin['lat']};{destination['lng']},{destination['lat']}"

    found = [_parse(r) for r in _request(coords)]

    # Not enough different routes? Try again while avoiding some road types.
    for exclude in EXCLUDE_FALLBACKS:
        if len(found) >= max_routes:
            break
        try:
            candidates = _request(coords, exclude)
        except RoutingError:
            continue  # this option isn't possible here, try the next one
        for r in candidates:
            route = _parse(r)
            if not any(is_same_route(route, other) for other in found):
                found.append(route)
                if len(found) >= max_routes:
                    break

    found = found[:max_routes]
    for i, route in enumerate(found):
        route["id"] = i
    return found