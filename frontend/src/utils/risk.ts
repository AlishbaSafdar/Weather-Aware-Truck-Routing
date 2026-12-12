import type { RiskName } from "../types";

export const RISK_NAMES: RiskName[] = ["Low", "Moderate", "High", "Severe", "No Travel"];

// green, yellow, orange, red, purple
export const RISK_COLORS = ["#2e9e5b", "#e6c229", "#f08a24", "#d93636", "#7a1fa2"];

export function riskColor(level: number): string {
  return RISK_COLORS[Math.max(0, Math.min(RISK_COLORS.length - 1, Math.round(level)))];
}