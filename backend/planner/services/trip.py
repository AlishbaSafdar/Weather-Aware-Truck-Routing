from datetime import timedelta

from .geocoding import geocode
from .heatmap import build_heatmap, corridor_points
from .recommend import explain, pick_best, summarize_route
from .risk import assess
from .routing import RoutingError, get_routes
from .sampling import build_checkpoints
from .weather import get_hourly_forecast, weather_at


def _iso(dt):
    return dt.replace(microsecond=0).isoformat()


def _checkpoint_json(cp):
    return {
        "index": cp["index"],
        "mile": round(cp["mile"], 1),
        "lat": round(cp["lat"], 5),
        "lng": round(cp["lng"], 5),
        "eta": _iso(cp["eta"]),
        "point_index": cp["point_index"],
        "span_miles": round(cp["span_miles"], 1),
        "weather": cp["weather"],
        "risk": cp["risk"],
    }


def plan_trip(origin_text, destination_text, departure, load_lb, interval_miles):
    origin = geocode(origin_text)
    destination = geocode(destination_text)

    routes = get_routes(origin, destination)
    if not routes:
        raise RoutingError("No drivable route found between those places")

    # 1. Checkpoints (with ETAs) for every route
    for route in routes:
        route["checkpoints"] = build_checkpoints(route, departure, interval_miles)

    # 2. One batched weather request for all checkpoints of all routes
    all_cps = [cp for r in routes for cp in r["checkpoints"]]
    latest_eta = max(cp["eta"] for cp in all_cps)
    end = max(latest_eta, departure + timedelta(hours=48))
    start_date, end_date = departure.date().isoformat(), end.date().isoformat()
    forecasts = get_hourly_forecast(
        [(cp["lat"], cp["lng"]) for cp in all_cps], start_date, end_date
    )

    # 3. Weather at arrival time -> risk, for each checkpoint
    for cp, forecast in zip(all_cps, forecasts):
        w = weather_at(forecast, cp["eta"])
        risk = assess(w["wind"], w["rain"], w["snow"], load_lb)
        cp["weather"] = w
        cp["risk"] = {
            "level": risk.level,
            "name": risk.name,
            "wind": risk.wind,
            "rain": risk.rain,
            "snow": risk.snow,
            "reasons": risk.reasons,
        }

    # 4. Heatmap: risk for each of the next 48 hours along the corridor
    hm_points = corridor_points(routes, departure)
    hm_forecasts = get_hourly_forecast(hm_points, start_date, end_date)
    heatmap = build_heatmap(hm_points, hm_forecasts, departure, load_lb)

    # 5. Summaries and the recommendation
    results = []
    for route in routes:
        results.append({
            "id": route["id"],
            "distance_mi": round(route["distance_mi"], 1),
            "duration_min": round(route["duration_min"]),
            "arrival": _iso(departure + timedelta(minutes=route["duration_min"])),
            "polyline": route["polyline"],
            "summary": summarize_route(route["checkpoints"]),
            "checkpoints": [_checkpoint_json(cp) for cp in route["checkpoints"]],
        })

    best_idx = pick_best(results)
    warnings = []
    if len(results) < 3:
        warnings.append(f"The routing service returned only {len(results)} distinct route(s).")

    return {
        "origin": origin,
        "destination": destination,
        "departure_time": _iso(departure),
        "load_weight_lb": load_lb,
        "interval_miles": interval_miles,
        "routes": results,
        "recommended_route_id": results[best_idx]["id"],
        "explanation": explain(results, best_idx),
        "heatmap": heatmap,
        "warnings": warnings,
    }