import { useState } from "react";
import type { Account, Address, Contact, ContactRole, Property } from "../crm/types";
import { contactRoleLabel, jobStatusLabel, priorityLabel, tagLabel } from "../crm/labels";
import { jobTypeLabel } from "../logic/format";
import { createJob } from "../model/job";
import type { Job, JobStatus, JobType, Priority } from "../model/types";
import { useSession } from "../session/Session";
import { Screen } from "./page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

function nowIso(): string {
  return new Date().toISOString();
}

function Field({ label, value, onChange, testId }: { label: string; value: string; onChange: (value: string) => void; testId?: string }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input className="h-11" data-testid={testId} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function Area({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Textarea value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function Pick({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { id: string; label: string }[] }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-11 w-full">
          <SelectValue placeholder={label} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

const emptyAddress = (): Address => ({ line1: "", line2: "", city: "", region: "", postalCode: "" });
const ROLES: ContactRole[] = ["owner", "tenant", "property_manager", "ap", "spouse", "other"];
const JOB_TYPES: JobType[] = ["diagnostic", "maintenance", "install", "other"];
const PRIORITIES: Priority[] = ["low", "normal", "high", "emergency"];
const STATUSES: JobStatus[] = ["new", "scheduled", "in_progress", "on_hold", "completed", "canceled"];

export function AccountForm({ existing, back }: { existing?: Account; back: string }) {
  const { saveAccount } = useSession();
  const [name, setName] = useState(existing?.name ?? "");
  const [type, setType] = useState(existing?.type ?? "residential");
  const [address, setAddress] = useState<Address>(existing?.billingAddress ?? emptyAddress());
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [tags, setTags] = useState(existing?.tags.map(tagLabel).join(", ") ?? "");
  const [error, setError] = useState("");

  return (
    <Screen title={existing ? "Edit customer" : "New customer"} back={back} testId="account-form">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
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
        <Field label="Name" value={name} onChange={setName} testId="account-name" />
        <Pick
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
        <Area label="Notes" value={notes} onChange={setNotes} />
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" className="h-11 w-full" data-testid="save-account">
          Save
        </Button>
      </form>
    </Screen>
  );
}

export function ContactForm({ accountId, existing }: { accountId: string; existing?: Contact }) {
  const { saveContact } = useSession();
  const [name, setName] = useState(existing?.name ?? "");
  const [role, setRole] = useState<ContactRole>(existing?.role ?? "owner");
  const [phone, setPhone] = useState(existing?.phones[0]?.number ?? "");
  const [email, setEmail] = useState(existing?.email ?? "");
  const [primary, setPrimary] = useState(existing?.primary ?? false);
  const [notes, setNotes] = useState(existing?.notes ?? "");

  return (
    <Screen title={existing ? "Edit contact" : "New contact"} back={`#/account/${accountId}`} testId="contact-form">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) return;
          const at = nowIso();
          saveContact({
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
          });
          window.location.hash = `#/account/${accountId}`;
        }}
      >
        <Field label="Name" value={name} onChange={setName} testId="contact-name" />
        <Pick label="Role" value={role} onChange={(value) => setRole(value as ContactRole)} options={ROLES.map((id) => ({ id, label: contactRoleLabel(id) }))} />
        <Field label="Phone" value={phone} onChange={setPhone} testId="contact-phone" />
        <Field label="Email" value={email} onChange={setEmail} />
        <Button type="button" variant={primary ? "default" : "outline"} className="h-11 w-full" onClick={() => setPrimary((value) => !value)}>
          {primary ? "Primary contact" : "Make primary"}
        </Button>
        <Area label="Notes" value={notes} onChange={setNotes} />
        <Button type="submit" className="h-11 w-full" data-testid="save-contact">
          Save
        </Button>
      </form>
    </Screen>
  );
}

export function PropertyForm({ accountId, existing }: { accountId: string; existing?: Property }) {
  const { saveProperty } = useSession();
  const [name, setName] = useState(existing?.name ?? "House");
  const [address, setAddress] = useState<Address>(existing?.address ?? emptyAddress());
  const [accessNotes, setAccessNotes] = useState(existing?.accessNotes ?? "");

  return (
    <Screen title={existing ? "Edit property" : "New property"} back={`#/account/${accountId}`} testId="property-form">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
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
        <Field label="Name" value={name} onChange={setName} testId="property-name" />
        <Field label="Street" value={address.line1} onChange={(line1) => setAddress({ ...address, line1 })} testId="property-street" />
        <Field label="Unit" value={address.line2} onChange={(line2) => setAddress({ ...address, line2 })} />
        <Field label="City" value={address.city} onChange={(city) => setAddress({ ...address, city })} />
        <Field label="State" value={address.region} onChange={(region) => setAddress({ ...address, region })} />
        <Field label="Postal code" value={address.postalCode} onChange={(postalCode) => setAddress({ ...address, postalCode })} />
        <Area label="Access notes" value={accessNotes} onChange={setAccessNotes} />
        <Button type="submit" className="h-11 w-full" data-testid="save-property">
          Save
        </Button>
      </form>
    </Screen>
  );
}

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
    <Screen title={existing ? "Edit job" : "New job"} back={existing ? `#/work/${existing.id}` : `#/account/${accountId}`} testId="job-form">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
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
        <Area label="Problem" value={problem} onChange={setProblem} />
        <Pick label="Type" value={type} onChange={(value) => setType(value as JobType)} options={JOB_TYPES.map((id) => ({ id, label: jobTypeLabel(id) }))} />
        <Pick label="Priority" value={priority} onChange={(value) => setPriority(value as Priority)} options={PRIORITIES.map((id) => ({ id, label: priorityLabel(id) }))} />
        {existing ? <Pick label="Status" value={status} onChange={(value) => setStatus(value as JobStatus)} options={STATUSES.map((id) => ({ id, label: jobStatusLabel(id) }))} /> : null}
        {properties.length > 0 ? <Pick label="Property" value={propertyId} onChange={setPropertyId} options={properties.map((property) => ({ id: property.id, label: property.name }))} /> : null}
        {contacts.length > 0 ? <Pick label="Contact" value={contactId} onChange={setContactId} options={contacts.map((contact) => ({ id: contact.id, label: contact.name }))} /> : null}
        <Button type="submit" className="h-11 w-full" data-testid="save-job">
          Save
        </Button>
      </form>
    </Screen>
  );
}

export function AppointmentForm({ jobId }: { jobId: string }) {
  const { saveAppointment } = useSession();
  const [date, setDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  });
  const [windowStart, setWindowStart] = useState("08:00");
  const [windowEnd, setWindowEnd] = useState("10:00");
  const [tech, setTech] = useState("Alex Rivera");

  return (
    <Screen title="New appointment" back={`#/work/${jobId}`} testId="appointment-form">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          const at = nowIso();
          saveAppointment({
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
          });
          window.location.hash = `#/work/${jobId}`;
        }}
      >
        <Field label="Date" value={date} onChange={setDate} testId="appt-date" />
        <Field label="Arrive after" value={windowStart} onChange={setWindowStart} testId="appt-start" />
        <Field label="Arrive before" value={windowEnd} onChange={setWindowEnd} testId="appt-end" />
        <Field label="Tech" value={tech} onChange={setTech} testId="appt-tech" />
        <Button type="submit" className="h-11 w-full" data-testid="save-appointment">
          Save
        </Button>
      </form>
    </Screen>
  );
}
