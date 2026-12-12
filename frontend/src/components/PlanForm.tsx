import { useState } from "react";
import type { FormEvent } from "react";
import type { PlanRequest } from "../types";

interface Props {
  loading: boolean;
  onSubmit: (req: PlanRequest) => void;
}

// "now + 1 hour, rounded down to the hour", in the format <input type="datetime-local"> wants
function defaultDeparture(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

export default function PlanForm({ loading, onSubmit }: Props) {
  const [origin, setOrigin] = useState("Dallas, TX");
  const [destination, setDestination] = useState("Denver, CO");
  const [departure, setDeparture] = useState(defaultDeparture);
  const [weight, setWeight] = useState("42000");
  const [intervalMiles, setIntervalMiles] = useState<10 | 25 | 50>(25);
  const [formError, setFormError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const load = Number(weight);

    if (!origin.trim() || !destination.trim()) {
      return setFormError("Please enter both an origin and a destination.");
    }
    if (!departure) {
      return setFormError("Please choose a departure date and time.");
    }
    if (!Number.isFinite(load) || load < 0 || load > 100_000) {
      return setFormError("Load weight must be between 0 and 100,000 lb.");
    }

    setFormError(null);
    onSubmit({
      origin: origin.trim(),
      destination: destination.trim(),
      departure_time: new Date(departure).toISOString(),
      load_weight_lb: load,
      interval_miles: intervalMiles,
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      <label>
        Origin
        <input value={origin} onChange={(e) => setOrigin(e.target.value)} placeholder="City, State" />
      </label>
      <label>
        Destination
        <input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="City, State" />
      </label>
      <label>
        Departure (your local time)
        <input type="datetime-local" value={departure} onChange={(e) => setDeparture(e.target.value)} />
      </label>
      <div className="row">
        <label>
          Load weight (lb)
          <input type="number" min={0} max={100000} step={500} value={weight} onChange={(e) => setWeight(e.target.value)} />
        </label>
        <label>
          Weather check every
          <select value={intervalMiles} onChange={(e) => setIntervalMiles(Number(e.target.value) as 10 | 25 | 50)}>
            <option value={10}>10 miles</option>
            <option value={25}>25 miles</option>
            <option value={50}>50 miles</option>
          </select>
        </label>
      </div>
      {formError && <div className="error">{formError}</div>}
      <button className="primary" type="submit" disabled={loading}>
        {loading ? "Planning…" : "Plan trip"}
      </button>
    </form>
  );
}