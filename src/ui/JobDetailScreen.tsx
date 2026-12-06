import { appointmentsForJob } from "../crm/book";
import { appointmentStatusLabel, contactRoleLabel, formatAddress, jobStatusLabel, priorityLabel, smsHref, telHref } from "../crm/labels";
import { formatWindow } from "../crm/dates";
import { jobTypeLabel } from "../logic/format";
import { useSession } from "../session/Session";
import { BackIcon } from "./icons";

export function JobDetailScreen({ id }: { id: string }) {
  const { db, startAppointment } = useSession();
  const job = db.jobs.find((item) => item.id === id);
  if (!job) {
    return (
      <section className="screen">
        <a href="#/">Today</a>
        <h1>That job isn't on this phone</h1>
      </section>
    );
  }
  const account = db.accounts.find((item) => item.id === job.accountId);
  const property = db.properties.find((item) => item.id === job.propertyId);
  const contact = db.contacts.find((item) => item.id === job.contactId);
  const phone = contact?.phones[0]?.number;
  const appointments = appointmentsForJob(db, id);
  const live = appointments.find((appointment) => appointment.status === "scheduled" || appointment.status === "on_site" || appointment.status === "en_route");

  return (
    <section className="screen job-screen" data-testid="job-detail">
      <header className="topbar">
        <a className="icon-btn" href={account ? `#/account/${account.id}` : "#/"} aria-label="Back">
          <BackIcon />
        </a>
        <div>
          <p className="eyebrow">{jobTypeLabel(job.type)} · {priorityLabel(job.priority)}</p>
          <h1>{account?.name ?? "Unscheduled"}</h1>
        </div>
        <a className="text-link" href={`#/work/${id}/edit`}>
          Edit
        </a>
      </header>
      <div className="log-scroll stack">
        <p className={`pill ${job.status}`}>{jobStatusLabel(job.status)}</p>
        <p>{job.problem || "No problem description yet."}</p>
        {property && (
          <a href={`#/property/${property.id}`}>
            {property.name} · {formatAddress(property.address)}
          </a>
        )}
        {contact && (
          <section className="card">
            <h2>{contact.name}</h2>
            <p className="job-meta">{contactRoleLabel(contact.role)}</p>
            <div className="row-actions">
              {phone && (
                <a className="btn-ghost slim center" href={telHref(phone)}>
                  Call
                </a>
              )}
              {phone && (
                <a className="btn-ghost slim center" href={smsHref(phone)}>
                  Text
                </a>
              )}
              {contact.email && (
                <a className="btn-ghost slim center" href={`mailto:${contact.email}`}>
                  Email
                </a>
              )}
            </div>
          </section>
        )}

        <div className="section-head">
          <h2>Appointments</h2>
          <a className="text-link" href={`#/appointment/new/${id}`}>
            Add
          </a>
        </div>
        <ul className="job-list">
          {appointments.map((appointment) => (
            <li key={appointment.id} className="card">
              <strong>
                {appointment.date} · {formatWindow(appointment.windowStart, appointment.windowEnd)}
              </strong>
              <span className="job-meta">
                {appointment.tech} · {appointmentStatusLabel(appointment.status)}
              </span>
              {(appointment.status === "scheduled" || appointment.status === "en_route" || appointment.status === "on_site") && (
                <button type="button" className="btn-primary slim" onClick={() => startAppointment(appointment.id)}>
                  {appointment.status === "on_site" ? "Resume" : "Start"}
                </button>
              )}
            </li>
          ))}
          {appointments.length === 0 && <li className="empty-copy">No appointments yet.</li>}
        </ul>

        {job.status === "in_progress" && (
          <a className="btn-primary slim center" href={`#/job/${job.id}`}>
            Open copilot
          </a>
        )}
        {live && job.status !== "in_progress" && (
          <button type="button" className="btn-primary slim" onClick={() => startAppointment(live.id)}>
            Start visit
          </button>
        )}
        {job.summary && (
          <section className="customer-notes">
            <h2>Customer notes</h2>
            <p>{job.summary.customerNotes}</p>
            <a className="text-link" href={`#/summary/${job.id}`}>
              Full summary
            </a>
          </section>
        )}
        {job.equipment?.model && (
          <p className="job-meta">
            Last plate: {job.equipment.brand} {job.equipment.model}
          </p>
        )}
      </div>
    </section>
  );
}
