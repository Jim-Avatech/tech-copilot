import type { Job } from "../model/types";
import type { Database, InstalledEquipment } from "./types";

export type ActorType = "user" | "agent" | "system";
export type EventSource = "ui" | "voice" | "agent_tool" | "import" | "seed";

export interface Actor {
  type: ActorType;
  id: string;
  name: string;
}

export const USER_ACTOR: Actor = { type: "user", id: "user-james", name: "James" };
export const AGENT_ACTOR: Actor = { type: "agent", id: "agent-copilot", name: "Tech Copilot" };
export const SYSTEM_ACTOR: Actor = { type: "system", id: "system", name: "System" };

/** Append-only activity record. Undo writes a new event; nothing is deleted. */
export interface DomainEvent {
  id: string;
  at: string;
  actorType: ActorType;
  actorId: string;
  actorName: string;
  type: string;
  entityType: string;
  entityId: string;
  accountId: string | null;
  propertyId: string | null;
  jobId: string | null;
  appointmentId: string | null;
  before: unknown;
  after: unknown;
  source: EventSource;
  correlationId: string;
  undoes: string | null;
  summary: string;
  seed: boolean;
}

export interface EventDraft {
  actor?: Actor;
  type: string;
  entityType: string;
  entityId: string;
  accountId?: string | null;
  propertyId?: string | null;
  jobId?: string | null;
  appointmentId?: string | null;
  before?: unknown;
  after?: unknown;
  source?: EventSource;
  correlationId?: string;
  undoes?: string | null;
  summary: string;
  seed?: boolean;
  at?: string;
  id?: string;
}

export function appendEvent(db: Database, draft: EventDraft): Database {
  const actor = draft.actor ?? USER_ACTOR;
  const event: DomainEvent = {
    id: draft.id ?? crypto.randomUUID(),
    at: draft.at ?? new Date().toISOString(),
    actorType: actor.type,
    actorId: actor.id,
    actorName: actor.name,
    type: draft.type,
    entityType: draft.entityType,
    entityId: draft.entityId,
    accountId: draft.accountId ?? null,
    propertyId: draft.propertyId ?? null,
    jobId: draft.jobId ?? null,
    appointmentId: draft.appointmentId ?? null,
    before: draft.before ?? null,
    after: draft.after ?? null,
    source: draft.source ?? "ui",
    correlationId: draft.correlationId ?? crypto.randomUUID(),
    undoes: draft.undoes ?? null,
    summary: draft.summary,
    seed: draft.seed ?? false,
  };
  return { ...db, events: [...(db.events ?? []), event] };
}

export function eventsFor(db: Database, entityType: string, entityId: string): DomainEvent[] {
  return (db.events ?? [])
    .filter((event) => event.entityType === entityType && event.entityId === entityId || related(event, entityType, entityId))
    .sort((a, b) => b.at.localeCompare(a.at));
}

function related(event: DomainEvent, entityType: string, entityId: string): boolean {
  if (entityType === "account") return event.accountId === entityId;
  if (entityType === "property") return event.propertyId === entityId;
  if (entityType === "job") return event.jobId === entityId;
  if (entityType === "appointment") return event.appointmentId === entityId;
  return false;
}

export function isUndone(db: Database, eventId: string): boolean {
  return (db.events ?? []).some((event) => event.undoes === eventId);
}

function upsert<T extends { id: string }>(rows: T[], row: T): T[] {
  return rows.some((item) => item.id === row.id) ? rows.map((item) => (item.id === row.id ? row : item)) : [...rows, row];
}

function restore(db: Database, event: DomainEvent): Database {
  if (event.entityType === "equipment") {
    if (event.before == null) return { ...db, equipment: db.equipment.filter((unit) => unit.id !== event.entityId) };
    return { ...db, equipment: upsert(db.equipment, event.before as InstalledEquipment) };
  }
  if (event.entityType === "job" && event.before && typeof event.before === "object") {
    const job = db.jobs.find((item) => item.id === event.entityId);
    if (!job) return db;
    return { ...db, jobs: upsert(db.jobs, { ...job, ...(event.before as Partial<Job>) }) };
  }
  if (event.entityType === "appointment" && event.before && typeof event.before === "object") {
    return {
      ...db,
      appointments: db.appointments.map((item) => (item.id === event.entityId ? { ...item, ...(event.before as object) } : item)),
    };
  }
  return db;
}

/** Undo by appending a compensating event and restoring the previous snapshot. */
export function undoEvent(db: Database, eventId: string, at: string, actor: Actor = USER_ACTOR): Database {
  const original = (db.events ?? []).find((event) => event.id === eventId);
  if (!original || original.undoes || isUndone(db, eventId)) return db;
  const restored = restore(db, original);
  return appendEvent(restored, {
    actor,
    at,
    type: `${original.type}.undone`,
    entityType: original.entityType,
    entityId: original.entityId,
    accountId: original.accountId,
    propertyId: original.propertyId,
    jobId: original.jobId,
    appointmentId: original.appointmentId,
    before: original.after,
    after: original.before,
    source: "ui",
    correlationId: original.correlationId,
    undoes: original.id,
    summary: `${actor.name} undid “${original.summary}”`,
    seed: false,
  });
}

