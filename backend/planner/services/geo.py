import math

EARTH_RADIUS_MI = 3958.8


def haversine_miles(a, b):
    """Straight-line distance between two (lat, lng) points, in miles."""
    lat1, lng1, lat2, lng2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lng2 - lng1) / 2) ** 2
    return 2 * EARTH_RADIUS_MI * math.asin(math.sqrt(h))


def is_same_route(a, b, samples=25, tolerance_miles=3.0):
    """
    True if route `a` follows (almost) the same road as route `b` the whole way.
    We check 25 evenly spaced points on `a` and see if each one is within a few
    miles of some point on `b`.
    """
    pts_a, pts_b = a["points"], b["points"]

    # Compare against at most ~1000 points of route b so it stays fast.
    # Short or sparse routes get stride 1, so no points are skipped.
    stride = max(1, len(pts_b) // 1000)
    coarse_b = pts_b[::stride] + [pts_b[-1]]

    for i in range(samples):
        p = pts_a[int(i * (len(pts_a) - 1) / (samples - 1))]
        if min(haversine_miles(p, q) for q in coarse_b) > tolerance_miles:
            return False
    return True