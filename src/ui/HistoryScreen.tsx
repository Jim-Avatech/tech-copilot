import { useState } from "react";
import { formatWhen, jobTypeLabel } from "../logic/format";
import { jobTitle } from "../model/job";
import { useSession } from "../session/Session";
import { BackIcon } from "./icons";

export function HistoryScreen() {
  const { jobs, deleteJob } = useSession();
  const [pending, setPending] = useState<string | null>(null);

  return (
    <section className="screen">
      <header className="topbar">
        <a className="icon-btn" href="#/" aria-label="Back">
          <BackIcon />
        </a>
        <div>
          <p className="eyebrow">On this phone</p>
          <h1>History</h1>
        </div>
      </header>
      {jobs.length === 0 ? (
        <p className="empty-copy padded">No jobs yet.</p>
      ) : (
        <ul className="job-list padded-list">
          {jobs.map((job) => (
            <li key={job.id} className="history-row">
              <a href={job.status === "in_progress" ? `#/job/${job.id}` : `#/work/${job.id}`}>
                <span className="job-title">{jobTitle(job)}</span>
                <span className="job-meta">
                  {jobTypeLabel(job.type)}
                  {job.demo ? " · Demo" : ""} · {job.status === "in_progress" ? "In progress" : formatWhen(job.endedAt ?? job.updatedAt)}
                </span>
              </a>
              {pending === job.id ? (
                <button type="button" className="danger-text" onClick={() => deleteJob(job.id)}>
                  Confirm delete
                </button>
              ) : (
                <button type="button" className="text-link as-button" onClick={() => setPending(job.id)}>
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
