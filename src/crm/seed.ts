import { createJob } from "../model/job";
import type { Job, JobSummary, JobType, Priority } from "../model/types";
import { seedHistory } from "./events";
import { addDays, localDate } from "./dates";
import type { Account, Address, Appointment, Contact, Database, EquipmentEvent, InstalledEquipment, Property } from "./types";

const TECH = "Alex Rivera";

function address(line1: string, city = "Cedar Bend", postalCode = "43000", line2 = ""): Address {
  return { line1, line2, city, region: "OH", postalCode };
}

function iso(date: Date, time = "12:00"): string {
  const [hour, minute] = time.split(":");
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Number(hour), Number(minute), 0, 0);
  return copy.toISOString();
}

function account(partial: Omit<Account, "createdAt" | "updatedAt" | "seed"> & { at: string }): Account {
  const { at, ...rest } = partial;
  return { ...rest, createdAt: at, updatedAt: at, seed: true };
}

function contact(partial: Omit<Contact, "createdAt" | "updatedAt" | "seed" | "notes"> & { at: string; notes?: string }): Contact {
  const { at, notes = "", ...rest } = partial;
  return { ...rest, notes, createdAt: at, updatedAt: at, seed: true };
}

function property(partial: Omit<Property, "createdAt" | "updatedAt" | "seed"> & { at: string }): Property {
  const { at, ...rest } = partial;
  return { ...rest, createdAt: at, updatedAt: at, seed: true };
}

function unit(partial: Omit<InstalledEquipment, "createdAt" | "updatedAt" | "seed" | "guessedFields" | "notes" | "locationNote" | "electricalNotes" | "phase" | "frequency" | "voltage" | "refrigerant" | "tonnage" | "btu" | "manufactureDate"> & {
  at: string;
  guessedFields?: string[];
  notes?: string;
  locationNote?: string;
  electricalNotes?: string | null;
  phase?: string | null;
  frequency?: string | null;
  voltage?: string | null;
  refrigerant?: string | null;
  tonnage?: string | null;
  btu?: string | null;
  manufactureDate?: string | null;
}): InstalledEquipment {
  const { at, ...rest } = partial;
  return {
    guessedFields: [],
    notes: "",
    locationNote: "",
    electricalNotes: null,
    phase: "1",
    frequency: "60 Hz",
    voltage: null,
    refrigerant: null,
    tonnage: null,
    btu: null,
    manufactureDate: null,
    ...rest,
    createdAt: at,
    updatedAt: at,
    seed: true,
  };
}

function event(equipmentId: string, at: string, summary: string, jobId: string | null = null): EquipmentEvent {
  return { id: `seed-evt-${equipmentId}`, createdAt: at, equipmentId, jobId, at, summary };
}

function job(partial: {
  id: string;
  at: string;
  type: JobType;
  status: Job["status"];
  accountId: string;
  propertyId: string;
  contactId: string;
  problem: string;
  priority?: Priority;
  demo?: boolean;
  summary?: JobSummary | null;
  endedAt?: string | null;
}): Job {
  const base = createJob(partial.type, { id: partial.id, now: partial.at, status: partial.status, demo: partial.demo });
  return {
    ...base,
    accountId: partial.accountId,
    propertyId: partial.propertyId,
    contactId: partial.contactId,
    problem: partial.problem,
    priority: partial.priority ?? "normal",
    summary: partial.summary ?? null,
    endedAt: partial.endedAt ?? null,
    seed: true,
    demoBeat: partial.demo ? 0 : base.demoBeat,
  };
}

function appointment(partial: Omit<Appointment, "createdAt" | "updatedAt" | "seed" | "tech"> & { at: string; tech?: string }): Appointment {
  const { at, tech = TECH, ...rest } = partial;
  return { ...rest, tech, createdAt: at, updatedAt: at, seed: true };
}

function summary(problem: string, notes: string, at: string): JobSummary {
  return {
    equipment: problem,
    findings: [],
    measurements: [],
    workDone: [notes],
    recommendations: ["No extra follow-up flagged from this visit."],
    customerNotes: notes,
    generatedAt: at,
  };
}

