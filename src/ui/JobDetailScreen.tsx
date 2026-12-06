import { appointmentsForJob } from "../crm/book";
import { formatVisit } from "../crm/dates";
import { appointmentStatusLabel, contactRoleLabel, jobStatusLabel, priorityLabel, smsHref, telHref } from "../crm/labels";
import { AddressText } from "./address";
import { jobTypeLabel } from "../logic/format";
import { useSession } from "../session/Session";
import { RecordActivity } from "./ActivityScreen";
import { Screen } from "./page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function JobDetailScreen({ id }: { id: string }) {
  const { db, startAppointment } = useSession();
  const job = db.jobs.find((item) => item.id === id);
  if (!job) {
    return (
      <Screen title="Missing job" back="#/">
        <p className="text-sm text-muted-foreground">That job isn't on this phone.</p>
      </Screen>
    );
  }
  const account = db.accounts.find((item) => item.id === job.accountId);
  const property = db.properties.find((item) => item.id === job.propertyId);
  const contact = db.contacts.find((item) => item.id === job.contactId);
  const phone = contact?.phones[0]?.number;
  const appointments = appointmentsForJob(db, id);

  return (
    <Screen
      testId="job-detail"
      title={account?.name ?? "Unscheduled"}
      eyebrow={`${jobTypeLabel(job.type)} · ${priorityLabel(job.priority)}`}
      back={account ? `#/account/${account.id}` : "#/"}
      actions={
        job.accountId ? (
          <Button variant="outline" className="h-11" asChild>
            <a href={`#/work/${id}/edit`}>Edit</a>
          </Button>
        ) : null
      }
    >
      <Badge variant="secondary">{jobStatusLabel(job.status)}</Badge>
      <p className="text-sm">{job.problem || "No problem description yet."}</p>
      {property ? (
        <a href={`#/property/${property.id}`} className="text-sm font-medium text-foreground underline-offset-4 hover:underline">
          {property.name} · <AddressText address={property.address} />
        </a>
      ) : null}
      {contact ? (
        <Card className="gap-2 p-4">
          <h2 className="font-medium">{contact.name}</h2>
          <p className="text-sm text-muted-foreground">{contactRoleLabel(contact.role)}</p>
          <div className="grid grid-cols-3 gap-2">
            {phone ? (
              <Button variant="outline" className="h-11" asChild>
                <a href={telHref(phone)}>Call</a>
              </Button>
            ) : null}
            {phone ? (
              <Button variant="outline" className="h-11" asChild>
                <a href={smsHref(phone)}>Text</a>
              </Button>
            ) : null}
            {contact.email ? (
              <Button variant="outline" className="h-11" asChild>
                <a href={`mailto:${contact.email}`}>Email</a>
              </Button>
            ) : null}
          </div>
        </Card>
      ) : null}

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium">Appointments</h2>
        <Button variant="ghost" className="h-11" asChild>
          <a href={`#/appointment/new/${id}`}>Add</a>
        </Button>
      </div>
      <ul className="space-y-2">
        {appointments.map((appointment) => (
          <li key={appointment.id}>
            <Card className="gap-2 p-4">
              <p className="font-medium">
                {formatVisit(appointment.date, appointment.windowStart, appointment.windowEnd)}
              </p>
              <p className="text-sm text-muted-foreground">
                {appointment.tech} · {appointmentStatusLabel(appointment.status)}
              </p>
              {(appointment.status === "scheduled" || appointment.status === "en_route" || appointment.status === "on_site") && (
                <Button className="h-11" onClick={() => startAppointment(appointment.id)}>
                  {appointment.status === "on_site" ? "Resume" : "Start"}
                </Button>
              )}
            </Card>
          </li>
        ))}
        {appointments.length === 0 && <li className="text-sm text-muted-foreground">No appointments yet.</li>}
      </ul>
      {job.status === "in_progress" && (
        <Button className="h-11 w-full" asChild>
          <a href={`#/job/${job.id}`}>Open copilot</a>
        </Button>
      )}
      {job.summary && (
        <Card className="gap-2 p-4">
          <h2 className="text-sm font-medium">Customer notes</h2>
          <p className="text-sm">{job.summary.customerNotes}</p>
          <Button variant="outline" className="h-11" asChild>
            <a href={`#/summary/${job.id}`}>Full summary</a>
          </Button>
        </Card>
      )}
      <RecordActivity entityType="job" entityId={id} />
    </Screen>
  );
}
