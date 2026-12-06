import { extractFromUtterance } from "../logic/extract";
import { equipmentLabel, partLine } from "../logic/format";
import type {
  ActionRecord,
  AnswerSource,
  Equipment,
  EquipmentCard,
  Finding,
  Job,
  JobType,
  Measurement,
  PartRecord,
  QaEntry,
  TimelineItem,
  TranscriptSegment,
} from "./types";
import { SCHEMA_VERSION } from "./types";

export function createJob(
  type: JobType,
  opts?: { demo?: boolean; now?: string; id?: string; status?: Job["status"] },
): Job {
  const now = opts?.now ?? new Date().toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    id: opts?.id ?? crypto.randomUUID(),
    type,
    status: opts?.status ?? "in_progress",
    demo: Boolean(opts?.demo),
    demoBeat: 0,
    startedAt: now,
    endedAt: null,
    updatedAt: now,
    createdAt: now,
    nextOrder: 1,
    transcript: [],
    findings: [],
    measurements: [],
    parts: [],
    actions: [],
    qa: [],
    equipment: null,
    card: null,
    summary: null,
    accountId: null,
    propertyId: null,
    contactId: null,
    priority: "normal",
    problem: "",
    seed: false,
  };
}

interface Slot {
  id: string;
  order: number;
}

function sameMeasurement(existing: Measurement, next: { kind: Measurement["kind"]; label: string; value: number }): boolean {
  return existing.kind === next.kind && existing.label === next.label && Math.abs(existing.value - next.value) < 0.15;
}

export interface AppliedUtterance {
  job: Job;
  question: string | null;
}

export function applyUtterance(job: Job, text: string, at: string): AppliedUtterance {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned || job.status !== "in_progress") return { job, question: null };
  const lastTech = [...job.transcript].reverse().find((segment) => segment.speaker === "tech");
  if (lastTech && lastTech.text === cleaned) {
    const delta = new Date(at).getTime() - new Date(lastTech.at).getTime();
    if (Number.isFinite(delta) && delta >= 0 && delta < 4000) return { job, question: null };
  }

  const extracted = extractFromUtterance(cleaned);
  let cursor = job.nextOrder;
  const take = (): Slot => {
    const order = cursor++;
    return { id: `${job.id}-${order}`, order };
  };

  const transcriptSlot = take();
  const transcript: TranscriptSegment[] = [
    ...job.transcript,
    { id: transcriptSlot.id, order: transcriptSlot.order, at, speaker: "tech", text: cleaned },
  ];

  const findings = [...job.findings];
  for (const finding of extracted.findings) {
    if (findings.some((item) => item.text === finding.text)) continue;
    const slot = take();
    const record: Finding = { ...finding, id: slot.id, order: slot.order, at };
    findings.push(record);
  }

  const measurements = [...job.measurements];
  for (const measurement of extracted.measurements) {
    if (measurements.some((item) => sameMeasurement(item, measurement))) continue;
    const slot = take();
    const record: Measurement = { ...measurement, id: slot.id, order: slot.order, at, raw: cleaned };
    measurements.push(record);
  }
  deriveRise(measurements, take, at, cleaned);

  const parts = [...job.parts];
  for (const part of extracted.parts) {
    if (parts.some((item) => item.name === part.name && item.disposition === part.disposition)) continue;
    const slot = take();
    const record: PartRecord = { name: part.name, disposition: part.disposition, id: slot.id, order: slot.order, at };
    parts.push(record);
  }

  const actions = [...job.actions];
  for (const action of extracted.actions) {
    if (actions.some((item) => item.text === action.text)) continue;
    const slot = take();
    const record: ActionRecord = { text: action.text, id: slot.id, order: slot.order, at };
    actions.push(record);
  }

  return {
    job: {
      ...job,
      updatedAt: at,
      nextOrder: cursor,
      transcript,
      findings,
      measurements,
      parts,
      actions,
    },
    question: extracted.question,
  };
}

function deriveRise(measurements: Measurement[], take: () => Slot, at: string, raw: string) {
  const supply = [...measurements].reverse().find((item) => item.kind === "temperature" && item.label === "Supply air");
  const ret = [...measurements].reverse().find((item) => item.kind === "temperature" && item.label === "Return air");
  if (!supply || !ret) return;
  const value = Math.round((supply.value - ret.value) * 10) / 10;
  if (value <= 0 || value > 120) return;
  if (measurements.some((item) => item.kind === "temperature_rise" && Math.abs(item.value - value) < 0.2)) return;
  const slot = take();
  measurements.push({
    id: slot.id,
    order: slot.order,
    at,
    kind: "temperature_rise",
    label: "Temperature rise",
    value,
    unit: "°F",
    raw,
    derived: true,
  });
}