/** Built-in book of fake customers. Dates are relative to `now` so Today is never empty. */
export function seedDatabase(now: Date): Database {
  const opened = iso(addDays(now, -40), "09:00");
  const today = localDate(now);
  const tomorrow = localDate(addDays(now, 1));
  const plus2 = localDate(addDays(now, 2));
  const plus3 = localDate(addDays(now, 3));
  const plus4 = localDate(addDays(now, 4));
  const ago6 = localDate(addDays(now, -6));
  const ago20 = localDate(addDays(now, -20));
  const morning = iso(now, "07:30");

  const accounts: Account[] = [
    account({ id: "seed-acct-vasquez", at: opened, name: "Elena Vasquez", type: "residential", billingAddress: address("418 Maple Ave"), tags: ["maintenance-plan"], notes: "Prefers a text before arrival." }),
    account({ id: "seed-acct-hale", at: opened, name: "Marcus Hale", type: "residential", billingAddress: address("90 Birch St", "Cedar Bend", "43002"), tags: ["residential"], notes: "" }),
    account({ id: "seed-acct-shah", at: opened, name: "Priya Shah", type: "residential", billingAddress: address("12 Oak St"), tags: ["landlord"], notes: "Owns the duplex at 12 and 14 Oak. Bills to 12." }),
    account({ id: "seed-acct-cafe", at: opened, name: "Oak Street Cafe", type: "commercial", billingAddress: address("200 Oak St"), tags: ["commercial"], notes: "Roof access from the alley ladder. Ask for Sam before going up." }),
    account({ id: "seed-acct-dental", at: opened, name: "Harbor Dental", type: "commercial", billingAddress: address("15 Clinic Dr", "Cedar Bend", "43004"), tags: ["commercial"], notes: "Work before the office opens when you can." }),
    account({ id: "seed-acct-northwind", at: opened, name: "Northwind Property Group", type: "commercial", billingAddress: address("900 Harbor Ave", "Cedar Bend", "43008"), tags: ["landlord", "commercial"], notes: "Invoices go to Dana, not the tenants." }),
    account({ id: "seed-acct-ortiz", at: opened, name: "Ben Ortiz", type: "residential", billingAddress: address("77 Cedar Ln"), tags: ["residential"], notes: "" }),
    account({ id: "seed-acct-tran", at: opened, name: "Linh Tran", type: "residential", billingAddress: address("5 Willow Ct", "Cedar Bend", "43001"), tags: ["install"], notes: "New construction. Lockbox on the front." }),
    account({ id: "seed-acct-alvarez", at: opened, name: "Alvarez household", type: "residential", billingAddress: address("64 Pine St"), tags: ["maintenance-plan"], notes: "" }),
    account({ id: "seed-acct-reed", at: opened, name: "Reed Storage", type: "commercial", billingAddress: address("40 Industrial Pkwy", "Cedar Bend", "43011"), tags: ["commercial"], notes: "Small warehouse. Office is on the south end." }),
  ];

  const contacts: Contact[] = [
    contact({ id: "seed-contact-elena", at: opened, accountId: "seed-acct-vasquez", name: "Elena Vasquez", phones: [{ label: "Mobile", number: "(614) 555-0142" }, { label: "Home", number: "(614) 555-0190" }], email: "elena.vasquez@example.com", role: "owner", primary: true }),
    contact({ id: "seed-contact-marcus", at: opened, accountId: "seed-acct-hale", name: "Marcus Hale", phones: [{ label: "Mobile", number: "(614) 555-0177" }], email: "marcus.hale@example.com", role: "owner", primary: true }),
    contact({ id: "seed-contact-priya", at: opened, accountId: "seed-acct-shah", name: "Priya Shah", phones: [{ label: "Mobile", number: "(614) 555-0114" }], email: "priya.shah@example.com", role: "owner", primary: true, notes: "Landlord. Call her, not the tenant, for approvals." }),
    contact({ id: "seed-contact-unitb", at: opened, accountId: "seed-acct-shah", name: "Chris Adelayo", phones: [{ label: "Mobile", number: "(614) 555-0166" }], email: "chris.adelayo@example.com", role: "tenant", primary: false, notes: "Lives in 14 Oak, unit B. Home after 4." }),
    contact({ id: "seed-contact-sam", at: opened, accountId: "seed-acct-cafe", name: "Sam Okonkwo", phones: [{ label: "Work", number: "(614) 555-0133" }], email: "sam@oakstreetcafe.example", role: "owner", primary: true }),
    contact({ id: "seed-contact-ap-cafe", at: opened, accountId: "seed-acct-cafe", name: "Riley Chen", phones: [{ label: "Work", number: "(614) 555-0134" }], email: "ap@oakstreetcafe.example", role: "ap", primary: false }),
    contact({ id: "seed-contact-dental", at: opened, accountId: "seed-acct-dental", name: "Dr. Helen Cho", phones: [{ label: "Office", number: "(614) 555-0188" }], email: "office@harbordental.example", role: "owner", primary: true }),
    contact({ id: "seed-contact-dana", at: opened, accountId: "seed-acct-northwind", name: "Dana Cho", phones: [{ label: "Mobile", number: "(614) 555-0108" }], email: "dana.cho@northwind.example", role: "property_manager", primary: true }),
    contact({ id: "seed-contact-ben", at: opened, accountId: "seed-acct-ortiz", name: "Ben Ortiz", phones: [{ label: "Mobile", number: "(614) 555-0121" }], email: "ben.ortiz@example.com", role: "owner", primary: true }),
    contact({ id: "seed-contact-linh", at: opened, accountId: "seed-acct-tran", name: "Linh Tran", phones: [{ label: "Mobile", number: "(614) 555-0194" }], email: "linh.tran@example.com", role: "owner", primary: true }),
    contact({ id: "seed-contact-alvarez", at: opened, accountId: "seed-acct-alvarez", name: "Rosa Alvarez", phones: [{ label: "Mobile", number: "(614) 555-0155" }], email: "rosa.alvarez@example.com", role: "owner", primary: true }),
    contact({ id: "seed-contact-mateo", at: opened, accountId: "seed-acct-alvarez", name: "Mateo Alvarez", phones: [{ label: "Mobile", number: "(614) 555-0156" }], email: "mateo.alvarez@example.com", role: "spouse", primary: false }),
    contact({ id: "seed-contact-reed", at: opened, accountId: "seed-acct-reed", name: "Jordan Reed", phones: [{ label: "Mobile", number: "(614) 555-0170" }], email: "jordan@reedstorage.example", role: "owner", primary: true }),
  ];

  const properties: Property[] = [
    property({ id: "seed-prop-vasquez", at: opened, accountId: "seed-acct-vasquez", name: "House", address: address("418 Maple Ave"), accessNotes: "Gate code 1492. Friendly dog in the yard. Furnace is in the basement by the water heater." }),
    property({ id: "seed-prop-hale", at: opened, accountId: "seed-acct-hale", name: "House", address: address("90 Birch St", "Cedar Bend", "43002"), accessNotes: "Side door. Condenser is on the north wall. Filter is in the hallway closet." }),
    property({ id: "seed-prop-oak12", at: opened, accountId: "seed-acct-shah", name: "12 Oak", address: address("12 Oak St"), accessNotes: "Priya's side of the duplex. Furnace in a first-floor closet." }),
    property({ id: "seed-prop-oak14", at: opened, accountId: "seed-acct-shah", name: "14 Oak, unit B", address: address("14 Oak St", "Cedar Bend", "43000", "Unit B"), accessNotes: "Tenant Chris. Knock, don't use the landlord key unless Priya says so. Air handler is in the hall closet." }),
    property({ id: "seed-prop-cafe", at: opened, accountId: "seed-acct-cafe", name: "Cafe", address: address("200 Oak St"), accessNotes: "Package unit on the roof. Alley ladder. Tell Sam before you go up." }),
    property({ id: "seed-prop-dental", at: opened, accountId: "seed-acct-dental", name: "Clinic", address: address("15 Clinic Dr", "Cedar Bend", "43004"), accessNotes: "Two splits. Mechanical room is behind reception. Patients in the building after 8." }),
    property({ id: "seed-prop-north-a", at: opened, accountId: "seed-acct-northwind", name: "Harbor Court A", address: address("18 Harbor Ct"), accessNotes: "Common mechanical room in the basement. Dana has the key." }),
    property({ id: "seed-prop-north-b", at: opened, accountId: "seed-acct-northwind", name: "Harbor Court B", address: address("20 Harbor Ct"), accessNotes: "Boiler and two furnaces. Call Dana from the lot." }),
    property({ id: "seed-prop-ortiz", at: opened, accountId: "seed-acct-ortiz", name: "House", address: address("77 Cedar Ln"), accessNotes: "Garage keypad 4410. Furnace in the garage attic access." }),
    property({ id: "seed-prop-tran", at: opened, accountId: "seed-acct-tran", name: "New house", address: address("5 Willow Ct", "Cedar Bend", "43001"), accessNotes: "Lockbox 2208 on the front rail. Electric furnace and heat pump, not started up yet." }),
    property({ id: "seed-prop-alvarez", at: opened, accountId: "seed-acct-alvarez", name: "House", address: address("64 Pine St"), accessNotes: "Filter is a 16x25x1 in the return at the top of the basement stairs." }),
    property({ id: "seed-prop-reed", at: opened, accountId: "seed-acct-reed", name: "Warehouse", address: address("40 Industrial Pkwy", "Cedar Bend", "43011"), accessNotes: "Office door faces the parking lot. RTU over the office, not the storage bay." }),
  ];

  const equipment: InstalledEquipment[] = [
    unit({ id: "seed-unit-hale", at: opened, propertyId: "seed-prop-hale", brand: "Goodman", model: "GSX140361", serial: "1406B18221", manufactureDate: "June 2014", equipmentType: "air_conditioner", tonnage: "3 ton", refrigerant: "R-410A", voltage: "208/230 V", locationNote: "North side of the house" }),
    unit({ id: "seed-unit-oak14", at: opened, propertyId: "seed-prop-oak14", brand: "Lennox", model: "ML180UH070", serial: "5618C00912", equipmentType: "furnace", btu: "70,000 in", voltage: "115 V", locationNote: "Hall closet" }),
    unit({ id: "seed-unit-cafe", at: opened, propertyId: "seed-prop-cafe", brand: "Carrier", model: "48TCED08", serial: "1120G44510", equipmentType: "package_unit", tonnage: "7.5 ton", refrigerant: "R-410A", voltage: "208/230 V", phase: "3", locationNote: "Roof" }),
    unit({ id: "seed-unit-dental", at: opened, propertyId: "seed-prop-dental", brand: "Trane", model: "4TTR4036", serial: "1915A77820", equipmentType: "air_conditioner", tonnage: "3 ton", refrigerant: "R-410A", voltage: "208/230 V", locationNote: "West condenser, operatory wing" }),
    unit({ id: "seed-unit-ortiz", at: opened, propertyId: "seed-prop-ortiz", brand: "Carrier", model: "59TP6A060", serial: "2319A10028", manufactureDate: "March 2019", equipmentType: "furnace", btu: "60,000 in", voltage: "115 V", locationNote: "Garage attic" }),
    unit({ id: "seed-unit-reed", at: opened, propertyId: "seed-prop-reed", brand: "York", model: "ZX08", serial: "W0E1234567", equipmentType: "package_unit", tonnage: "7.5 ton", refrigerant: "R-410A", voltage: "460 V", phase: "3", locationNote: "Roof over the office" }),
  ];

  const equipmentEvents: EquipmentEvent[] = equipment.map((item) => event(item.id, item.createdAt, "On file when the customer was added"));

  const jobs: Job[] = [
    job({ id: "seed-job-vasquez", at: iso(now, "08:00"), type: "diagnostic", status: "scheduled", accountId: "seed-acct-vasquez", propertyId: "seed-prop-vasquez", contactId: "seed-contact-elena", problem: "No heat. Furnace starts, then the burners quit.", priority: "high", demo: true }),
    job({ id: "seed-job-hale", at: iso(now, "10:30"), type: "maintenance", status: "scheduled", accountId: "seed-acct-hale", propertyId: "seed-prop-hale", contactId: "seed-contact-marcus", problem: "Spring AC maintenance. Last year's capacitor was borderline." }),
    job({ id: "seed-job-oak14", at: iso(now, "13:00"), type: "diagnostic", status: "scheduled", accountId: "seed-acct-shah", propertyId: "seed-prop-oak14", contactId: "seed-contact-unitb", problem: "No cooling in unit B. Indoor fan runs, outdoor unit is quiet.", priority: "high" }),
    job({ id: "seed-job-filter", at: morning, type: "maintenance", status: "completed", accountId: "seed-acct-alvarez", propertyId: "seed-prop-alvarez", contactId: "seed-contact-alvarez", problem: "Drop off filters and confirm the return size.", endedAt: morning, summary: summary("Filter drop-off", "Left a box of 16x25x1 filters and showed Rosa where the return is.", morning) }),
    job({ id: "seed-job-tran", at: iso(addDays(now, 1), "09:00"), type: "install", status: "scheduled", accountId: "seed-acct-tran", propertyId: "seed-prop-tran", contactId: "seed-contact-linh", problem: "Startup on a new heat pump and electric furnace.", priority: "high" }),
    job({ id: "seed-job-cafe", at: iso(addDays(now, 1), "14:00"), type: "maintenance", status: "scheduled", accountId: "seed-acct-cafe", propertyId: "seed-prop-cafe", contactId: "seed-contact-sam", problem: "Roof package-unit maintenance before the lunch rush season." }),
    job({ id: "seed-job-dental", at: iso(addDays(now, 2), "10:00"), type: "diagnostic", status: "scheduled", accountId: "seed-acct-dental", propertyId: "seed-prop-dental", contactId: "seed-contact-dental", problem: "Operatory wing is warm by noon. Other wing is fine." }),
    job({ id: "seed-job-north", at: iso(addDays(now, 3), "08:00"), type: "maintenance", status: "scheduled", accountId: "seed-acct-northwind", propertyId: "seed-prop-north-a", contactId: "seed-contact-dana", problem: "Fall furnace check on Harbor Court A, then a look at B if time allows." }),
    job({ id: "seed-job-reed", at: iso(addDays(now, 4), "09:00"), type: "diagnostic", status: "scheduled", accountId: "seed-acct-reed", propertyId: "seed-prop-reed", contactId: "seed-contact-reed", problem: "Office RTU short cycles in the afternoon." }),
    job({ id: "seed-job-ortiz", at: iso(addDays(now, -20), "11:00"), type: "maintenance", status: "completed", accountId: "seed-acct-ortiz", propertyId: "seed-prop-ortiz", contactId: "seed-contact-ben", problem: "Annual furnace tune-up.", endedAt: iso(addDays(now, -20), "12:10"), summary: summary("Carrier furnace", "Cleaned the flame sensor, replaced the filter, and temperature rise was inside the plate range.", iso(addDays(now, -20), "12:10")) }),
    job({ id: "seed-job-alvarez-past", at: iso(addDays(now, -6), "15:00"), type: "maintenance", status: "completed", accountId: "seed-acct-alvarez", propertyId: "seed-prop-alvarez", contactId: "seed-contact-alvarez", problem: "Maintenance-plan visit.", endedAt: iso(addDays(now, -6), "16:00"), summary: summary("Furnace maintenance", "Changed the filter and cleaned the flame sensor. No repairs.", iso(addDays(now, -6), "16:00")) }),
  ];

  const appointments: Appointment[] = [
    appointment({ id: "seed-appt-filter", at: morning, jobId: "seed-job-filter", date: today, windowStart: "07:30", windowEnd: "08:00", status: "done" }),
    appointment({ id: "seed-appt-vasquez", at: opened, jobId: "seed-job-vasquez", date: today, windowStart: "08:00", windowEnd: "10:00", status: "scheduled" }),
    appointment({ id: "seed-appt-hale", at: opened, jobId: "seed-job-hale", date: today, windowStart: "10:30", windowEnd: "12:00", status: "scheduled" }),
    appointment({ id: "seed-appt-oak14", at: opened, jobId: "seed-job-oak14", date: today, windowStart: "13:00", windowEnd: "15:00", status: "scheduled" }),
    appointment({ id: "seed-appt-tran", at: opened, jobId: "seed-job-tran", date: tomorrow, windowStart: "09:00", windowEnd: "13:00", status: "scheduled" }),
    appointment({ id: "seed-appt-cafe", at: opened, jobId: "seed-job-cafe", date: tomorrow, windowStart: "14:00", windowEnd: "16:00", status: "scheduled" }),
    appointment({ id: "seed-appt-dental", at: opened, jobId: "seed-job-dental", date: plus2, windowStart: "10:00", windowEnd: "12:00", status: "scheduled" }),
    appointment({ id: "seed-appt-north", at: opened, jobId: "seed-job-north", date: plus3, windowStart: "08:00", windowEnd: "11:00", status: "scheduled" }),
    appointment({ id: "seed-appt-reed", at: opened, jobId: "seed-job-reed", date: plus4, windowStart: "09:00", windowEnd: "11:00", status: "scheduled" }),
    appointment({ id: "seed-appt-ortiz", at: opened, jobId: "seed-job-ortiz", date: ago20, windowStart: "11:00", windowEnd: "13:00", status: "done" }),
    appointment({ id: "seed-appt-alvarez", at: opened, jobId: "seed-job-alvarez-past", date: ago6, windowStart: "15:00", windowEnd: "16:30", status: "done" }),
  ];

  const draft: Database = {
    accounts,
    contacts,
    properties,
    equipment,
    equipmentEvents,
    jobs,
    appointments,
    events: [],
    meta: { schemaVersion: 3, seeded: true, migratedV1: false },
  };
  return { ...draft, events: seedHistory(draft) };
}
