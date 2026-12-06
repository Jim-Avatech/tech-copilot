import { contactsForAccount, jobsForAccount, propertiesForAccount } from "../crm/book";
import { contactRoleLabel, formatAddress, jobStatusLabel, smsHref, telHref } from "../crm/labels";
import { jobTypeLabel } from "../logic/format";
import { useSession } from "../session/Session";
import { BackIcon } from "./icons";
import { RecordActivity } from "./ActivityScreen";

export function AccountScreen({ id }: { id: string }) {
  const { db } = useSession();
  const account = db.accounts.find((item) => item.id === id);
  if (!account) return <Missing />;
  const contacts = contactsForAccount(db, id);
  const properties = propertiesForAccount(db, id);
  const jobs = jobsForAccount(db, id);

  return (
    <section className="screen job-screen" data-testid="account-detail">
      <header className="topbar">
        <a className="icon-btn" href="#/customers" aria-label="Back">
          <BackIcon />
        </a>
        <div>
          <p className="eyebrow">{account.type === "commercial" ? "Business" : "Household"}</p>
          <h1>{account.name}</h1>
        </div>
        <a className="text-link" href={`#/ask/account/${id}`} data-testid="ask-account">
          Ask
        </a>
        <a className="text-link" href={`#/account/${id}/edit`}>
          Edit
        </a>
      </header>
      <div className="log-scroll stack">
        {account.tags.length > 0 && <p className="job-meta">{account.tags.join(" · ")}</p>}
        <p>{formatAddress(account.billingAddress)}</p>
        {account.notes && <p className="help">{account.notes}</p>}

        <div className="section-head">
          <h2>Contacts</h2>
          <a className="text-link" href={`#/contact/new/${id}`}>
            Add
          </a>
        </div>
        <ul className="job-list">
          {contacts.map((contact) => {
            const phone = contact.phones[0]?.number;
            return (
              <li key={contact.id} className="card">
                <strong>
                  {contact.name}
                  {contact.primary ? " · Primary" : ""}
                </strong>
                <span className="job-meta">{contactRoleLabel(contact.role)}</span>
                {phone && <span>{phone}</span>}
                {contact.email && <span>{contact.email}</span>}
                {contact.notes && <p className="help">{contact.notes}</p>}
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
                  <a className="btn-ghost slim center" href={`#/contact/${contact.id}/edit`}>
                    Edit
                  </a>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="section-head">
          <h2>Properties</h2>
          <a className="text-link" href={`#/property/new/${id}`}>
            Add
          </a>
        </div>
        <ul className="job-list">
          {properties.map((property) => (
            <li key={property.id}>
              <a href={`#/property/${property.id}`} data-testid={`property-${property.id}`}>
                <span className="job-title">{property.name}</span>
                <span className="job-meta">{formatAddress(property.address)}</span>
              </a>
            </li>
          ))}
        </ul>

        <div className="section-head">
          <h2>Jobs</h2>
          <a className="text-link" href={`#/work/new/${id}`}>
            Add
          </a>
        </div>
        <ul className="job-list">
          {jobs.map((job) => (
            <li key={job.id}>
              <a href={`#/work/${job.id}`} data-testid={`work-${job.id}`}>
                <span className="job-title">{job.problem || jobTypeLabel(job.type)}</span>
                <span className="job-meta">
                  {jobTypeLabel(job.type)} · {jobStatusLabel(job.status)}
                </span>
              </a>
            </li>
          ))}
          {jobs.length === 0 && <li className="empty-copy">No jobs yet.</li>}
        </ul>
        <RecordActivity entityType="account" entityId={id} />
      </div>
    </section>
  );
}

function Missing() {
  return (
    <section className="screen">
      <a className="text-link" href="#/customers">
        Customers
      </a>
      <h1>That customer isn't on this phone</h1>
    </section>
  );
}
