import { toast } from "sonner";
import { jobTypeLabel } from "../logic/format";
import { buildJobSummary, formatSummaryText } from "../logic/summary";
import { jobTitle, jobToExport } from "../model/job";
import type { Job } from "../model/types";
import { copyText, downloadJson, shareOrCopy } from "./share";
import { Screen } from "./page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function SummaryScreen({ job }: { job: Job }) {
  const summary = job.summary ?? buildJobSummary(job);
  const text = formatSummaryText({ ...job, summary });

  return (
    <Screen
      title="Job summary"
      eyebrow={`${jobTypeLabel(job.type)}${job.demo ? " · Demo" : ""}`}
      back={job.accountId ? `#/account/${job.accountId}` : "#/"}
    >
      <article className="space-y-4" data-testid="job-summary">
        <p className="text-lg font-semibold tracking-tight">{jobTitle(job)}</p>
        <section className="space-y-1">
          <h2 className="text-sm font-medium">Equipment</h2>
          <p className="text-sm text-muted-foreground">{summary.equipment}</p>
        </section>
        <section className="space-y-1">
          <h2 className="text-sm font-medium">Findings</h2>
          {summary.findings.length === 0 ? <p className="text-sm text-muted-foreground">None recorded.</p> : <ul className="list-disc pl-4 text-sm text-muted-foreground">{summary.findings.map((item) => <li key={item}>{item}</li>)}</ul>}
        </section>
        <section className="space-y-1">
          <h2 className="text-sm font-medium">Measurements</h2>
          {summary.measurements.length === 0 ? <p className="text-sm text-muted-foreground">None recorded.</p> : <ul className="list-disc pl-4 text-sm text-muted-foreground">{summary.measurements.map((item) => <li key={item}>{item}</li>)}</ul>}
        </section>
        <section className="space-y-1">
          <h2 className="text-sm font-medium">Work done</h2>
          {summary.workDone.length === 0 ? <p className="text-sm text-muted-foreground">None recorded.</p> : <ul className="list-disc pl-4 text-sm text-muted-foreground">{summary.workDone.map((item) => <li key={item}>{item}</li>)}</ul>}
        </section>
        <section className="space-y-1">
          <h2 className="text-sm font-medium">Recommendations</h2>
          <ul className="list-disc pl-4 text-sm text-muted-foreground">{summary.recommendations.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>
        <Card className="gap-2 p-4">
          <h2 className="text-sm font-medium">Customer notes</h2>
          <p className="text-sm">{summary.customerNotes}</p>
        </Card>
        <div className="grid grid-cols-3 gap-2">
          <Button className="h-11" data-testid="copy-summary" onClick={() => void copyText(text).then((ok) => toast(ok ? "Summary copied" : "Couldn't copy"))}>
            Copy
          </Button>
          <Button variant="outline" className="h-11" data-testid="share-summary" onClick={() => void shareOrCopy(`Tech Copilot · ${jobTitle(job)}`, text).then((result) => toast(result === "failed" ? "Share cancelled" : "Summary ready"))}>
            Share
          </Button>
          <Button variant="outline" className="h-11" data-testid="export-json" onClick={() => downloadJson(`tech-copilot-${job.id}.json`, jobToExport({ ...job, summary }))}>
            JSON
          </Button>
        </div>
        <Button className="h-11 w-full" asChild>
          <a href="#/" data-testid="done">Done</a>
        </Button>
      </article>
    </Screen>
  );
}
