export const SCHEMA_VERSION = 2 as const;

export type JobType = "diagnostic" | "maintenance" | "install" | "other";

export type JobStatus = "new" | "scheduled" | "in_progress" | "on_hold" | "completed" | "canceled";

export type Priority = "low" | "normal" | "high" | "emergency";

export type Severity = "info" | "watch" | "fault";

export type MeasurementKind =
  | "temperature"
  | "temperature_rise"
  | "pressure"
  | "static_pressure"
  | "superheat"
  | "subcool"
  | "current"
  | "flame_current"
  | "voltage";

export type PartDisposition =
  | "cleaned"
  | "replaced"
  | "installed"
  | "reinstalled"
  | "ordered"
  | "inspected"
  | "needed"
  | "failed";

export type EquipmentType =
  | "furnace"
  | "air_conditioner"
  | "heat_pump"
  | "air_handler"
  | "package_unit"
  | "unknown";

export type AnswerSource = "field-guide" | "gemini";

export interface TranscriptSegment {
  id: string;
  at: string;
  speaker: "tech" | "agent";
  text: string;
  order: number;
}

export interface Measurement {
  id: string;
  at: string;
  order: number;
  kind: MeasurementKind;
  label: string;
  value: number;
  unit: string;
  raw: string;
  derived: boolean;
}

export interface Finding {
  id: string;
  at: string;
  order: number;
  text: string;
  severity: Severity;
  raw: string;
}

export interface PartRecord {
  id: string;
  at: string;
  order: number;
  name: string;
  disposition: PartDisposition;
}

export interface ActionRecord {
  id: string;
  at: string;
  order: number;
  text: string;
}

export interface QaEntry {
  id: string;
  at: string;
  order: number;
  question: string;
  answer: string;
  source: AnswerSource;
}

export interface Equipment {
  brand: string | null;
  model: string | null;
  serial: string | null;
  manufactureDate: string | null;
  equipmentType: EquipmentType;
  btu: string | null;
  tonnage: string | null;
  refrigerant: string | null;
  voltage: string | null;
  phase: string | null;
  frequency: string | null;
  electricalNotes: string | null;
  guessedFields: string[];
  notes: string | null;
  /** Small JPEG data URL kept on the device. Omitted from JSON export. */
  photoThumb: string | null;
}

export interface SpecRow {
  label: string;
  value: string;
  guessed: boolean;
  hint?: string;
}

export interface EquipmentCard {
  headline: string;
  specs: SpecRow[];
  failures: string[];
  checklist: string[];
  checklistTitle: string;
  disclaimer: string;
}

export interface JobSummary {
  equipment: string;
  findings: string[];
  measurements: string[];
  workDone: string[];
  recommendations: string[];
  customerNotes: string;
  generatedAt: string;
}

export interface Job {
  schemaVersion: typeof SCHEMA_VERSION;
  id: string;
  type: JobType;
  status: JobStatus;
  demo: boolean;
  /** Next demo beat to play. Equals the beat count when the script has finished. */
  demoBeat: number;
  startedAt: string;
  endedAt: string | null;
  updatedAt: string;
  nextOrder: number;
  transcript: TranscriptSegment[];
  findings: Finding[];
  measurements: Measurement[];
  parts: PartRecord[];
  actions: ActionRecord[];
  qa: QaEntry[];
  equipment: Equipment | null;
  card: EquipmentCard | null;
  summary: JobSummary | null;
  /** Customer account. Null for a v1 import or an unscheduled visit. */
  accountId: string | null;
  propertyId: string | null;
  contactId: string | null;
  priority: Priority;
  problem: string;
  createdAt: string;
  /** True when the row came from the built-in demo book and can be reset. */
  seed: boolean;
}

export type TimelineItem =
  | { type: "finding"; at: string; order: number; text: string; severity: Severity }
  | { type: "measurement"; at: string; order: number; measurement: Measurement }
  | { type: "part"; at: string; order: number; text: string }
  | { type: "action"; at: string; order: number; text: string }
  | {
      type: "answer";
      at: string;
      order: number;
      question: string;
      answer: string;
      source: AnswerSource;
    };
