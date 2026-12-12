import type { Feature, FeatureCollection, LineString, Point } from "geojson";
import type { PlanResponse } from "../types";
import { routeLabel } from "./format";
import { decodePolyline6 } from "./polyline";

type Coord = [number, number];

export interface MapGeo {
  segments: FeatureCollection<LineString>;
  labels: FeatureCollection<LineString>;
  checkpoints: FeatureCollection<Point>;
  heat: FeatureCollection<Point>;
  bounds: [Coord, Coord]; // [[west, south], [east, north]]
}

export function buildMapGeo(result: PlanResponse): MapGeo {
  const segments: Feature<LineString>[] = [];
  const labels: Feature<LineString>[] = [];
  const checkpoints: Feature<Point>[] = [];
  const heat: Feature<Point>[] = [];

  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;

  for (const route of result.routes) {
    const coords = decodePolyline6(route.polyline);

    for (const [lng, lat] of coords) {
      if (lng < west) west = lng;
      if (lng > east) east = lng;
      if (lat < south) south = lat;
      if (lat > north) north = lat;
    }

    // One line per route, only used to place the "Route A" text
    labels.push({
      type: "Feature",
      properties: { label: routeLabel(route.id) },
      geometry: { type: "LineString", coordinates: coords },
    });

    // Cut the route into stretches between checkpoints, colored by risk
    const cps = route.checkpoints;
    for (let i = 0; i < cps.length - 1; i++) {
      const a = cps[i];
      const b = cps[i + 1];
      segments.push({
        type: "Feature",
        properties: { routeId: route.id, level: a.risk.level },
        geometry: {
          type: "LineString",
          coordinates: [
            [a.lng, a.lat],
            ...coords.slice(a.point_index + 1, b.point_index + 1),
            [b.lng, b.lat],
          ],
        },
      });
    }

    // The dots
    for (const cp of cps) {
      checkpoints.push({
        type: "Feature",
        properties: {
          routeId: route.id,
          level: cp.risk.level,
          risk: cp.risk.name,
          reasons: cp.risk.reasons.join("; "),
          mile: cp.mile,
          eta: cp.eta,
          wind: cp.weather.wind,
          rain: cp.weather.rain,
          snow: cp.weather.snow,
        },
        geometry: { type: "Point", coordinates: [cp.lng, cp.lat] },
      });
    }
  }

    // Weather heat points: one property per forecast hour ("r0" ... "r48"), value = risk level 0-4
  for (const p of result.heatmap) {
    heat.push({
      type: "Feature",
      properties: Object.fromEntries(p.risk.map((level, hour) => [`r${hour}`, level])),
      geometry: { type: "Point", coordinates: [p.lng, p.lat] },
    });
  }

  return {
    segments: { type: "FeatureCollection", features: segments },
    labels: { type: "FeatureCollection", features: labels },
    checkpoints: { type: "FeatureCollection", features: checkpoints },
    heat: { type: "FeatureCollection", features: heat },
    bounds: [
      [west, south],
      [east, north],
    ],
  };
}