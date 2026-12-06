import { equipmentForProperty, eventsForEquipment, jobsForProperty } from "../crm/book";
import { formatAddress, jobStatusLabel } from "../crm/labels";
import { equipmentLabel, jobTypeLabel } from "../logic/format";
import { useSession } from "../session/Session";
import { BackIcon } from "./icons";

export function PropertyScreen({ id }: { id: string }) {
  const { db } = useSession();
  const property = db.properties.find((item) => item.id === id);
  if (!property) {
    return (
      <section className="screen">
        <a href="#/customers">Customers</a>
        <h1>That property isn't on this phone</h1>
      </section>
    );
  }
  const account = db.accounts.find((item) => item.id === property.accountId);
  const units = equipmentForProperty(db, id);
  const jobs = jobsForProperty(db, id);

  return (
    <section className="screen job-screen" data-testid="property-detail">
      <header className="topbar">
        <a className="icon-btn" href={`#/account/${property.accountId}`} aria-label="Back">
          <BackIcon />
        </a>
        <div>
          <p className="eyebrow">{account?.name ?? "Property"}</p>
          <h1>{property.name}</h1>
        </div>
        <a className="text-link" href={`#/property/${id}/edit`}>
          Edit
        </a>
      </header>
      <div className="log-scroll stack">
        <p>{formatAddress(property.address)}</p>
        <section className="card">
          <h2>Access</h2>
          <p>{property.accessNotes || "No access notes yet."}</p>
        </section>
        <h2>Equipment</h2>
        <ul className="job-list" data-testid="property-equipment">
          {units.map((unit) => (
            <li key={unit.id} className="card">
              <strong>
                {[unit.brand, equipmentLabel(unit.equipmentType)].filter(Boolean).join(" ")}
              </strong>
              {unit.model && <span className="mono">{unit.model}</span>}
              {unit.serial && <span className="job-meta">Serial {unit.serial}</span>}
              {unit.manufactureDate && (
                <span className="job-meta">
                  Built {unit.manufactureDate}
                  {unit.guessedFields.includes("manufactureDate") ? " · Interpreted" : ""}
                </span>
              )}
              {unit.locationNote && <span className="job-meta">{unit.locationNote}</span>}
              <ul className="event-list">
                {eventsForEquipment(db, unit.id).map((event) => (
                  <li key={event.id}>{event.summary}</li>
                ))}
              </ul>
            </li>
          ))}
          {units.length === 0 && <li className="empty-copy">No equipment on file. A nameplate scan on a job here will add it.</li>}
        </ul>
        <h2>Jobs</h2>
        <ul className="job-list">
          {jobs.map((job) => (
            <li key={job.id}>
              <a href={`#/work/${job.id}`}>
                <span className="job-title">{job.problem || jobTypeLabel(job.type)}</span>
                <span className="job-meta">
                  {jobTypeLabel(job.type)} · {jobStatusLabel(job.status)}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