export function appendAnswer(job: Job, question: string, answer: string, source: AnswerSource, at: string): Job {
  if (job.status !== "in_progress") return job;
  let cursor = job.nextOrder;
  const qaSlot = cursor++;
  const saySlot = cursor++;
  const qa: QaEntry = {
    id: `${job.id}-${qaSlot}`,
    order: qaSlot,
    at,
    question,
    answer,
    source,
  };
  const spoken: TranscriptSegment = {
    id: `${job.id}-${saySlot}`,
    order: saySlot,
    at,
    speaker: "agent",
    text: answer,
  };
  return {
    ...job,
    nextOrder: cursor,
    updatedAt: at,
    qa: [...job.qa, qa],
    transcript: [...job.transcript, spoken],
  };
}

export function attachEquipment(job: Job, equipment: Equipment, card: EquipmentCard, at: string): Job {
  return { ...job, equipment, card, updatedAt: at };
}

export function markDemoBeat(job: Job, beat: number): Job {
  return { ...job, demoBeat: beat, updatedAt: job.updatedAt };
}

export function jobTitle(job: Job): string {
  if (job.equipment?.brand) {
    const kind = equipmentLabel(job.equipment.equipmentType);
    return kind === "equipment" ? job.equipment.brand : `${job.equipment.brand} ${kind}`;
  }
  if (job.demo) return "Demo furnace call";
  return "Open job";
}

export function jobTimeline(job: Job): TimelineItem[] {
  const items: TimelineItem[] = [
    ...job.findings.map(
      (finding): TimelineItem => ({
        type: "finding",
        at: finding.at,
        order: finding.order,
        text: finding.text,
        severity: finding.severity,
      }),
    ),
    ...job.measurements.map(
      (measurement): TimelineItem => ({
        type: "measurement",
        at: measurement.at,
        order: measurement.order,
        measurement,
      }),
    ),
    ...job.parts
      .filter((part) => part.disposition !== "failed")
      .map(
        (part): TimelineItem => ({
          type: "part",
          at: part.at,
          order: part.order,
          text: partLine(part),
        }),
      ),
    ...job.actions.map((action): TimelineItem => ({ type: "action", at: action.at, order: action.order, text: action.text })),
    ...job.qa.map(
      (entry): TimelineItem => ({
        type: "answer",
        at: entry.at,
        order: entry.order,
        question: entry.question,
        answer: entry.answer,
        source: entry.source,
      }),
    ),
  ];
  return items.sort((a, b) => a.order - b.order);
}

export function jobToExport(job: Job): Record<string, unknown> {
  const equipment = job.equipment
    ? {
        ...job.equipment,
        photoThumb: undefined,
        photoCaptured: Boolean(job.equipment.photoThumb),
      }
    : null;
  return { ...job, equipment };
}

const JOB_STATUSES = new Set([
  "active",
  "new",
  "scheduled",
  "in_progress",
  "on_hold",
  "completed",
  "canceled",
]);

/** Accepts a v1 copilot job or a v2 CRM job. v1 rows are normalized before use. */
export function isJob(value: unknown): value is Job {
  if (!value || typeof value !== "object") return false;
  const record = value as { schemaVersion?: number; id?: unknown; status?: string; transcript?: unknown; findings?: unknown; measurements?: unknown; parts?: unknown; actions?: unknown; qa?: unknown };
  const versionOk = record.schemaVersion === 1 || record.schemaVersion === SCHEMA_VERSION;
  return (
    versionOk &&
    typeof record.id === "string" &&
    typeof record.status === "string" &&
    JOB_STATUSES.has(record.status) &&
    Array.isArray(record.transcript) &&
    Array.isArray(record.findings) &&
    Array.isArray(record.measurements) &&
    Array.isArray(record.parts) &&
    Array.isArray(record.actions) &&
    Array.isArray(record.qa)
  );
}

export function normalizeJob(value: Job): Job {
  const raw = value as Omit<Job, "status"> & { status: string; accountId?: string | null; createdAt?: string };
  const mapped = raw.status === "active" ? "in_progress" : raw.status;
  return {
    ...raw,
    accountId: raw.accountId ?? null,
    propertyId: raw.propertyId ?? null,
    contactId: raw.contactId ?? null,
    priority: raw.priority ?? "normal",
    problem: raw.problem ?? "",
    seed: raw.seed ?? false,
    createdAt: raw.createdAt || raw.startedAt || raw.updatedAt,
    status: mapped as Job["status"],
    schemaVersion: SCHEMA_VERSION,
  };
}
