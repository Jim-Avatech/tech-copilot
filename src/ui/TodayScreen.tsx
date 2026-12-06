import { useState } from "react";
import { searchRecords } from "../crm/book";
import { formatWindow } from "../crm/dates";
import { appointmentStatusLabel, formatAddress, jobStatusLabel } from "../crm/labels";
import { jobTypeLabel } from "../logic/format";
import type { JobType } from "../model/types";
import { useSession } from "../session/Session";
import { GearIcon } from "./icons";
import { BottomNav } from "./nav";

const TYPES: { id: JobType; label: string }[] = [
  { id: "diagnostic", label: "Diagnostic" },
  { id: "maintenance", label: "Maintenance" },
  { id: "install", label: "Install" },
];

export function TodayScreen() {
  const { ready, db, startJob, startAppointment } = useSession();
  const [type, setType] = useState<JobType>("diagnostic");
  const [query, setQuery] = useState("");
  const today = new Date();
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const appointments = db.appointments
    .filter((appointment) => appointment.date === date && appointment.status !== "canceled")
    .sort((a, b) => a.windowStart.localeCompare(b.windowStart));
  const hits = searchRecords(db, query);
  const open = db.jobs.find((job) => job.status === "in_progress");

  return (
    <section className="screen job-screen" data-testid="today-screen">
      <header className="topbar">
        <div>
          <p className="eyebrow">{today.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" })}</p>
          <h1>Today</h1>
        </div>
        <a className="icon-btn" href="#/settings" aria-label="Settings" data-testid="settings-link">
          <GearIcon />
        </a>
      </header>
      <div className="log-scroll home-body">
        <input
          className="search"
          data-testid="global-search"
          value={query}
          placeholder="Search name, phone, address"
          onChange={(event) => setQuery(event.target.value)}
        />
        {!ready && <p className="empty-copy">Opening the book…</p>}
        {query.trim() && (
          <ul className="job-list">
            {hits.length === 0 && <li className="empty-copy">Nothing matches.</li>}
            {hits.map((hit) => (
              <li key={hit.href}>
                <a href={hit.href}>
                  <span className="job-title">{hit.title}</span>
                  <span className="job-meta">{hit.detail}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
        {open && (
          <a className="resume" href={`#/job/${open.id}`}>
            <span>
              <strong>Visit in progress</strong>
              <small>{db.accounts.find((account) => account.id === open.accountId)?.name ?? "Unscheduled job"}</small>
            </span>
            <span className="resume-go">Resume</span>
          </a>
        )}
        <ul className="job-list" data-testid="today-list">
          {appointments.map((appointment) => {
            const job = db.jobs.find((item) => item.id === appointment.jobId);
            const account = db.accounts.find((item) => item.id === job?.accountId);
            const property = db.properties.find((item) => item.id === job?.propertyId);
            const live = appointment.status === "on_site" || job?.status === "in_progress";
            const done = appointment.status === "done";
            return (
              <li key={appointment.id} className="appt" data-testid={`appt-${appointment.id}`}>
                <div className="appt-top">
                  <time>{formatWindow(appointment.windowStart, appointment.windowEnd)}</time>
                  <span className={`pill ${appointment.status}`}>{appointmentStatusLabel(appointment.status)}</span>
                </div>
                <h2>{account?.name ?? "Unassigned"}</h2>
                <p>{property ? formatAddress(property.address) : "No property"}</p>
                <p className="job-meta">
                  {job ? jobTypeLabel(job.type) : "Job"}
                  {job?.demo ? " · Demo" : ""} · {job ? jobStatusLabel(job.status) : ""}
                </p>
                {done ? (
                  <a className="btn-ghost slim center" href={`#/work/${appointment.jobId}`}>
                    Review
                  </a>
                ) : (
                  <button type="button" className="btn-primary slim" data-testid={`start-${appointment.id}`} onClick={() => startAppointment(appointment.id)}>
                    {live ? "Resume" : "Start"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {ready && appointments.length === 0 && <p className="empty-copy">Nothing on the book today.</p>}

        <div className="segment" role="radiogroup" aria-label="Unscheduled job type">
          {TYPES.map((item) => (
            <button key={item.id} type="button" role="radio" aria-checked={type === item.id} className={type === item.id ? "segment-btn on" : "segment-btn"} onClick={() => setType(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        <button type="button" className="btn-primary" data-testid="start-job" onClick={() => startJob(type)}>
          Unscheduled job
        </button>
        <button type="button" className="btn-ghost" data-testid="demo-job" onClick={() => startJob("diagnostic", true)}>
          Try a demo job
          <small>Scripted no-heat call. No mic or key.</small>
        </button>
      </div>
      <BottomNav current="today" />
    </section>
  );
}
