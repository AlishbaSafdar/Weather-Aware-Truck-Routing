import { lazy, Suspense, useRef, useState } from "react";
import { ApiError, planTrip } from "./api";
import type { PlanRequest, PlanResponse } from "./types";
import { routeLabel } from "./utils/format";
import PlanForm from "./components/PlanForm";
import RouteCard from "./components/RouteCard";
import CheckpointTable from "./components/CheckpointTable";
import ForecastSlider from "./components/ForecastSlider";

const MapView = lazy(() => import("./components/MapView"));

export default function App() {
  const [result, setResult] = useState<PlanResponse | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hour, setHour] = useState(0);
  const [showHeat, setShowHeat] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  async function handlePlan(req: PlanRequest) {
    abortRef.current?.abort(); // cancel an older request still in flight
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const data = await planTrip(req, controller.signal);
      setResult(data);
      setSelectedId(data.recommended_route_id);
      setHour(0);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  }

  const selected = result?.routes.find((r) => r.id === selectedId) ?? null;

  return (
    <div className="app">
      <aside className="sidebar">
        <header>
          <h1>Weather-Aware Truck Routing</h1>
          <p className="subtitle">Pick the safest route for your load, not just the fastest.</p>
        </header>

        <PlanForm loading={loading} onSubmit={handlePlan} />

        {error && <div className="error">{error}</div>}
        {loading && <p className="subtitle">Checking routes and weather… this can take a few seconds.</p>}

        {result && (
          <>
            <div className="banner">
              <strong>Recommended: {routeLabel(result.recommended_route_id)}</strong>
              <div>{result.explanation}</div>
            </div>
            {result.warnings.map((w) => (
              <div className="warning" key={w}>{w}</div>
            ))}

            <div className="cards">
              {result.routes.map((route) => (
                <RouteCard
                  key={route.id}
                  route={route}
                  recommended={route.id === result.recommended_route_id}
                  selected={route.id === selectedId}
                  onSelect={() => setSelectedId(route.id)}
                />
              ))}
            </div>

            {selected && (
              <section>
                <h2>Checkpoints: {routeLabel(selected.id)}</h2>
                <CheckpointTable checkpoints={selected.checkpoints} />
              </section>
            )}
          </>
        )}
      </aside>

      <main className="map-area">
        <Suspense fallback={<div className="map-placeholder">Loading map…</div>}>
          <MapView
            result={result}
            selectedId={selectedId}
            onSelect={setSelectedId}
            hour={hour}
            showHeat={showHeat}
          />
        </Suspense>
        {result && (
          <ForecastSlider
            departureIso={result.departure_time}
            hour={hour}
            onHourChange={setHour}
            showHeat={showHeat}
            onShowHeatChange={setShowHeat}
          />
        )}
      </main>
    </div>
  );
}