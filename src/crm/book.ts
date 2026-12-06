import { normalizeJob, isJob } from "../model/job";
import { completeJob } from "../logic/summary";
import type { Equipment, Job } from "../model/types";
import { localDate } from "./dates";
import { formatAddress } from "./labels";
import type {
  Account,
  Appointment,
  Contact,
  CrmExport,
  Database,
  EquipmentEvent,
  InstalledEquipment,
  Property,
  SearchHit,
} from "./types";
import { AGENT_ACTOR, appendEvent, seedHistory, USER_ACTOR } from "./events";
import { seedDatabase } from "./seed";

export function emptyDatabase(): Database {
  return {
    accounts: [],
    contacts: [],
    properties: [],
    equipment: [],
    equipmentEvents: [],
    jobs: [],
    appointments: [],
    events: [],
    meta: { schemaVersion: 3, seeded: false, migratedV1: false },
  };
}

export function accountById(db: Database, id: string | null | undefined): Account | undefined {
  if (!id) return undefined;
  return db.accounts.find((account) => account.id === id);
}

export function propertyById(db: Database, id: string | null | undefined): Property | undefined {
  if (!id) return undefined;
  return db.properties.find((property) => property.id === id);
}

export function contactById(db: Database, id: string | null | undefined): Contact | undefined {
  if (!id) return undefined;
  return db.contacts.find((contact) => contact.id === id);
}

export function jobById(db: Database, id: string | null | undefined): Job | undefined {
  if (!id) return undefined;
  return db.jobs.find((job) => job.id === id);
}

export function contactsForAccount(db: Database, accountId: string): Contact[] {
  return db.contacts
    .filter((contact) => contact.accountId === accountId)
    .sort((a, b) => Number(b.primary) - Number(a.primary) || a.name.localeCompare(b.name));
}

export function propertiesForAccount(db: Database, accountId: string): Property[] {
  return db.properties.filter((property) => property.accountId === accountId).sort((a, b) => a.name.localeCompare(b.name));
}

