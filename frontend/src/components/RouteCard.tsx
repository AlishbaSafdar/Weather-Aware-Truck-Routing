import type { KeyboardEvent } from "react";
import type { RouteOption } from "../types";
import { RISK_NAMES, riskColor } from "../utils/risk";
import { formatDuration, formatTime } from "../utils/format";
import RiskBadge from "./RiskBadge";

interface Props {
  route: RouteOption;
  recommended: boolean;
  selected: boolean;
  onSelect: () => void;
}

export default function RouteCard({ route, recommended, selected, onSelect }: Props) {
  const label = `Route ${String.fromCharCode(65 + route.id)}`; // 0 -> A, 1 -> B, 2 -> C
  const miles = route.summary.miles_by_level;
  const total = RISK_NAMES.reduce((sum, name) => sum + miles[name], 0) || 1;
  const worst = RISK_NAMES.indexOf(route.summary.worst_level);

  function handleKey(e: KeyboardEvent) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect();
    }
  }

  return (
    <div
      role="button"
      tabIndex={0}
      className={`card ${selected ? "selected" : ""}`}
      onClick={onSelect}
      onKeyDown={handleKey}
    >
      <div className="card-head">
        <strong>{label}</strong>
        {recommended && <span className="recommended">★ Recommended</span>}
        <RiskBadge level={worst} name={`Worst: ${route.summary.worst_level}`} />
      </div>

      <div className="card-stats">
        <span>{route.distance_mi.toFixed(0)} mi</span>
        <span>{formatDuration(route.duration_min)}</span>
        <span>Arrive {formatTime(route.arrival)}</span>
      </div>

      <div className="risk-bar" title="Share of the route at each risk level">
        {RISK_NAMES.map(
          (name, level) =>
            miles[name] > 0 && (
              <div key={name} style={{ width: `${(miles[name] / total) * 100}%`, background: riskColor(level) }} />
            ),
        )}
      </div>

      <div className="card-miles">
        {RISK_NAMES.map((name) => miles[name] > 0 && <span key={name}>{name}: {miles[name].toFixed(0)} mi</span>)}
      </div>
      <div className="card-avg">Average risk {route.summary.avg_risk.toFixed(2)} / 4</div>
    </div>
  );
}