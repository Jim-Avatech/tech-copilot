import { useState } from "react";
import { addDays, formatDayLabel, formatWindow, localDate } from "../crm/dates";
import { appointmentStatusLabel, formatAddress } from "../crm/labels";
import { jobTypeLabel } from "../logic/format";
import { useSession } from "../session/Session";
import { Button } from "@/components/ui/button";

export function ScheduleScreen() {
  const { db } = useSession();
  const [mode, setMode] = useState<"day" | "week">("week");
  const [cursor, setCursor] = useState(() => new Date());
  const start = localDate(cursor);
  const end = mode === "day" ? start : localDate(addDays(cursor, 6));
  const rows = db.appointments
    .filter((appointment) => appointment.date >= start && appointment.date <= end && appointment.status !== "canceled")
    .sort((a, b) => a.date.localeCompare(b.date) || a.windowStart.localeCompare(b.windowStart));
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = groups.get(row.date) ?? [];
    list.push(row);
    groups.set(row.date, list);
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4" data-testid="schedule-screen">
      <header>
        <p className="text-xs font-medium text-muted-foreground">Book</p>
        <h1 className="text-2xl font-semibold tracking-tight">Schedule</h1>
      </header>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Schedule range">
        <Button type="button" className="h-11" variant={mode === "day" ? "default" : "outline"} onClick={() => setMode("day")}>
          Day
        </Button>
        <Button type="button" className="h-11" variant={mode === "week" ? "default" : "outline"} onClick={() => setMode("week")}>
          Week
        </Button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Button type="button" variant="outline" className="h-11" onClick={() => setCursor(addDays(cursor, mode === "day" ? -1 : -7))}>
          Earlier
        </Button>
        <Button type="button" variant="outline" className="h-11" onClick={() => setCursor(new Date())}>
          Today
        </Button>
        <Button type="button" variant="outline" className="h-11" onClick={() => setCursor(addDays(cursor, mode === "day" ? 1 : 7))}>
          Later
        </Button>
      </div>
      <p className="text-sm text-muted-foreground" data-testid="schedule-range">
        {formatDayLabel(start)}
        {mode === "week" ? ` – ${formatDayLabel(end)}` : ""}
      </p>
      {[...groups.entries()].map(([day, list]) => (
        <section key={day} className="space-y-2">
          <h2 className="text-sm font-medium">{formatDayLabel(day)}</h2>
          <ul className="space-y-2">
            {list.map((appointment) => {
              const job = db.jobs.find((item) => item.id === appointment.jobId);
              const account = db.accounts.find((item) => item.id === job?.accountId);
              const property = db.properties.find((item) => item.id === job?.propertyId);
              return (
                <li key={appointment.id}>
                  <a href={`#/work/${appointment.jobId}`} className="block min-h-11 rounded-xl border bg-card p-4 text-card-foreground">
                    <span className="block font-medium">
                      {formatWindow(appointment.windowStart, appointment.windowEnd)} · {account?.name ?? "Unassigned"}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {property ? formatAddress(property.address) : "No property"}
                      {job ? ` · ${jobTypeLabel(job.type)}` : ""} · {appointmentStatusLabel(appointment.status)}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {rows.length === 0 && <p className="text-sm text-muted-foreground">No visits in this range.</p>}
    </div>
  );
}
