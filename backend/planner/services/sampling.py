import math
from datetime import timedelta


def _haversine_miles(a, b):
    """Straight-line distance between two (lat, lng) points, in miles."""
    r = 3958.8
    lat1, lng1, lat2, lng2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lng2 - lng1) / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def _fallback_segments(route):
    """If Mapbox's per-piece data doesn't line up with the points, estimate it."""
    pts = route["points"]
    raw = [_haversine_miles(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
    raw_total = sum(raw) or 1.0
    miles = [m * route["distance_mi"] / raw_total for m in raw]
    secs = [m / route["distance_mi"] * route["duration_min"] * 60 for m in miles]
    return miles, secs


def build_checkpoints(route, departure, interval_miles):
    """
    Walk along the route and drop a checkpoint every `interval_miles`.
    `departure` must be a timezone-aware datetime (we use UTC).
    The first checkpoint is the origin and the last one is the destination.
    """
    points = route["points"]
    miles = route["segment_miles"]
    secs = route["segment_seconds"]
    if len(miles) != len(points) - 1:
        miles, secs = _fallback_segments(route)

    total = sum(miles)

    # Distances (in miles from the start) where we want a checkpoint
    targets = []
    d = 0.0
    while d < total:
        targets.append(d)
        d += interval_miles
    targets.append(total)

    checkpoints = []
    seg = 0                 # which little piece we're in
    seg_start_mi = 0.0      # miles driven before this piece
    seg_start_sec = 0.0     # seconds driven before this piece

    for t in targets:
        while seg < len(miles) - 1 and seg_start_mi + miles[seg] < t:
            seg_start_mi += miles[seg]
            seg_start_sec += secs[seg]
            seg += 1

        frac = 0.0 if miles[seg] == 0 else (t - seg_start_mi) / miles[seg]
        frac = min(1.0, max(0.0, frac))

        lat1, lng1 = points[seg]
        lat2, lng2 = points[seg + 1]
        checkpoints.append({
            "index": len(checkpoints),
            "point_index": seg,
            "mile": t,
            "lat": lat1 + (lat2 - lat1) * frac,
            "lng": lng1 + (lng2 - lng1) * frac,
            "eta": departure + timedelta(seconds=seg_start_sec + secs[seg] * frac),
        })

    # Each checkpoint "covers" the road until the next checkpoint.
    # We'll use this later to count Severe/High miles.
    for i, cp in enumerate(checkpoints):
        nxt = checkpoints[i + 1]["mile"] if i + 1 < len(checkpoints) else cp["mile"]
        cp["span_miles"] = nxt - cp["mile"]

    return checkpoints