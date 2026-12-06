import { useState } from "react";
import { Settings } from "lucide-react";
import { appointmentStatusLabel } from "../crm/labels";
import { formatWindow, localDate } from "../crm/dates";
import { jobTypeLabel } from "../logic/format";
import type { JobType } from "../model/types";
import { useSession } from "../session/Session";
import { AddressText } from "./address";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const TYPES: { id: JobType; label: string }[] = [
  { id: "diagnostic", label: "Diagnostic" },
  { id: "maintenance", label: "Maintenance" },
  { id: "install", label: "Install" },
];

export function TodayScreen() {
  const { ready, db, startJob, startAppointment } = useSession();
  const [type, setType] = useState<JobType>("diagnostic");
  const date = localDate(new Date());
  const appointments = db.appointments
    .filter((appointment) => appointment.date === date && appointment.status !== "canceled")
    .sort((a, b) => a.windowStart.localeCompare(b.windowStart));
  const open = db.jobs.find((job) => job.status === "in_progress");

  return (
    <div data-testid="today-screen" className="mx-auto w-full max-w-5xl space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-muted-foreground">
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">Today</h1>
        </div>
        <Button variant="outline" size="icon" className="size-11" asChild>
          <a href="#/settings" aria-label="Settings" data-testid="settings-link">
            <Settings />
          </a>
        </Button>
      </header>

      {!ready && <p className="text-sm text-muted-foreground">Opening the book…</p>}

      {open && (
        <a href={`#/job/${open.id}`} className="flex items-center justify-between rounded-xl border bg-card px-4 py-3 text-card-foreground">
          <span>
            <span className="block text-sm font-medium">Visit in progress</span>
            <span className="text-sm text-muted-foreground">{db.accounts.find((account) => account.id === open.accountId)?.name ?? "Unscheduled job"}</span>
          </span>
          <span className="text-sm font-medium">Resume</span>
        </a>
      )}

      <ul className="grid gap-3 lg:grid-cols-2" data-testid="today-list">
        {appointments.map((appointment) => {
          const job = db.jobs.find((item) => item.id === appointment.jobId);
          const account = db.accounts.find((item) => item.id === job?.accountId);
          const property = db.properties.find((item) => item.id === job?.propertyId);
          const live = appointment.status === "on_site" || job?.status === "in_progress";
          const done = appointment.status === "done";
          return (
            <li key={appointment.id}>
              <Card className="gap-3 p-4" data-testid={`appt-${appointment.id}`}>
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium text-primary">{formatWindow(appointment.windowStart, appointment.windowEnd)}</p>
                  <Badge variant="secondary">{appointmentStatusLabel(appointment.status)}</Badge>
                </div>
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">{account?.name ?? "Unassigned"}</h2>
                  <p className="text-sm text-muted-foreground">{property ? <AddressText address={property.address} /> : "No property"}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {job ? jobTypeLabel(job.type) : "Job"}
                    {job?.demo ? " · Demo" : ""}
                  </p>
                </div>
                {done ? (
                  <Button variant="outline" className="h-11 w-full" asChild>
                    <a href={`#/work/${appointment.jobId}`}>Review</a>
                  </Button>
                ) : (
                  <Button className="h-11 w-full" data-testid={`start-${appointment.id}`} onClick={() => startAppointment(appointment.id)}>
                    {live ? "Resume" : "Start"}
                  </Button>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
      {ready && appointments.length === 0 && <p className="text-sm text-muted-foreground">Nothing on the book today.</p>}

      <div className="grid max-w-xl grid-cols-3 gap-2" role="radiogroup" aria-label="Unscheduled job type">
        {TYPES.map((item) => (
          <Button key={item.id} type="button" variant={type === item.id ? "default" : "outline"} className="h-11" role="radio" aria-checked={type === item.id} onClick={() => setType(item.id)}>
            {item.label}
          </Button>
        ))}
      </div>
      <div className="grid max-w-xl gap-2">
        <Button className="h-11 w-full" data-testid="start-job" onClick={() => startJob(type)}>
          Unscheduled job
        </Button>
        <Button variant="outline" className="h-11 w-full" data-testid="demo-job" onClick={() => startJob("diagnostic", true)}>
          Try a demo job
        </Button>
      </div>
    </div>
  );
}
