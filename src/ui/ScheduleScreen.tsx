import { useState } from "react";
import { addDays, formatDayLabel, formatWindow, localDate } from "../crm/dates";
import { appointmentStatusLabel, formatAddress } from "../crm/labels";
import { jobTypeLabel } from "../logic/format";
import { useSession } from "../session/Session";
import { BottomNav } from "./nav";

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
    <section className="screen job-screen">
      <header className="topbar">
        <div>
          <p className="eyebrow">Book</p>
          <h1>Schedule</h1>
        </div>
      </header>
      <div className="log-scroll home-body">
        <div className="segment" role="radiogroup" aria-label="Schedule range">
          <button type="button" className={mode === "day" ? "segment-btn on" : "segment-btn"} onClick={() => setMode("day")}>
            Day
          </button>
          <button type="button" className={mode === "week" ? "segment-btn on" : "segment-btn"} onClick={() => setMode("week")}>
            Week
          </button>
        </div>
        <div className="row-actions">
          <button type="button" className="btn-ghost slim" onClick={() => setCursor(addDays(cursor, mode === "day" ? -1 : -7))}>
            Earlier
          </button>
          <button type="button" className="btn-ghost slim" onClick={() => setCursor(new Date())}>
            Today
          </button>
          <button type="button" className="btn-ghost slim" onClick={() => setCursor(addDays(cursor, mode === "day" ? 1 : 7))}>
            Later
          </button>
        </div>
        {[...groups.entries()].map(([date, list]) => (
          <section key={date}>
            <h2 className="day-label">{formatDayLabel(date, localDate(new Date()))}</h2>
            <ul className="job-list">
              {list.map((appointment) => {
                const job = db.jobs.find((item) => item.id === appointment.jobId);
                const account = db.accounts.find((item) => item.id === job?.accountId);
                const property = db.properties.find((item) => item.id === job?.propertyId);
                return (
                  <li key={appointment.id}>
                    <a href={`#/work/${appointment.jobId}`}>
                      <span className="job-title">
                        {formatWindow(appointment.windowStart, appointment.windowEnd)} · {account?.name ?? "Unassigned"}
                      </span>
                      <span className="job-meta">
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
        {rows.length === 0 && <p className="empty-copy">No visits in this range.</p>}
      </div>
      <BottomNav current="schedule" />
    </section>
  );
}
