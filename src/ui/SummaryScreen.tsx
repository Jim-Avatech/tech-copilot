import { useState } from "react";
import { jobTypeLabel } from "../logic/format";
import { buildJobSummary, formatSummaryText } from "../logic/summary";
import { jobTitle, jobToExport } from "../model/job";
import type { Job } from "../model/types";
import { BackIcon } from "./icons";
import { copyText, downloadJson, shareOrCopy } from "./share";

export function SummaryScreen({ job }: { job: Job }) {
  const summary = job.summary ?? buildJobSummary(job);
  const [toast, setToast] = useState<string | null>(null);
  const text = formatSummaryText({ ...job, summary });

  function flash(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 2400);
  }

  return (
    <section className="screen summary-screen">
      <header className="topbar">
        <a className="icon-btn" href="#/" aria-label="Back">
          <BackIcon />
        </a>
        <div>
          <p className="eyebrow">
            {jobTypeLabel(job.type)}
            {job.demo ? " · Demo" : ""}
          </p>
          <h1>Job summary</h1>
        </div>
      </header>
      <article className="stack summary" data-testid="job-summary">
        <p className="summary-title">{jobTitle(job)}</p>
        <section>
          <h2>Equipment</h2>
          <p>{summary.equipment}</p>
        </section>
        <section>
          <h2>Findings</h2>
          {summary.findings.length === 0 ? <p className="muted">None recorded.</p> : <ul>{summary.findings.map((item) => <li key={item}>{item}</li>)}</ul>}
        </section>
        <section>
          <h2>Measurements</h2>
          {summary.measurements.length === 0 ? (
            <p className="muted">None recorded.</p>
          ) : (
            <ul>{summary.measurements.map((item) => <li key={item}>{item}</li>)}</ul>
          )}
        </section>
        <section>
          <h2>Work done</h2>
          {summary.workDone.length === 0 ? <p className="muted">None recorded.</p> : <ul>{summary.workDone.map((item) => <li key={item}>{item}</li>)}</ul>}
        </section>
        <section>
          <h2>Recommendations</h2>
          <ul>{summary.recommendations.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>
        <section className="customer-notes">
          <h2>Customer notes</h2>
          <p>{summary.customerNotes}</p>
        </section>
        <div className="row-actions">
          <button
            type="button"
            className="btn-primary slim"
            data-testid="copy-summary"
            onClick={() => {
              void copyText(text).then((ok) => flash(ok ? "Summary copied" : "Couldn't copy. Select the customer notes instead."));
            }}
          >
            Copy
          </button>
          <button
            type="button"
            className="btn-ghost slim"
            data-testid="share-summary"
            onClick={() => {
              void shareOrCopy(`Tech Copilot · ${jobTitle(job)}`, text).then((result) => {
                if (result === "shared") flash("Share sheet opened");
                else if (result === "copied") flash("Summary copied");
                else flash("Share cancelled");
              });
            }}
          >
            Share
          </button>
          <button
            type="button"
            className="btn-ghost slim"
            data-testid="export-json"
            onClick={() => downloadJson(`tech-copilot-${job.id}.json`, jobToExport({ ...job, summary }))}
          >
            Export JSON
          </button>
        </div>
        <a className="btn-primary slim center" href="#/" data-testid="done">
          Done
        </a>
      </article>
      {toast && (
        <p className="toast" data-testid="toast" role="status">
          {toast}
        </p>
      )}
    </section>
  );
}
