import { useState } from "react";
import { formatWhen, jobTypeLabel } from "../logic/format";
import { jobTitle } from "../model/job";
import type { JobType } from "../model/types";
import { useSession } from "../session/Session";
import { GearIcon } from "./icons";

const TYPES: { id: JobType; label: string }[] = [
  { id: "diagnostic", label: "Diagnostic" },
  { id: "maintenance", label: "Maintenance" },
  { id: "install", label: "Install" },
];

export function HomeScreen() {
  const { jobs, startJob } = useSession();
  const [type, setType] = useState<JobType>("diagnostic");
  const active = jobs.find((job) => job.status === "active");
  const recent = jobs.slice(0, 6);

  return (
    <section className="screen home">
      <header className="topbar">
        <div>
          <p className="eyebrow">HVAC field log</p>
          <h1>Tech Copilot</h1>
        </div>
        <a className="icon-btn" href="#/settings" aria-label="Settings" data-testid="settings-link">
          <GearIcon />
        </a>
      </header>

      <div className="home-body">
        <p className="lede">Hands-free notes for furnace and AC calls. Talk through the job. The log keeps the readings.</p>

        {active && (
          <a className="resume" href={`#/job/${active.id}`}>
            <span>
              <strong>Job in progress</strong>
              <small>{jobTitle(active)}</small>
            </span>
            <span className="resume-go">Resume</span>
          </a>
        )}

        <div className="segment" role="radiogroup" aria-label="Job type">
          {TYPES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={type === item.id}
              className={type === item.id ? "segment-btn on" : "segment-btn"}
              onClick={() => setType(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button type="button" className="btn-primary" data-testid="start-job" onClick={() => startJob(type)}>
          Start job
        </button>
        <button type="button" className="btn-ghost" data-testid="demo-job" onClick={() => startJob("diagnostic", true)}>
          Try a demo job
          <small>Scripted no-heat call. No mic or key.</small>
        </button>

        <div className="section-head">
          <h2>Recent</h2>
          {jobs.length > 0 && (
            <a href="#/history" className="text-link">
              History
            </a>
          )}
        </div>
        {recent.length === 0 ? (
          <p className="empty-copy">No jobs on this phone yet.</p>
        ) : (
          <ul className="job-list" data-testid="recent-jobs">
            {recent.map((job) => (
              <li key={job.id}>
                <a href={job.status === "completed" ? `#/summary/${job.id}` : `#/job/${job.id}`}>
                  <span className="job-title">{jobTitle(job)}</span>
                  <span className="job-meta">
                    {jobTypeLabel(job.type)}
                    {job.demo ? " · Demo" : ""} · {job.status === "active" ? "In progress" : formatWhen(job.updatedAt)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
