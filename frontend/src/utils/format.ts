export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

// ETAs come from the backend in UTC. We show them in the viewer's time zone
// and print the zone name (e.g. "PKT") so there is no confusion.
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleString([], {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

export function routeLabel(id: number): string {
  return `Route ${String.fromCharCode(65 + id)}`; // 0 -> Route A
}