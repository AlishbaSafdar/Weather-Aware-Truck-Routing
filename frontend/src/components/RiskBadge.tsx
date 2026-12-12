import { riskColor } from "../utils/risk";

interface Props {
  level: number;
  name: string;
  title?: string;
}

export default function RiskBadge({ level, name, title }: Props) {
  // dark text on the yellow badge, white text on the others (readability)
  const textColor = level === 1 ? "#222" : "#fff";
  return (
    <span className="badge" title={title} style={{ background: riskColor(level), color: textColor }}>
      {name}
    </span>
  );
}