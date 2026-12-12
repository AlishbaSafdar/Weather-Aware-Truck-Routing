import type { PlanRequest, PlanResponse } from "./types";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {}

export async function planTrip(req: PlanRequest, signal?: AbortSignal): Promise<PlanResponse> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/plan/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
      signal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError("Can't reach the server. Is the backend running?");
  }

  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(extractMessage(data) ?? `Server error (${res.status})`);
  }
  return data as PlanResponse;
}

// Turns the backend's error JSON into one readable sentence.
function extractMessage(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (typeof d.error === "string") return d.error;

  // Django validation errors look like { "load_weight_lb": ["Ensure this value..."] }
  const parts = Object.entries(d).map(
    ([field, msgs]) => `${field}: ${Array.isArray(msgs) ? msgs.join(" ") : String(msgs)}`,
  );
  return parts.length ? parts.join(" · ") : null;
}