export type RiskName = "Low" | "Moderate" | "High" | "Severe" | "No Travel";

export interface Place {
  name: string;
  lat: number;
  lng: number;
}

export interface Weather {
  time: string;
  wind: number; // mph
  rain: number; // in/hr
  snow: number; // in/hr
}

export interface Risk {
  level: number; // 0 = Low ... 4 = No Travel
  name: RiskName;
  wind: number;
  rain: number;
  snow: number;
  reasons: string[];
}

export interface Checkpoint {
  index: number;
  mile: number;
  lat: number;
  lng: number;
  eta: string;
  point_index: number;
  span_miles: number;
  weather: Weather;
  risk: Risk;
}

export interface RouteSummary {
  miles_by_level: Record<RiskName, number>;
  avg_risk: number;
  worst_level: RiskName;
}

export interface RouteOption {
  id: number;
  distance_mi: number;
  duration_min: number;
  arrival: string;
  polyline: string;
  summary: RouteSummary;
  checkpoints: Checkpoint[];
}

export interface HeatPoint {
  lat: number;
  lng: number;
  risk: number[]; // 49 values, one per hour (0-48) after departure
}

export interface PlanRequest {
  origin: string;
  destination: string;
  departure_time: string; // ISO string
  load_weight_lb: number;
  interval_miles: 10 | 25 | 50;
}

export interface PlanResponse {
  origin: Place;
  destination: Place;
  departure_time: string;
  load_weight_lb: number;
  interval_miles: number;
  routes: RouteOption[];
  recommended_route_id: number;
  explanation: string;
  heatmap: HeatPoint[];
  warnings: string[];
}