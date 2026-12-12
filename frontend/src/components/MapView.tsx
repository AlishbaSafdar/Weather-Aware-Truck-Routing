import { useEffect, useMemo, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import type { FeatureCollection } from "geojson";
import type { Place, PlanResponse } from "../types";
import { formatTime } from "../utils/format";
import { buildMapGeo } from "../utils/mapData";
import { RISK_COLORS, RISK_NAMES } from "../utils/risk";

const TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined;

const EMPTY: FeatureCollection = { type: "FeatureCollection", features: [] };

// "Color by this number": 0 -> green ... 4 -> purple
function colorFor(value: mapboxgl.Expression): mapboxgl.Expression {
  return [
    "match", value,
    0, RISK_COLORS[0],
    1, RISK_COLORS[1],
    2, RISK_COLORS[2],
    3, RISK_COLORS[3],
    4, RISK_COLORS[4],
    "#888888",
  ];
}
const colorByLevel = colorFor(["get", "level"]);

// Heat circles keep roughly the same size on the ground as you zoom (about 25 miles)
const HEAT_RADIUS: mapboxgl.Expression = ["interpolate", ["exponential", 2], ["zoom"], 3, 6, 10, 768];

// Calm hours are faint, dangerous hours are stronger
function heatOpacity(hour: number): mapboxgl.Expression {
  return ["interpolate", ["linear"], ["get", `r${hour}`], 0, 0.3, 4, 0.7];
}

// "Is this feature part of route <id>?"
function isRoute(id: number | null): mapboxgl.Expression {
  return ["==", ["get", "routeId"], id ?? -1];
}

function popupHtml(p: Record<string, unknown>): string {
  const note = p.reasons ? `<div class="popup-note">${String(p.reasons)}</div>` : "";
  return `
    <div class="popup">
      <strong>Mile ${Number(p.mile).toFixed(0)} · ${String(p.risk)}</strong>
      <div>ETA ${formatTime(String(p.eta))}</div>
      <div>Wind ${Number(p.wind).toFixed(0)} mph</div>
      <div>Rain ${Number(p.rain).toFixed(2)} in/h · Snow ${Number(p.snow).toFixed(2)} in/h</div>
      ${note}
    </div>`;
}

interface Props {
  result: PlanResponse | null;
  selectedId: number | null;
  onSelect: (id: number) => void;
  hour: number;
  showHeat: boolean;
}

export default function MapView({ result, selectedId, onSelect, hour, showHeat }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<mapboxgl.Map | null>(null);
  const popupRef = useRef<mapboxgl.Popup | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);

  // Keep the latest onSelect available to map event handlers
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  // Convert the backend data into map data once per search
  const geo = useMemo(() => (result ? buildMapGeo(result) : null), [result]);

  // 1. Create the map once
  useEffect(() => {
    if (!TOKEN || !containerRef.current) return;
    mapboxgl.accessToken = TOKEN;

    const m = new mapboxgl.Map({
      container: containerRef.current,
      style: "mapbox://styles/mapbox/light-v11",
      center: [-98.5, 39.5],
      zoom: 3.4,
    });
    m.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");

    m.on("load", () => {
      m.addSource("heat", { type: "geojson", data: EMPTY });
      m.addSource("segments", { type: "geojson", data: EMPTY });
      m.addSource("labels", { type: "geojson", data: EMPTY });
      m.addSource("checkpoints", { type: "geojson", data: EMPTY });

      // Weather glow first, so it sits underneath the route lines
      m.addLayer({
        id: "heat",
        type: "circle",
        source: "heat",
        paint: {
          "circle-radius": HEAT_RADIUS,
          "circle-blur": 1,
          "circle-color": colorFor(["get", "r0"]),
          "circle-opacity": heatOpacity(0),
        },
      });

      // White outline underneath, so routes stand out from the map (also the click target)
      m.addLayer({
        id: "route-casing",
        type: "line",
        source: "segments",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#ffffff", "line-width": 7, "line-opacity": 0.9 },
      });
      m.addLayer({
        id: "route-line",
        type: "line",
        source: "segments",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": colorByLevel, "line-width": 4, "line-opacity": 0.6 },
      });
      m.addLayer({
        id: "route-labels",
        type: "symbol",
        source: "labels",
        layout: {
          "symbol-placement": "line-center",
          "text-field": ["get", "label"],
          "text-size": 12,
          "text-font": ["DIN Pro Bold", "Arial Unicode MS Bold"],
        },
        paint: { "text-color": "#1d2733", "text-halo-color": "#ffffff", "text-halo-width": 2 },
      });
      m.addLayer({
        id: "checkpoints",
        type: "circle",
        source: "checkpoints",
        filter: isRoute(null), // shows nothing until a route is selected
        paint: {
          "circle-radius": 6,
          "circle-color": colorByLevel,
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2,
        },
      });

      // Click a route line -> select that route (unless a checkpoint dot was clicked)
      m.on("click", "route-casing", (e) => {
        if (m.queryRenderedFeatures(e.point, { layers: ["checkpoints"] }).length > 0) return;
        const id = e.features?.[0]?.properties?.routeId;
        if (typeof id === "number") onSelectRef.current(id);
      });

      // Click a checkpoint -> show details
      m.on("click", "checkpoints", (e) => {
        const f = e.features?.[0];
        if (!f || !f.properties || f.geometry.type !== "Point") return;
        const [lng, lat] = f.geometry.coordinates;
        popupRef.current?.remove();
        popupRef.current = new mapboxgl.Popup({ offset: 12 })
          .setLngLat([lng, lat])
          .setHTML(popupHtml(f.properties))
          .addTo(m);
      });

      for (const layer of ["route-casing", "checkpoints"]) {
        m.on("mouseenter", layer, () => {
          m.getCanvas().style.cursor = "pointer";
        });
        m.on("mouseleave", layer, () => {
          m.getCanvas().style.cursor = "";
        });
      }

      setMap(m); // tells React the map is ready
    });

    return () => m.remove();
  }, []);

  // 2. New search result -> replace the data, add markers, zoom to fit
  useEffect(() => {
    if (!map) return;
    const source = (id: string) => map.getSource(id) as mapboxgl.GeoJSONSource;
    source("heat").setData(geo?.heat ?? EMPTY);
    source("segments").setData(geo?.segments ?? EMPTY);
    source("labels").setData(geo?.labels ?? EMPTY);
    source("checkpoints").setData(geo?.checkpoints ?? EMPTY);

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];
    popupRef.current?.remove();
    if (!result || !geo) return;

    const makeMarker = (place: Place, color: string) =>
      new mapboxgl.Marker({ color })
        .setLngLat([place.lng, place.lat])
        .setPopup(new mapboxgl.Popup({ offset: 24 }).setText(place.name))
        .addTo(map);
    markersRef.current = [makeMarker(result.origin, "#1f6feb"), makeMarker(result.destination, "#1d2733")];

    map.fitBounds(geo.bounds, { padding: 60, duration: 900 });
  }, [map, geo, result]);

  // 3. Selection changed -> only change styles (no data re-upload, so it's instant)
  useEffect(() => {
    if (!map) return;
    const sel = isRoute(selectedId);
    map.setPaintProperty("route-line", "line-width", ["case", sel, 7, 4]);
    map.setPaintProperty("route-line", "line-opacity", ["case", sel, 1, 0.6]);
    map.setPaintProperty("route-casing", "line-width", ["case", sel, 11, 7]);
    // selected route is drawn on top of the others
    map.setLayoutProperty("route-line", "line-sort-key", ["case", sel, 1, 0]);
    map.setLayoutProperty("route-casing", "line-sort-key", ["case", sel, 1, 0]);
    map.setFilter("checkpoints", sel);
    popupRef.current?.remove();
  }, [map, selectedId]);

  // 4. Slider moved (or heatmap toggled) -> point the glow at that hour's values
  useEffect(() => {
    if (!map) return;
    const value: mapboxgl.Expression = ["get", `r${hour}`];
    map.setPaintProperty("heat", "circle-color", colorFor(value));
    map.setPaintProperty("heat", "circle-opacity", heatOpacity(hour));
    map.setLayoutProperty("heat", "circle-sort-key", value); // worst risk drawn on top
    map.setLayoutProperty("heat", "visibility", showHeat ? "visible" : "none");
  }, [map, hour, showHeat]);

  if (!TOKEN) {
    return (
      <div className="map-placeholder">
        Add VITE_MAPBOX_TOKEN to frontend/.env, then restart npm run dev.
      </div>
    );
  }

  return (
    <>
      <div ref={containerRef} className="map" />
      <div className="legend">
        <strong>Risk level</strong>
        {RISK_NAMES.map((name, i) => (
          <div key={name}>
            <span style={{ background: RISK_COLORS[i] }} />
            {name}
          </div>
        ))}
        <small>Thick line = selected route</small>
        <small>Soft glow = weather risk at the chosen hour</small>
      </div>
    </>
  );
} 