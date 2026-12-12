import { useEffect, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { MAX_FORECAST_HOUR, hourLabel } from "../utils/format";

interface Props {
  departureIso: string;
  hour: number;
  onHourChange: Dispatch<SetStateAction<number>>;
  showHeat: boolean;
  onShowHeatChange: (show: boolean) => void;
}

export default function ForecastSlider({ departureIso, hour, onHourChange, showHeat, onShowHeatChange }: Props) {
  const [playing, setPlaying] = useState(false);

  // While playing, move forward one hour every half second, then loop back to 0
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      onHourChange((h) => (h >= MAX_FORECAST_HOUR ? 0 : h + 1));
    }, 500);
    return () => window.clearInterval(timer);
  }, [playing, onHourChange]);

  return (
    <div className="timeline">
      <div className="timeline-top">
        <label className="toggle">
          <input type="checkbox" checked={showHeat} onChange={(e) => onShowHeatChange(e.target.checked)} />
          Weather heatmap
        </label>
        <strong>{hourLabel(departureIso, hour)}</strong>
      </div>

      <div className="timeline-row">
        <button
          type="button"
          className="play"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? "❚❚" : "▶"}
        </button>
        <input
          type="range"
          min={0}
          max={MAX_FORECAST_HOUR}
          step={1}
          value={hour}
          aria-label="Forecast hour"
          onChange={(e) => {
            setPlaying(false);
            onHourChange(Number(e.target.value));
          }}
        />
        <span className="hour">+{hour}h</span>
      </div>
      <small>Hour 0 is the departure hour. The glow shows forecast risk for your load at each point.</small>
    </div>
  );
}