export function jobsForAccount(db: Database, accountId: string): Job[] {
  return db.jobs
    .filter((job) => job.accountId === accountId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function jobsForProperty(db: Database, propertyId: string): Job[] {
  return db.jobs.filter((job) => job.propertyId === propertyId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function equipmentForProperty(db: Database, propertyId: string): InstalledEquipment[] {
  return db.equipment
    .filter((unit) => unit.propertyId === propertyId)
    .sort((a, b) => (a.brand ?? "").localeCompare(b.brand ?? ""));
}

export function eventsForEquipment(db: Database, equipmentId: string): EquipmentEvent[] {
  return db.equipmentEvents.filter((event) => event.equipmentId === equipmentId).sort((a, b) => b.at.localeCompare(a.at));
}

export function appointmentsForJob(db: Database, jobId: string): Appointment[] {
  return db.appointments
    .filter((appointment) => appointment.jobId === jobId)
    .sort((a, b) => a.date.localeCompare(b.date) || a.windowStart.localeCompare(b.windowStart));
}

export function appointmentsOn(db: Database, date: string): Appointment[] {
  return db.appointments
    .filter((appointment) => appointment.date === date && appointment.status !== "canceled")
    .sort((a, b) => a.windowStart.localeCompare(b.windowStart));
}

export function appointmentsBetween(db: Database, start: string, end: string): Appointment[] {
  return db.appointments
    .filter((appointment) => appointment.date >= start && appointment.date <= end && appointment.status !== "canceled")
    .sort((a, b) => a.date.localeCompare(b.date) || a.windowStart.localeCompare(b.windowStart));
}

function upsert<T extends { id: string }>(rows: T[], row: T): T[] {
  return rows.some((item) => item.id === row.id) ? rows.map((item) => (item.id === row.id ? row : item)) : [...rows, row];
}

export function saveAccount(db: Database, account: Account): Database {
  return { ...db, accounts: upsert(db.accounts, account) };
}

export function saveContact(db: Database, contact: Contact): Database {
  const contacts = contact.primary
    ? db.contacts.map((item) => (item.accountId === contact.accountId && item.id !== contact.id ? { ...item, primary: false } : item))
    : db.contacts;
  return { ...db, contacts: upsert(contacts, contact) };
}

export function saveProperty(db: Database, property: Property): Database {
  return { ...db, properties: upsert(db.properties, property) };
}

export function saveJobRecord(db: Database, job: Job): Database {
  return { ...db, jobs: upsert(db.jobs, job) };
}

export function saveAppointment(db: Database, appointment: Appointment): Database {
  let jobs = db.jobs;
  const job = jobById(db, appointment.jobId);
  if (job && job.status === "new" && appointment.status === "scheduled") {
    jobs = upsert(jobs, { ...job, status: "scheduled", updatedAt: appointment.updatedAt });
  }
  return { ...db, jobs, appointments: upsert(db.appointments, appointment) };
}

export function removeJob(db: Database, jobId: string): Database {
  return {
    ...db,
    jobs: db.jobs.filter((job) => job.id !== jobId),
    appointments: db.appointments.filter((appointment) => appointment.jobId !== jobId),
  };
}

/** Move the visit on site and the job into progress. The copilot log then runs on that job. */
export function beginAppointment(db: Database, appointmentId: string, at: string): { db: Database; jobId: string | null } {
  const appointment = db.appointments.find((item) => item.id === appointmentId);
  if (!appointment) return { db, jobId: null };
  const job = jobById(db, appointment.jobId);
  if (!job) return { db, jobId: null };
  const firstOpen = job.status === "new" || job.status === "scheduled" || job.status === "on_hold";
  const nextJob: Job = {
    ...job,
    status: "in_progress",
    startedAt: firstOpen ? at : job.startedAt || at,
    endedAt: null,
    updatedAt: at,
  };
  const nextAppointment: Appointment =
    appointment.status === "done" || appointment.status === "canceled"
      ? appointment
      : { ...appointment, status: "on_site", updatedAt: at };
  const correlationId = `visit-${appointment.id}`;
  let next: Database = {
    ...db,
    jobs: upsert(db.jobs, nextJob),
    appointments: upsert(db.appointments, nextAppointment),
  };
  next = appendEvent(next, {
    actor: USER_ACTOR,
    at,
    type: "job.started",
    entityType: "job",
    entityId: job.id,
    accountId: job.accountId,
    propertyId: job.propertyId,
    jobId: job.id,
    appointmentId: appointment.id,
    before: { status: job.status },
    after: { status: "in_progress" },
    source: "ui",
    correlationId,
    summary: `James started ${job.problem || "a job"}`,
  });
  if (nextAppointment !== appointment) {
    next = appendEvent(next, {
      actor: USER_ACTOR,
      at,
      type: "appointment.onsite",
      entityType: "appointment",
      entityId: appointment.id,
      accountId: job.accountId,
      propertyId: job.propertyId,
      jobId: job.id,
      appointmentId: appointment.id,
      before: { status: appointment.status },
      after: { status: "on_site" },
      source: "ui",
      correlationId,
      summary: `James marked the visit on site`,
    });
  }
  return { jobId: job.id, db: next };
}

/**
 * Finish the copilot visit. The on-site appointment is done.
 * If another visit is still scheduled, the job stays scheduled. Otherwise it is completed.
 */
export function endVisit(db: Database, jobId: string, at: string): Database {
  const job = jobById(db, jobId);
  if (!job) return db;
  const finished = job.status === "completed" && job.summary ? job : completeJob(job, at);
  const appointments = db.appointments.map((appointment) =>
    appointment.jobId === jobId && appointment.status === "on_site" ? { ...appointment, status: "done" as const, updatedAt: at } : appointment,
  );
  const stillOpen = appointments.some(
    (appointment) => appointment.jobId === jobId && (appointment.status === "scheduled" || appointment.status === "en_route"),
  );
  const status = stillOpen ? "scheduled" : "completed";
  const nextJob = { ...finished, status, updatedAt: at } as Job;
  let next: Database = { ...db, appointments, jobs: upsert(db.jobs, nextJob) };
  next = appendEvent(next, {
    actor: USER_ACTOR,
    at,
    type: status === "completed" ? "job.completed" : "job.visit_ended",
    entityType: "job",
    entityId: job.id,
    accountId: job.accountId,
    propertyId: job.propertyId,
    jobId: job.id,
    before: { status: job.status },
    after: { status },
    source: "ui",
    correlationId: `end-${job.id}-${at}`,
    summary: status === "completed" ? `James completed ${job.problem || "the job"}` : `James ended the visit. Another appointment is still on the book`,
  });
  return next;
}

function sameUnit(unit: InstalledEquipment, plate: Equipment): boolean {
  if (plate.serial && unit.serial && plate.serial.trim().toLowerCase() === unit.serial.trim().toLowerCase()) return true;
  if (!plate.serial && plate.model && unit.model && plate.brand && unit.brand) {
    return plate.model === unit.model && plate.brand === unit.brand;
  }
  return false;
}

/** Copy a nameplate capture onto the property's equipment list and append history. */
export function recordNameplate(db: Database, job: Job, at: string): Database {
  const jobs = upsert(db.jobs, job);
  const plate = job.equipment;
  if (!job.propertyId || !plate) return { ...db, jobs };
  const existing = db.equipment.find((unit) => unit.propertyId === job.propertyId && sameUnit(unit, plate));
  const id = existing?.id ?? `unit-${job.id}-${plate.serial ?? plate.model ?? "plate"}`;
  const unit: InstalledEquipment = {
    id,
    createdAt: existing?.createdAt ?? at,
    updatedAt: at,
    propertyId: job.propertyId,
    brand: plate.brand,
    model: plate.model,
    serial: plate.serial,
    manufactureDate: plate.manufactureDate,
    equipmentType: plate.equipmentType,
    btu: plate.btu,
    tonnage: plate.tonnage,
    refrigerant: plate.refrigerant,
    voltage: plate.voltage,
    phase: plate.phase,
    frequency: plate.frequency,
    electricalNotes: plate.electricalNotes,
    guessedFields: plate.guessedFields,
    notes: plate.notes ?? existing?.notes ?? "",
    locationNote: existing?.locationNote ?? "",
    seed: existing?.seed ?? false,
  };
  const event: EquipmentEvent = {
    id: `evt-${job.id}-${id}-${at}`,
    createdAt: at,
    equipmentId: id,
    jobId: job.id,
    at,
    summary: existing ? "Nameplate scanned again" : "Captured from the nameplate",
  };
  const already = db.equipmentEvents.some((item) => item.id === event.id);
  const property = db.properties.find((item) => item.id === job.propertyId);
  const where = property ? `${property.address.line1}` : "the property";
  let next: Database = {
    ...db,
    jobs,
    equipment: upsert(db.equipment, unit),
    equipmentEvents: already ? db.equipmentEvents : [...db.equipmentEvents, event],
  };
  next = appendEvent(next, {
    actor: AGENT_ACTOR,
    at,
    type: "equipment.saved",
    entityType: "equipment",
    entityId: unit.id,
    accountId: job.accountId,
    propertyId: job.propertyId,
    jobId: job.id,
    before: existing ?? null,
    after: unit,
    source: "agent_tool",
    correlationId: `plate-${job.id}`,
    summary: `Tech Copilot saved ${[plate.brand, plate.model].filter(Boolean).join(" ") || "equipment"} to ${where}`,
  });
  return next;
}

export function migrateV1Jobs(db: Database, legacy: unknown[]): Database {
  const incoming = legacy.filter(isJob).map((job) => normalizeJob(job));
  const ids = new Set(db.jobs.map((job) => job.id));
  return {
    ...db,
    jobs: [...db.jobs, ...incoming.filter((job) => !ids.has(job.id))],
    meta: { ...db.meta, schemaVersion: 3, migratedV1: true },
  };
}

export function withSeed(db: Database, now: Date): Database {
  const seed = seedDatabase(now);
  const add = <T extends { id: string }>(current: T[], incoming: T[]) => {
    const ids = new Set(current.map((row) => row.id));
    return [...current, ...incoming.filter((row) => !ids.has(row.id))];
  };
  return {
    accounts: add(db.accounts, seed.accounts),
    contacts: add(db.contacts, seed.contacts),
    properties: add(db.properties, seed.properties),
    equipment: add(db.equipment, seed.equipment),
    equipmentEvents: add(db.equipmentEvents, seed.equipmentEvents),
    jobs: add(db.jobs, seed.jobs),
    appointments: add(db.appointments, seed.appointments),
    events: add(db.events ?? [], seed.events ?? []),
    meta: { schemaVersion: 3, seeded: true, migratedV1: db.meta.migratedV1 },
  };
}

function dropSeed<T extends { seed?: boolean }>(rows: T[]): T[] {
  return rows.filter((row) => !row.seed);
}

export function resetSeed(db: Database, now: Date): Database {
  const stripped: Database = {
    accounts: dropSeed(db.accounts),
    contacts: dropSeed(db.contacts),
    properties: dropSeed(db.properties),
    equipment: dropSeed(db.equipment),
    equipmentEvents: db.equipmentEvents.filter((event) => dropSeed(db.equipment).some((unit) => unit.id === event.equipmentId) || db.jobs.some((job) => !job.seed && job.id === event.jobId)),
    jobs: dropSeed(db.jobs),
    appointments: dropSeed(db.appointments),
    events: dropSeed(db.events ?? []),
    meta: { ...db.meta, seeded: false },
  };
  // Equipment events that belonged only to seed units are dropped above when the unit is gone.
  const keptUnitIds = new Set(stripped.equipment.map((unit) => unit.id));
  stripped.equipmentEvents = db.equipmentEvents.filter((event) => keptUnitIds.has(event.equipmentId) && !db.equipment.find((unit) => unit.id === event.equipmentId)?.seed);
  return withSeed(stripped, now);
}

export function toExport(db: Database, exportedAt: string): CrmExport {
  return {
    schemaVersion: 3,
    exportedAt,
    accounts: db.accounts,
    contacts: db.contacts,
    properties: db.properties,
    equipment: db.equipment,
    equipmentEvents: db.equipmentEvents,
    jobs: db.jobs,
    appointments: db.appointments,
    events: db.events ?? [],
  };
}

function isArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

export function fromExport(raw: unknown): Database | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Partial<CrmExport>;
  if (record.schemaVersion !== 2 && record.schemaVersion !== 3) return null;
  if (!isArray(record.accounts) || !isArray(record.contacts) || !isArray(record.properties)) return null;
  if (!isArray(record.equipment) || !isArray(record.equipmentEvents) || !isArray(record.jobs) || !isArray(record.appointments)) return null;
  const jobs = record.jobs.filter(isJob).map((job) => normalizeJob(job));
  return {
    accounts: record.accounts as Account[],
    contacts: record.contacts as Contact[],
    properties: record.properties as Property[],
    equipment: record.equipment as InstalledEquipment[],
    equipmentEvents: record.equipmentEvents as EquipmentEvent[],
    jobs,
    appointments: record.appointments as Appointment[],
    events: isArray(record.events) ? (record.events as Database["events"]) : [],
    meta: { schemaVersion: 3, seeded: true, migratedV1: true },
  };
}

export function searchRecords(db: Database, query: string): SearchHit[] {
  const text = query.trim().toLowerCase();
  if (!text) return [];
  const digits = text.replace(/\D/g, "");
  const hits: SearchHit[] = [];
  for (const account of db.accounts) {
    const contacts = contactsForAccount(db, account.id);
    const properties = propertiesForAccount(db, account.id);
    const blob = [
      account.name,
      account.notes,
      account.tags.join(" "),
      formatAddress(account.billingAddress),
      ...contacts.flatMap((contact) => [contact.name, contact.email, contact.notes, ...contact.phones.map((phone) => phone.number)]),
      ...properties.flatMap((property) => [property.name, formatAddress(property.address), property.accessNotes]),
    ]
      .join(" ")
      .toLowerCase();
    const phones = contacts.flatMap((contact) => contact.phones.map((phone) => phone.number.replace(/\D/g, ""))).join(" ");
    if (blob.includes(text) || (digits.length >= 3 && phones.includes(digits))) {
      const where = properties[0] ? formatAddress(properties[0].address) : formatAddress(account.billingAddress);
      hits.push({
        id: account.id,
        href: `#/account/${account.id}`,
        title: account.name,
        detail: where,
      });
    }
  }
  for (const job of db.jobs) {
    if (!job.problem.toLowerCase().includes(text)) continue;
    const account = accountById(db, job.accountId);
    hits.push({
      id: job.id,
      href: `#/work/${job.id}`,
      title: job.problem,
      detail: account?.name ?? "Unscheduled",
    });
  }
  return hits.slice(0, 24);
}

export function prepareDatabase(existing: Database, legacy: unknown[], now: Date): Database {
  let next = existing.meta.migratedV1 ? existing : migrateV1Jobs(existing, legacy);
  if (!existing.meta.migratedV1 && legacy.length === 0) next = { ...next, meta: { ...next.meta, migratedV1: true } };
  if (!next.meta.seeded) next = withSeed(next, now);
  if (next.accounts.some((account) => account.seed)) {
    const current = next.events ?? [];
    const seeded = current.filter((event) => event.seed);
    const hasStory = seeded.some((event) => event.type === "appointment.scheduled" || event.type === "note.added");
    if (!hasStory) {
      next = { ...next, events: [...current.filter((event) => !event.seed), ...seedHistory(next)] };
    }
  }
  return next;
}

export function relationProblems(db: Database): string[] {
  const problems: string[] = [];
  const accounts = new Set(db.accounts.map((account) => account.id));
  const properties = new Set(db.properties.map((property) => property.id));
  const contacts = new Set(db.contacts.map((contact) => contact.id));
  const jobs = new Set(db.jobs.map((job) => job.id));
  const units = new Set(db.equipment.map((unit) => unit.id));
  for (const contact of db.contacts) if (!accounts.has(contact.accountId)) problems.push(`contact ${contact.id}`);
  for (const property of db.properties) if (!accounts.has(property.accountId)) problems.push(`property ${property.id}`);
  for (const unit of db.equipment) if (!properties.has(unit.propertyId)) problems.push(`equipment ${unit.id}`);
  for (const event of db.equipmentEvents) if (!units.has(event.equipmentId)) problems.push(`event ${event.id}`);
  for (const job of db.jobs) {
    if (job.accountId && !accounts.has(job.accountId)) problems.push(`job account ${job.id}`);
    if (job.propertyId && !properties.has(job.propertyId)) problems.push(`job property ${job.id}`);
    if (job.contactId && !contacts.has(job.contactId)) problems.push(`job contact ${job.id}`);
  }
  for (const appointment of db.appointments) if (!jobs.has(appointment.jobId)) problems.push(`appointment ${appointment.id}`);
  return problems;
}

export function todayDate(now = new Date()): string {
  return localDate(now);
}
