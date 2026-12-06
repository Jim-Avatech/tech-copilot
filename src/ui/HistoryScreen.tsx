import { useState } from "react";
import { formatWhen, jobTypeLabel } from "../logic/format";
import { jobTitle } from "../model/job";
import { useSession } from "../session/Session";
import { Screen } from "./page";
import { Button } from "@/components/ui/button";

export function HistoryScreen() {
  const { jobs, deleteJob } = useSession();
  const [pending, setPending] = useState<string | null>(null);

  return (
    <Screen title="History" eyebrow="On this phone" back="#/">
      {jobs.length === 0 ? (
        <p className="text-sm text-muted-foreground">No jobs yet.</p>
      ) : (
        <ul className="space-y-2">
          {jobs.map((job) => (
            <li key={job.id} className="flex items-center gap-2 rounded-xl border bg-card p-3 text-card-foreground">
              <a className="min-w-0 flex-1" href={job.status === "in_progress" ? `#/job/${job.id}` : `#/work/${job.id}`}>
                <span className="block truncate font-medium">{jobTitle(job)}</span>
                <span className="text-sm text-muted-foreground">
                  {jobTypeLabel(job.type)}
                  {job.demo ? " · Demo" : ""} · {job.status === "in_progress" ? "In progress" : formatWhen(job.endedAt ?? job.updatedAt)}
                </span>
              </a>
              {pending === job.id ? (
                <Button type="button" variant="destructive" className="h-11" onClick={() => deleteJob(job.id)}>
                  Confirm
                </Button>
              ) : (
                <Button type="button" variant="outline" className="h-11" onClick={() => setPending(job.id)}>
                  Delete
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Screen>
  );
}
