from .risk import LEVEL_NAMES


def summarize_route(checkpoints):
    """Add up how many miles fall in each risk level, plus an average risk score."""
    miles_by_level = {name: 0.0 for name in LEVEL_NAMES}
    weighted = 0.0
    total_span = 0.0

    for cp in checkpoints:
        level = cp["risk"]["level"]
        span = cp["span_miles"]
        miles_by_level[LEVEL_NAMES[level]] += span
        weighted += level * span
        total_span += span

    if total_span > 0:
        avg = weighted / total_span
    else:
        avg = sum(cp["risk"]["level"] for cp in checkpoints) / len(checkpoints)

    return {
        "miles_by_level": {k: round(v, 1) for k, v in miles_by_level.items()},
        "avg_risk": round(avg, 2),
        "worst_level": LEVEL_NAMES[max(cp["risk"]["level"] for cp in checkpoints)],
    }


def rank_key(route):
    """Smaller is better. Python compares these values left to right."""
    m = route["summary"]["miles_by_level"]
    return (
        m["No Travel"],               # a route you can't drive loses to everything
        m["Severe"],                  # 1. fewest Severe miles
        m["High"],                    # 2. fewest High miles
        route["summary"]["avg_risk"], # 3. lowest average risk
        route["duration_min"],        # 4. shortest travel time
    )


def pick_best(routes):
    """Return the position (index) of the best route in the list."""
    return min(range(len(routes)), key=lambda i: rank_key(routes[i]))


def explain(routes, best_idx):
    """One sentence saying why this route was picked."""
    best = routes[best_idx]
    fastest = min(routes, key=lambda r: r["duration_min"])
    if best is fastest:
        return "Fastest route, and no other option is safer."

    parts = []
    for label in ("No Travel", "Severe", "High"):
        saved = fastest["summary"]["miles_by_level"][label] - best["summary"]["miles_by_level"][label]
        if saved >= 1:
            parts.append(f"{round(saved)} fewer {label} miles")
    if not parts:
        parts.append("a lower average weather risk")

    extra = round(best["duration_min"] - fastest["duration_min"])
    return f"{', '.join(parts)} than the fastest route, for {extra} extra minutes."