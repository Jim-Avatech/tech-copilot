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

function clock(value: string): { text: string; meridiem: "AM" | "PM" } {
  const [hour, minute] = value.split(":").map(Number);
  const h = hour || 0;
  const meridiem = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 || 12;
  const min = String(minute || 0).padStart(2, "0");
  return { text: `${hour12}:${min}`, meridiem };
}

/** 13:00 → 1:00 PM */
export function formatTime(value: string): string {
  const { text, meridiem } = clock(value);
  return `${text} ${meridiem}`;
}

/** Compact window. Shared meridiem is written once: 8:00–10:00 AM. */
export function formatSpan(start: string, end: string): string {
  const open = clock(start);
  const close = clock(end);
  if (open.meridiem === close.meridiem) return `${open.text}–${close.text} ${open.meridiem}`;
  return `${open.text} ${open.meridiem}–${close.text} ${close.meridiem}`;
}

export function formatWindow(start: string, end: string): string {
  return formatSpan(start, end);
}

/** Sun, Dec 20 · 8:00–10:00 AM */
export function formatVisit(isoDate: string, start: string, end: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(year || 1970, (month || 1) - 1, day || 1);
  const dayLabel = date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  return `${dayLabel} · ${formatSpan(start, end)}`;
}

export function formatDayLabel(isoDate: string, today = localDate(new Date())): string {
  if (isoDate === today) return "Today";
  const tomorrow = localDate(addDays(new Date(), 1));
  if (isoDate === tomorrow) return "Tomorrow";
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(year || 1970, (month || 1) - 1, day || 1);
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}
