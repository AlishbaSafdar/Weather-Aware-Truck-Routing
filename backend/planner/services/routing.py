import polyline
import requests
from django.conf import settings

DIRECTIONS_URL = "https://api.mapbox.com/directions/v5/mapbox/driving/{coords}"
METERS_PER_MILE = 1609.344


class RoutingError(Exception):
    pass


def get_routes(origin: dict, destination: dict, max_routes: int = 3) -> list[dict]:
    coords = f"{origin['lng']},{origin['lat']};{destination['lng']},{destination['lat']}"
    resp = requests.get(
        DIRECTIONS_URL.format(coords=coords),
        params={
            "alternatives": "true",
            "geometries": "polyline6",
            "overview": "full",
            "annotations": "distance,duration",
            "access_token": settings.MAPBOX_TOKEN,
        },
        timeout=20,
    )
    if resp.status_code != 200:
        raise RoutingError(f"Mapbox directions failed (status {resp.status_code})")

    routes = []
    for i, r in enumerate(resp.json().get("routes", [])[:max_routes]):
        points = polyline.decode(r["geometry"], 6)  # list of (lat, lng)
        ann = r["legs"][0]["annotation"]
        routes.append({
            "id": i,
            "polyline": r["geometry"],
            "distance_mi": r["distance"] / METERS_PER_MILE,
            "duration_min": r["duration"] / 60,
            "points": points,
            "segment_miles": [d / METERS_PER_MILE for d in ann["distance"]],
            "segment_seconds": ann["duration"],
        })
    return routes