/** Believable history for the sample book, stable ids so a re-seed does not duplicate. */
export function seedHistory(db: Database): DomainEvent[] {
  const events: DomainEvent[] = [];
  const push = (draft: EventDraft) => {
    const actor = draft.actor ?? SYSTEM_ACTOR;
    events.push({
      id: draft.id ?? `seed-log-${draft.entityId}-${draft.type}`,
      at: draft.at ?? new Date().toISOString(),
      actorType: actor.type,
      actorId: actor.id,
      actorName: actor.name,
      type: draft.type,
      entityType: draft.entityType,
      entityId: draft.entityId,
      accountId: draft.accountId ?? null,
      propertyId: draft.propertyId ?? null,
      jobId: draft.jobId ?? null,
      appointmentId: draft.appointmentId ?? null,
      before: draft.before ?? null,
      after: draft.after ?? null,
      source: "seed",
      correlationId: draft.correlationId ?? `seed-${draft.entityId}`,
      undoes: null,
      summary: draft.summary,
      seed: true,
    });
  };

  const stamp = (date: string, time: string, dayOffset = 0) => {
    const [year, month, day] = date.split("-").map(Number);
    const [hour, minute] = time.split(":").map(Number);
    return new Date(year || 1970, (month || 1) - 1, (day || 1) + dayOffset, hour || 9, minute || 0).toISOString();
  };

  for (const appointment of db.appointments.filter((item) => item.seed)) {
    const job = db.jobs.find((item) => item.id === appointment.jobId);
    const account = db.accounts.find((item) => item.id === job?.accountId);
    const who = account?.name ?? "a customer";
    const problem = job?.problem.split(".")[0] ?? "a visit";
    if (appointment.status === "done") {
      push({
        id: `seed-log-done-${appointment.id}`,
        actor: USER_ACTOR,
        at: stamp(appointment.date, appointment.windowEnd),
        type: "appointment.completed",
        entityType: "appointment",
        entityId: appointment.id,
        accountId: job?.accountId ?? null,
        propertyId: job?.propertyId ?? null,
        jobId: appointment.jobId,
        appointmentId: appointment.id,
        summary: `James finished “${problem}” with ${who}`,
        correlationId: `seed-visit-${appointment.id}`,
      });
      continue;
    }
    push({
      id: `seed-log-sched-${appointment.id}`,
      actor: USER_ACTOR,
      at: stamp(appointment.date, "09:00", -3),
      type: "appointment.scheduled",
      entityType: "appointment",
      entityId: appointment.id,
      accountId: job?.accountId ?? null,
      propertyId: job?.propertyId ?? null,
      jobId: appointment.jobId,
      appointmentId: appointment.id,
      summary: `James scheduled ${who} · ${problem}`,
      correlationId: `seed-visit-${appointment.id}`,
    });
  }

  const notes: EventDraft[] = [
    {
      id: "seed-log-note-elena",
      actor: USER_ACTOR,
      at: stamp(db.appointments.find((item) => item.id === "seed-appt-vasquez")?.date ?? "2026-01-01", "18:10", -2),
      type: "note.added",
      entityType: "account",
      entityId: "seed-acct-vasquez",
      accountId: "seed-acct-vasquez",
      summary: "James noted that Elena prefers a text before arrival",
    },
    {
      id: "seed-log-note-shah",
      actor: USER_ACTOR,
      at: stamp(db.appointments.find((item) => item.id === "seed-appt-oak14")?.date ?? "2026-01-01", "17:40", -4),
      type: "note.added",
      entityType: "account",
      entityId: "seed-acct-shah",
      accountId: "seed-acct-shah",
      summary: "James noted to bill Priya, not the tenant in unit B",
    },
    {
      id: "seed-log-note-tran",
      actor: USER_ACTOR,
      at: stamp(db.appointments.find((item) => item.id === "seed-appt-tran")?.date ?? "2026-01-01", "15:05", -1),
      type: "note.added",
      entityType: "property",
      entityId: "seed-prop-tran",
      accountId: "seed-acct-tran",
      propertyId: "seed-prop-tran",
      summary: "James noted the lockbox code for Linh Tran’s new house",
    },
  ];
  for (const note of notes) {
    if (!db.accounts.some((account) => account.id === note.accountId)) continue;
    push(note);
  }

  const today = db.appointments.find((item) => item.id === "seed-appt-vasquez")?.date ?? db.appointments[0]?.date ?? "2026-01-01";
  const plates: { id: string; at: string }[] = [
    { id: "seed-unit-hale", at: stamp(today, "08:05", 0) },
    { id: "seed-unit-ortiz", at: stamp(today, "11:40", -18) },
    { id: "seed-unit-cafe", at: stamp(today, "09:15", -11) },
  ];
  for (const plate of plates) {
    const unit = db.equipment.find((item) => item.id === plate.id);
    if (!unit) continue;
    const property = db.properties.find((item) => item.id === unit.propertyId);
    const account = db.accounts.find((item) => item.id === property?.accountId);
    push({
      id: `seed-log-plate-${unit.id}`,
      actor: AGENT_ACTOR,
      at: plate.at,
      type: "equipment.saved",
      entityType: "equipment",
      entityId: unit.id,
      accountId: account?.id ?? null,
      propertyId: unit.propertyId,
      summary: `Tech Copilot saved ${unit.brand} ${unit.model} on ${property?.address.line1 ?? "the property"}`,
      correlationId: `seed-plate-${unit.id}`,
    });
  }

  return events;
}
