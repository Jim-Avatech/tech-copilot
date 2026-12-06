import type { DomainEvent } from "./events";
import type { EquipmentType, Job } from "../model/types";

export type AccountType = "residential" | "commercial";

export type ContactRole = "owner" | "tenant" | "property_manager" | "ap" | "spouse" | "other";

export type AppointmentStatus = "scheduled" | "en_route" | "on_site" | "done" | "canceled";

export interface Address {
  line1: string;
  line2: string;
  city: string;
  region: string;
  postalCode: string;
}

export interface Account {
  id: string;
  createdAt: string;
  updatedAt: string;
  name: string;
  type: AccountType;
  billingAddress: Address;
  tags: string[];
  notes: string;
  seed: boolean;
}

export interface PhoneNumber {
  label: string;
  number: string;
}

export interface Contact {
  id: string;
  createdAt: string;
  updatedAt: string;
  accountId: string;
  name: string;
  phones: PhoneNumber[];
  email: string;
  role: ContactRole;
  primary: boolean;
  notes: string;
  seed: boolean;
}

export interface Property {
  id: string;
  createdAt: string;
  updatedAt: string;
  accountId: string;
  name: string;
  address: Address;
  accessNotes: string;
  seed: boolean;
}

/** A piece of equipment installed at a property. Current specs, plus history in equipmentEvents. */
export interface InstalledEquipment {
  id: string;
  createdAt: string;
  updatedAt: string;
  propertyId: string;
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
  notes: string;
  locationNote: string;
  seed: boolean;
}

export interface EquipmentEvent {
  id: string;
  createdAt: string;
  equipmentId: string;
  jobId: string | null;
  at: string;
  summary: string;
}

export interface Appointment {
  id: string;
  createdAt: string;
  updatedAt: string;
  jobId: string;
  date: string;
  windowStart: string;
  windowEnd: string;
  tech: string;
  status: AppointmentStatus;
  seed: boolean;
}

export interface Meta {
  schemaVersion: 3;
  seeded: boolean;
  migratedV1: boolean;
}

export interface Database {
  accounts: Account[];
  contacts: Contact[];
  properties: Property[];
  equipment: InstalledEquipment[];
  equipmentEvents: EquipmentEvent[];
  jobs: Job[];
  appointments: Appointment[];
  /** Append-only activity. Missing on imports from schema 2. */
  events: DomainEvent[];
  meta: Meta;
}

export interface CrmExport {
  schemaVersion: 2 | 3;
  exportedAt: string;
  accounts: Account[];
  contacts: Contact[];
  properties: Property[];
  equipment: InstalledEquipment[];
  equipmentEvents: EquipmentEvent[];
  jobs: Job[];
  appointments: Appointment[];
  events?: DomainEvent[];
}

export interface SearchHit {
  id: string;
  href: string;
  title: string;
  detail: string;
}
