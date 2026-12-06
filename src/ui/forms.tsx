import { useState, type ReactNode } from "react";
import type { Account, Address, Appointment, Contact, ContactRole, Property } from "../crm/types";
import { contactRoleLabel } from "../crm/labels";
import { jobTypeLabel } from "../logic/format";
import { createJob } from "../model/job";
import type { Job, JobStatus, JobType, Priority } from "../model/types";
import { useSession } from "../session/Session";
import { BackIcon } from "./icons";

function nowIso(): string {
  return new Date().toISOString();
}

function Field({ label, value, onChange, textarea = false }: { label: string; value: string; onChange: (value: string) => void; textarea?: boolean }) {
  return (
    <label className="field-block">
      {label}
      {textarea ? <textarea value={value} onChange={(event) => onChange(event.target.value)} /> : <input value={value} onChange={(event) => onChange(event.target.value)} />}
    </label>
  );
}

function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { id: string; label: string }[] }) {
  return (
    <label className="field-block">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Shell({ title, back, children }: { title: string; back: string; children: ReactNode }) {
  return (
    <section className="screen job-screen">
      <header className="topbar">
        <a className="icon-btn" href={back} aria-label="Back">
          <BackIcon />
        </a>
        <div>
          <h1>{title}</h1>
        </div>
      </header>
      <form
        className="log-scroll stack"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        {children}
      </form>
    </section>
  );
}

const emptyAddress = (): Address => ({ line1: "", line2: "", city: "", region: "", postalCode: "" });

export function AccountForm({ existing, back }: { existing?: Account; back: string }) {
  const { saveAccount } = useSession();
  const [name, setName] = useState(existing?.name ?? "");
  const [type, setType] = useState(existing?.type ?? "residential");
  const [address, setAddress] = useState<Address>(existing?.billingAddress ?? emptyAddress());
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [tags, setTags] = useState(existing?.tags.join(", ") ?? "");
  const [error, setError] = useState("");

  return (
    <Shell title={existing ? "Edit customer" : "New customer"} back={back}>
      <Field label="Name" value={name} onChange={setName} />
      <SelectField
        label="Type"
        value={type}
        onChange={(value) => setType(value as Account["type"])}
        options={[
          { id: "residential", label: "Household" },
          { id: "commercial", label: "Business" },
        ]}
      />
      <Field label="Billing street" value={address.line1} onChange={(line1) => setAddress({ ...address, line1 })} />
      <Field label="City" value={address.city} onChange={(city) => setAddress({ ...address, city })} />
      <Field label="State" value={address.region} onChange={(region) => setAddress({ ...address, region })} />
      <Field label="Postal code" value={address.postalCode} onChange={(postalCode) => setAddress({ ...address, postalCode })} />
      <Field label="Tags" value={tags} onChange={setTags} />
      <Field label="Notes" value={notes} onChange={setNotes} textarea />
      {error && <p className="help warn">{error}</p>}
      <button
        type="button"
        className="btn-primary"
        onClick={() => {
          if (!name.trim()) {
            setError("Name is required.");
            return;
          }
          const at = nowIso();
          const account: Account = {
            id: existing?.id ?? crypto.randomUUID(),
            createdAt: existing?.createdAt ?? at,
            updatedAt: at,
            name: name.trim(),
            type,
            billingAddress: address,
            tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean),
            notes,
            seed: existing?.seed ?? false,
          };
          saveAccount(account);
          window.location.hash = `#/account/${account.id}`;
        }}
      >
        Save
      </button>
    </Shell>
  );
}

const ROLES: ContactRole[] = ["owner", "tenant", "property_manager", "ap", "spouse", "other"];

export function ContactForm({ accountId, existing }: { accountId: string; existing?: Contact }) {
  const { saveContact } = useSession();
  const [name, setName] = useState(existing?.name ?? "");
  const [role, setRole] = useState<ContactRole>(existing?.role ?? "owner");
  const [phone, setPhone] = useState(existing?.phones[0]?.number ?? "");
  const [email, setEmail] = useState(existing?.email ?? "");
  const [primary, setPrimary] = useState(existing?.primary ?? false);
  const [notes, setNotes] = useState(existing?.notes ?? "");

  return (
    <Shell title={existing ? "Edit contact" : "New contact"} back={`#/account/${accountId}`}>
      <Field label="Name" value={name} onChange={setName} />
      <SelectField label="Role" value={role} onChange={(value) => setRole(value as ContactRole)} options={ROLES.map((id) => ({ id, label: contactRoleLabel(id) }))} />
      <Field label="Phone" value={phone} onChange={setPhone} />
      <Field label="Email" value={email} onChange={setEmail} />
      <button type="button" className={primary ? "segment-btn on" : "segment-btn"} onClick={() => setPrimary((value) => !value)}>
        {primary ? "Primary contact" : "Make primary"}
      </button>
      <Field label="Notes" value={notes} onChange={setNotes} textarea />
      <button
        type="button"
        className="btn-primary"
        onClick={() => {
          if (!name.trim()) return;
          const at = nowIso();
          const contact: Contact = {
            id: existing?.id ?? crypto.randomUUID(),
            createdAt: existing?.createdAt ?? at,
            updatedAt: at,
            accountId,
            name: name.trim(),
            phones: phone.trim() ? [{ label: "Mobile", number: phone.trim() }] : [],
            email: email.trim(),
            role,
            primary,
            notes,
            seed: existing?.seed ?? false,
          };
          saveContact(contact);
          window.location.hash = `#/account/${accountId}`;
        }}
      >
        Save
      </button>
    </Shell>
  );
}

export function PropertyForm({ accountId, existing }: { accountId: string; existing?: Property }) {
  const { saveProperty } = useSession();
  const [name, setName] = useState(existing?.name ?? "House");
  const [address, setAddress] = useState<Address>(existing?.address ?? emptyAddress());
  const [accessNotes, setAccessNotes] = useState(existing?.accessNotes ?? "");

  return (
    <Shell title={existing ? "Edit property" : "New property"} back={`#/account/${accountId}`}>
      <Field label="Name" value={name} onChange={setName} />
      <Field label="Street" value={address.line1} onChange={(line1) => setAddress({ ...address, line1 })} />
      <Field label="Unit" value={address.line2} onChange={(line2) => setAddress({ ...address, line2 })} />
      <Field label="City" value={address.city} onChange={(city) => setAddress({ ...address, city })} />
      <Field label="State" value={address.region} onChange={(region) => setAddress({ ...address, region })} />
      <Field label="Postal code" value={address.postalCode} onChange={(postalCode) => setAddress({ ...address, postalCode })} />
      <Field label="Access notes" value={accessNotes} onChange={setAccessNotes} textarea />
      <button
        type="button"
        className="btn-primary"
        onClick={() => {
          if (!name.trim() || !address.line1.trim()) return;
          const at = nowIso();
          const property: Property = {
            id: existing?.id ?? crypto.randomUUID(),
            createdAt: existing?.createdAt ?? at,
            updatedAt: at,
            accountId,
            name: name.trim(),
            address,
            accessNotes,
            seed: existing?.seed ?? false,
          };
          saveProperty(property);
          window.location.hash = `#/property/${property.id}`;
        }}
      >
        Save
      </button>
    </Shell>
  );
}

const JOB_TYPES: JobType[] = ["diagnostic", "maintenance", "install", "other"];
const PRIORITIES: Priority[] = ["low", "normal", "high", "emergency"];
const STATUSES: JobStatus[] = ["new", "scheduled", "in_progress", "on_hold", "completed", "canceled"];

export function JobForm({ accountId, existing }: { accountId: string; existing?: Job }) {
  const { db, saveJob } = useSession();
  const properties = db.properties.filter((property) => property.accountId === accountId);
  const contacts = db.contacts.filter((contact) => contact.accountId === accountId);
  const [type, setType] = useState<JobType>(existing?.type ?? "diagnostic");
  const [priority, setPriority] = useState<Priority>(existing?.priority ?? "normal");
  const [status, setStatus] = useState<JobStatus>(existing?.status ?? "new");
  const [problem, setProblem] = useState(existing?.problem ?? "");
  const [propertyId, setPropertyId] = useState(existing?.propertyId ?? properties[0]?.id ?? "");
  const [contactId, setContactId] = useState(existing?.contactId ?? contacts.find((contact) => contact.primary)?.id ?? contacts[0]?.id ?? "");

  return (
    <Shell title={existing ? "Edit job" : "New job"} back={`#/account/${accountId}`}>
      <Field label="Problem" value={problem} onChange={setProblem} textarea />
      <SelectField label="Type" value={type} onChange={(value) => setType(value as JobType)} options={JOB_TYPES.map((id) => ({ id, label: jobTypeLabel(id) }))} />
      <SelectField label="Priority" value={priority} onChange={(value) => setPriority(value as Priority)} options={PRIORITIES.map((id) => ({ id, label: id }))} />
      {existing && (
        <SelectField label="Status" value={status} onChange={(value) => setStatus(value as JobStatus)} options={STATUSES.map((id) => ({ id, label: id.replace("_", " ") }))} />
      )}
      <SelectField label="Property" value={propertyId} onChange={setPropertyId} options={properties.map((property) => ({ id: property.id, label: property.name }))} />
      <SelectField label="Contact" value={contactId} onChange={setContactId} options={contacts.map((contact) => ({ id: contact.id, label: contact.name }))} />
      <button
        type="button"
        className="btn-primary"
        onClick={() => {
          if (!problem.trim()) return;
          const at = nowIso();
          const base = existing ?? createJob(type, { status: "new", now: at });
          const job: Job = {
            ...base,
            type,
            priority,
            status: existing ? status : "new",
            problem: problem.trim(),
            accountId,
            propertyId: propertyId || null,
            contactId: contactId || null,
            updatedAt: at,
          };
          saveJob(job);
          window.location.hash = `#/work/${job.id}`;
        }}
      >
        Save
      </button>
    </Shell>
  );
}

export function AppointmentForm({ jobId }: { jobId: string }) {
  const { saveAppointment } = useSession();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [windowStart, setWindowStart] = useState("08:00");
  const [windowEnd, setWindowEnd] = useState("10:00");
  const [tech, setTech] = useState("Alex Rivera");

  return (
    <Shell title="New appointment" back={`#/work/${jobId}`}>
      <Field label="Date" value={date} onChange={setDate} />
      <Field label="Arrive after" value={windowStart} onChange={setWindowStart} />
      <Field label="Arrive before" value={windowEnd} onChange={setWindowEnd} />
      <Field label="Tech" value={tech} onChange={setTech} />
      <button
        type="button"
        className="btn-primary"
        onClick={() => {
          const at = nowIso();
          const appointment: Appointment = {
            id: crypto.randomUUID(),
            createdAt: at,
            updatedAt: at,
            jobId,
            date,
            windowStart,
            windowEnd,
            tech: tech.trim() || "Unassigned",
            status: "scheduled",
            seed: false,
          };
          saveAppointment(appointment);
          window.location.hash = `#/work/${jobId}`;
        }}
      >
        Save
      </button>
    </Shell>
  );
}
