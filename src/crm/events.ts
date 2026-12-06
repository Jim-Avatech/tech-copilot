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
      at: draft.at ?? db.meta.schemaVersion ? new Date().toISOString() : new Date().toISOString(),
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

  for (const account of db.accounts.filter((item) => item.seed)) {
    push({
      id: `seed-log-account-${account.id}`,
      at: account.createdAt,
      type: "account.created",
      entityType: "account",
      entityId: account.id,
      accountId: account.id,
      summary: `System added ${account.name}`,
    });
  }

  for (const appointment of db.appointments.filter((item) => item.seed && item.status === "done")) {
    const job = db.jobs.find((item) => item.id === appointment.jobId);
    const account = db.accounts.find((item) => item.id === job?.accountId);
    push({
      id: `seed-log-done-${appointment.id}`,
      actor: USER_ACTOR,
      at: appointment.updatedAt,
      type: "appointment.completed",
      entityType: "appointment",
      entityId: appointment.id,
      accountId: job?.accountId ?? null,
      propertyId: job?.propertyId ?? null,
      jobId: appointment.jobId,
      appointmentId: appointment.id,
      summary: `James finished the visit with ${account?.name ?? "a customer"}`,
      correlationId: `seed-visit-${appointment.id}`,
    });
  }

  const hale = db.equipment.find((item) => item.id === "seed-unit-hale");
  if (hale) {
    push({
      id: "seed-log-unit-hale",
      at: hale.createdAt,
      type: "equipment.recorded",
      entityType: "equipment",
      entityId: hale.id,
      propertyId: hale.propertyId,
      accountId: "seed-acct-hale",
      summary: "System recorded Goodman GSX140361 on 90 Birch St",
    });
  }

  return events;
}
