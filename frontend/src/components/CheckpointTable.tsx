import type { Checkpoint } from "../types";
import { formatTime } from "../utils/format";
import RiskBadge from "./RiskBadge";

export default function CheckpointTable({ checkpoints }: { checkpoints: Checkpoint[] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Mile</th>
            <th>ETA</th>
            <th>Wind</th>
            <th>Rain</th>
            <th>Snow</th>
            <th>Risk</th>
          </tr>
        </thead>
        <tbody>
          {checkpoints.map((cp) => (
            <tr key={cp.index}>
              <td>{cp.mile.toFixed(0)}</td>
              <td>{formatTime(cp.eta)}</td>
              <td>{cp.weather.wind.toFixed(0)} mph</td>
              <td>{cp.weather.rain.toFixed(2)} in/h</td>
              <td>{cp.weather.snow.toFixed(2)} in/h</td>
              <td>
                <RiskBadge level={cp.risk.level} name={cp.risk.name} title={cp.risk.reasons.join("; ")} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}