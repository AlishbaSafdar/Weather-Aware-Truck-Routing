# Weather-Aware Truck Routing

A web app that helps a truck driver pick the safest route for a trip, not just the fastest one. You enter an origin, a destination, a departure time and your load weight. The app gets route options, checks the forecast along each one at the time the truck will actually be there, scores the risk using the rules from the brief, and recommends the best route.

- **Live app:** https://weather-aware-truck-routing-nine-inky.vercel.app/
- **API:** https://truck-routing-api-ten.vercel.app/api/ping/
- **Walkthrough video (Google Drive):** https://drive.google.com/file/d/1SGOrvH459Fk7j58kyiZ5qDaSikyU_a_t/view?usp=sharing

> The app runs on free hosting. After a quiet period the first request can take a few extra seconds to wake up, so please give it a moment.

![Screenshot](docs\Screenshot2026-12-13191550.png)

## What it does

- Takes an origin, destination, departure date/time and load weight.
- Gets up to 3 driving routes from Mapbox Directions.
- Drops a checkpoint every 10, 25 or 50 miles (your choice, default 25) and works out the truck's ETA at each one.
- Fetches the hourly forecast from Open-Meteo for every checkpoint and uses the hour closest to the ETA.
- Classifies each checkpoint as Low, Moderate, High, Severe or No Travel, including the load-weight rules.
- Ranks the routes, recommends one, and explains why in one sentence.
- Shows everything on a map: all routes coloured by risk, checkpoint dots with popups (ETA, wind, rain, snow), route labels and a legend.
- Shows a weather heatmap along the trip corridor with a 0-48 hour slider and a play button.

## How the logic works

### Risk thresholds

| Condition | Low | Moderate | High | Severe | No Travel |
|---|---|---|---|---|---|
| Wind | < 25 mph | 25-34 | 35-44 | 45-54 | >= 55 mph |
| Rain | < 0.10 in/hr | 0.10-0.25 | 0.25-0.50 | 0.50-1.00 | > 1.00 |
| Snow | < 0.5 in/hr | 0.5-1.0 | 1.0-2.0 | 2.0-3.0 | > 3.0 |

The brief's table has touching edges, so I made one clear rule: **the lower bound belongs to the higher level** (wind of exactly 35 mph is High, rain of exactly 0.25 is High). The only exception follows the brief's own wording: rain and snow are No Travel only when *strictly above* 1.00 and 3.0, so exactly 1.00 in/hr is Severe.

### Load rules

- Wind >= 55 mph is No Travel for any load.
- Wind 45-54 mph with a load over 30,000 lb is No Travel.
- Wind 35-44 mph with a load over 40,000 lb is Severe.

A checkpoint's final level is the worst of its wind, rain and snow levels after the load rules are applied. The reason for a load-rule upgrade is shown in the checkpoint's tooltip.

### Picking the best route

Each checkpoint stands for the stretch of road until the next checkpoint. Adding those stretches up gives "miles at each risk level" for a route. Routes are compared in this order:

1. Fewest **No Travel** miles (my addition, see assumptions)
2. Fewest **Severe** miles
3. Fewest **High** miles
4. Lowest **average risk** (mile-weighted, 0 to 4)
5. Shortest **travel time**

If everything is equal, the faster route wins, and the explanation says so.

### ETAs

Mapbox gives the distance and duration of every small piece of the route. To find a checkpoint at mile N, the code walks along those pieces, adds up the driving time before it, and interpolates inside the last piece. The ETA is the departure time plus that driving time. This is more accurate than splitting the total time evenly, because highways and city streets have different speeds.

### Heatmap and slider

The backend sends risk levels for about every 25 miles along the corridor, for each of the 49 hours (0-48) after departure. The slider only changes which hour the map colours by, using a Mapbox style expression, so there are **no network calls and no data rebuilds** while you drag it. I drew coloured, blurred circles instead of Mapbox's built-in density heatmap, because density shows how many points are close together, not how severe the weather is.

## Project structure

