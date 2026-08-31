/**
 * The backend stores and returns all timestamps in UTC, but FastAPI's
 * default JSON serialization omits the "Z" suffix that marks a string as
 * UTC. Without it, JavaScript's Date() wrongly assumes the string is
 * already in the browser's local timezone -- causing the raw UTC value
 * to be displayed unconverted (e.g. showing "9:44 AM" when the real
 * local time is "2:44 PM" in a UTC+5 timezone). This function forces
 * correct UTC interpretation before converting to the viewer's local time.
 */
export function formatLocalTime(iso: string): string {
  const utcIso = iso.endsWith("Z") ? iso : iso + "Z";
  return new Date(utcIso).toLocaleString();
}

export function timeAgoLocal(iso: string): string {
  const utcIso = iso.endsWith("Z") ? iso : iso + "Z";
  const diffMs = Date.now() - new Date(utcIso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(utcIso).toLocaleDateString();
}
