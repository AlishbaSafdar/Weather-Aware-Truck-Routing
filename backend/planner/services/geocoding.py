import requests
from django.conf import settings

GEOCODE_URL = "https://api.mapbox.com/search/geocode/v6/forward"


class GeocodingError(Exception):
    pass


def geocode(query: str) -> dict:
    resp = requests.get(
        GEOCODE_URL,
        params={
            "q": query,
            "limit": 1,
            "country": "us",
            "access_token": settings.MAPBOX_TOKEN,
        },
        timeout=10,
    )
    if resp.status_code != 200:
        raise GeocodingError(f"Mapbox geocoding failed (status {resp.status_code})")

    features = resp.json().get("features", [])
    if not features:
        raise GeocodingError(f"Could not find a place called '{query}'")

    feature = features[0]
    lng, lat = feature["geometry"]["coordinates"]  # Mapbox gives lng first
    props = feature["properties"]
    return {
        "name": props.get("full_address") or props.get("name", query),
        "lat": lat,
        "lng": lng,
    }