```
backend/                      Django + Django REST Framework
  config/                     settings, urls
  planner/
    views.py serializers.py   thin API layer (validation and error handling)
    services/
      geocoding.py            place name -> coordinates (Mapbox)
      routing.py              up to 3 routes (Mapbox), duplicate detection
      sampling.py             checkpoints + ETAs along a route
      weather.py              batched Open-Meteo requests + short cache
      risk.py                 thresholds and load rules (pure functions)
      recommend.py            route summary and ranking (pure functions)
      heatmap.py              48-hour risk per corridor point
      trip.py                 ties everything together
      geo.py                  distance helper, same-route check
    tests/                    pytest suite
frontend/                     React + TypeScript (Vite) + Mapbox GL JS
  src/
    api.ts                    the one place that calls the backend
    components/               PlanForm, MapView, RouteCard, CheckpointTable, ForecastSlider, RiskBadge
    utils/                    polyline decoding, map data building, formatting, risk colours
```

The risk and ranking code is plain functions with no network calls, which is why it's easy to test.

## API

`POST /api/plan/`

```json
{
  "origin": "Dallas, TX",
  "destination": "Denver, CO",
  "departure_time": "2026-12-15T14:00:00Z",
  "load_weight_lb": 42000,
  "interval_miles": 25
}
```

The response contains `routes` (distance, duration, arrival, summary and checkpoints with weather and risk), `recommended_route_id`, `explanation`, `heatmap` and `warnings`. Invalid input returns a readable error message.

## Run it locally

You need Python 3.12+, Node 20+, and a free [Mapbox](https://www.mapbox.com/) public token. Open-Meteo needs no key.

**Backend**

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate     Mac/Linux: source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env        # then fill in MAPBOX_TOKEN and set DEBUG=1
python manage.py runserver
```

**Frontend**

```bash
cd frontend
npm install
cp .env.example .env        # then fill in VITE_MAPBOX_TOKEN
npm run dev
```

Open http://localhost:5173.

| Backend variable | Meaning |
|---|---|
| `MAPBOX_TOKEN` | Mapbox public token (server-side geocoding and directions) |
| `DEBUG` | `1` for local development; leave unset in production |
| `SECRET_KEY` | Required in production |
| `ALLOWED_HOSTS` | Extra allowed hosts, comma separated (production uses `.vercel.app`) |
| `CORS_ALLOWED_ORIGINS` | Frontend origins allowed to call the API, comma separated |

| Frontend variable | Meaning |
|---|---|
| `VITE_MAPBOX_TOKEN` | Mapbox public token for the map |
| `VITE_API_URL` | Backend address (default `http://localhost:8000`) |

## Tests

```bash
cd backend
python -m pytest
```

They cover the risk thresholds and edge values, the load rules, checkpoint and ETA maths, route ranking and tie-breaks, duplicate-route detection, and an end-to-end test with forced weather (a windy route versus a calm one) that checks the recommendation and the heatmap.

## Deployment

Two Vercel projects from this one repo: `backend` (Django, detected automatically; `vercel.json` raises the function time limit to 60 seconds) and `frontend` (Vite). The backend allows the frontend's address through `CORS_ALLOWED_ORIGINS`.

## Decisions and assumptions

- **No Travel miles are compared first.** The brief lists Severe first, but a route you can't legally or safely drive shouldn't win just because it has fewer Severe miles.
- **Wind means sustained wind** (10 m, mph), not gusts. Gusts would be stricter, but the brief doesn't say.
- **Snow rate** is Open-Meteo's hourly snowfall in inches, and **rain rate** is hourly rain in inches.
- **Forecast hour:** the hour nearest to the ETA. All times are handled in UTC in the backend and shown in the viewer's local time zone with the zone name.
- **Hour 0 of the slider is the departure hour.**
- **Locations are US only** (the thresholds are in US units).
- **Departure** must be no more than an hour in the past and no more than 10 days ahead (forecast range).
- **Three routes:** Mapbox sometimes returns fewer. In that case the backend asks again while avoiding tolls, then motorways, and only keeps routes that are really different. If it still can't find 3, the app says so instead of faking one.

## Limitations and what I'd do next

- Routing uses the regular driving profile, so it doesn't know about truck restrictions such as height or weight limits.
- Weather models smooth out local effects like mountain-pass winds, so real conditions can be worse than the forecast.
- On free serverless hosting the in-memory cache doesn't persist, so most requests fetch fresh weather and take a few seconds.
- Next: address autocomplete, showing times in the origin's local time zone, a gust-aware option, rate limiting, and a shared cache (e.g. Redis).