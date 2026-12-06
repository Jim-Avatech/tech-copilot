/** Local calendar date, so "today" matches the phone and not UTC. */
export function localDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function formatWindow(start: string, end: string): string {
  const fmt = (value: string) => {
    const [hour, minute] = value.split(":").map(Number);
    const sample = new Date();
    sample.setHours(hour || 0, minute || 0, 0, 0);
    return sample.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  };
  return `${fmt(start)} – ${fmt(end)}`;
}

export function formatDayLabel(isoDate: string, today = localDate(new Date())): string {
  if (isoDate === today) return "Today";
  const tomorrow = localDate(addDays(new Date(), 1));
  if (isoDate === tomorrow) return "Tomorrow";
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(year || 1970, (month || 1) - 1, day || 1);
  return date.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
}
