import { describe, expect, it } from "vitest";
import { applyUtterance, createJob } from "../model/job";
import { demoEquipment } from "../logic/nameplate";
import { attachEquipment } from "../model/job";
import { buildEquipmentCard } from "../logic/nameplate";
import {
  appointmentsOn,
  beginAppointment,
  emptyDatabase,
  endVisit,
  equipmentForProperty,
  fromExport,
  jobsForAccount,
  migrateV1Jobs,
  prepareDatabase,
  recordNameplate,
  relationProblems,
  resetSeed,
  toExport,
  withSeed,
} from "./book";
import { localDate } from "./dates";
import { seedDatabase } from "./seed";

const NOW = new Date(2026, 5, 15, 9, 30, 0);

describe("crm book", () => {
  it("seeds a linked book with appointments today and later this week", () => {
    const db = seedDatabase(NOW);
    expect(db.accounts.length).toBeGreaterThanOrEqual(8);
    expect(db.accounts.some((account) => account.type === "commercial")).toBe(true);
    expect(db.accounts.some((account) => account.tags.includes("landlord"))).toBe(true);
    expect(relationProblems(db)).toEqual([]);
    const today = appointmentsOn(db, localDate(NOW));
    expect(today.map((appointment) => appointment.id)).toContain("seed-appt-vasquez");
    expect(today.length).toBeGreaterThanOrEqual(3);
    const later = db.appointments.filter((appointment) => appointment.date > localDate(NOW) && appointment.status === "scheduled");
    expect(later.length).toBeGreaterThanOrEqual(3);
    const shahProps = db.properties.filter((property) => property.accountId === "seed-acct-shah");
    expect(shahProps).toHaveLength(2);
    const shahContacts = db.contacts.filter((contact) => contact.accountId === "seed-acct-shah");
    expect(shahContacts.map((contact) => contact.role)).toEqual(expect.arrayContaining(["owner", "tenant"]));
  });

  it("migrates a v1 copilot job without dropping the log", () => {
    const legacy = createJob("diagnostic", { id: "legacy-1", now: "2026-02-02T15:00:00.000Z" });
    const withLog = applyUtterance(legacy, "No heat call. Flame sensor reading is 0.4 microamps.", "2026-02-02T15:05:00.000Z").job;
    const migrated = migrateV1Jobs(emptyDatabase(), [{ ...withLog, schemaVersion: 1, status: "active" }]);
    const job = migrated.jobs.find((item) => item.id === "legacy-1");
    expect(job?.status).toBe("in_progress");
    expect(job?.schemaVersion).toBe(2);
    expect(job?.accountId).toBeNull();
    expect(job?.transcript[0]?.text).toMatch(/No heat/);
    expect(job?.measurements[0]?.value).toBe(0.4);
    expect(migrated.meta.migratedV1).toBe(true);
    const again = migrateV1Jobs(migrated, [{ ...withLog, schemaVersion: 1, status: "active" }]);
    expect(again.jobs.filter((item) => item.id === "legacy-1")).toHaveLength(1);
  });

  it("starts and finishes a visit, and keeps the job open when another appointment remains", () => {
    let db = seedDatabase(NOW);
    const started = beginAppointment(db, "seed-appt-vasquez", "2026-06-15T14:00:00.000Z");
    db = started.db;
    expect(started.jobId).toBe("seed-job-vasquez");
    expect(db.jobs.find((job) => job.id === "seed-job-vasquez")?.status).toBe("in_progress");
    expect(db.appointments.find((appointment) => appointment.id === "seed-appt-vasquez")?.status).toBe("on_site");

    db = endVisit(db, "seed-job-vasquez", "2026-06-15T15:00:00.000Z");
    expect(db.appointments.find((appointment) => appointment.id === "seed-appt-vasquez")?.status).toBe("done");
    expect(db.jobs.find((job) => job.id === "seed-job-vasquez")?.status).toBe("completed");

    const north = beginAppointment(db, "seed-appt-north", "2026-06-18T13:00:00.000Z");
    db = north.db;
    db = {
      ...db,
      appointments: db.appointments.map((appointment) =>
        appointment.id === "seed-appt-north-return"
          ? appointment
          : appointment.id === "seed-appt-cafe"
            ? { ...appointment, jobId: "seed-job-north", date: "2026-06-20", status: "scheduled" as const }
            : appointment,
      ),
    };
    db = endVisit(db, "seed-job-north", "2026-06-18T16:00:00.000Z");
    expect(db.jobs.find((job) => job.id === "seed-job-north")?.status).toBe("scheduled");
    expect(db.jobs.find((job) => job.id === "seed-job-north")?.summary).not.toBeNull();
  });

  it("files a nameplate scan on the property and keeps history", () => {
    let db = seedDatabase(NOW);
    const started = beginAppointment(db, "seed-appt-vasquez", "2026-06-15T14:00:00.000Z");
    db = started.db;
    const job = db.jobs.find((item) => item.id === "seed-job-vasquez");
    expect(job).toBeTruthy();
    const plate = demoEquipment();
    const withPlate = attachEquipment(job!, plate, buildEquipmentCard(plate, "diagnostic"), "2026-06-15T14:10:00.000Z");
    db = recordNameplate(db, withPlate, "2026-06-15T14:10:00.000Z");
    const units = equipmentForProperty(db, "seed-prop-vasquez");
    expect(units.map((item) => item.model)).toContain("58STA090-10114");
    expect(units[0]?.guessedFields).toContain("manufactureDate");
    expect(db.equipmentEvents.some((event) => event.summary === "Captured from the nameplate")).toBe(true);
    db = recordNameplate(db, withPlate, "2026-06-15T14:20:00.000Z");
    expect(equipmentForProperty(db, "seed-prop-vasquez")).toHaveLength(1);
    expect(db.equipmentEvents.filter((event) => event.equipmentId === units[0]?.id).length).toBeGreaterThanOrEqual(2);
  });

  it("round-trips an export and resets demo rows without dropping a real job", () => {
    const seeded = seedDatabase(NOW);
    const legacy = createJob("maintenance", { id: "real-job", now: "2026-04-01T12:00:00.000Z", status: "completed" });
    const db = migrateV1Jobs(seeded, [legacy]);
    const exported = JSON.parse(JSON.stringify(toExport(db, "2026-06-15T12:00:00.000Z")));
    const imported = fromExport(exported);
    expect(imported?.jobs.some((job) => job.id === "real-job")).toBe(true);
    expect(fromExport({ schemaVersion: 1 })).toBeNull();
    const reset = resetSeed(db, NOW);
    expect(reset.jobs.some((job) => job.id === "real-job")).toBe(true);
    expect(reset.jobs.some((job) => job.id === "seed-job-vasquez")).toBe(true);
    expect(jobsForAccount(reset, "seed-acct-vasquez").length).toBeGreaterThan(0);
    expect(relationProblems(reset)).toEqual([]);
  });

  it("prepares a first run by migrating and seeding once", () => {
    const legacy = createJob("diagnostic", { id: "kept", now: "2026-01-01T00:00:00.000Z" });
    const first = prepareDatabase(emptyDatabase(), [legacy], NOW);
    expect(first.meta.seeded).toBe(true);
    expect(first.meta.migratedV1).toBe(true);
    expect(first.jobs.some((job) => job.id === "kept")).toBe(true);
    expect(first.accounts.length).toBeGreaterThan(0);
    const second = prepareDatabase(first, [legacy], NOW);
    expect(second.jobs.filter((job) => job.id === "kept")).toHaveLength(1);
    expect(second.accounts).toHaveLength(first.accounts.length);
  });

  it("does not duplicate seed rows that are already present", () => {
    const once = withSeed(emptyDatabase(), NOW);
    const twice = withSeed(once, NOW);
    expect(twice.accounts).toHaveLength(once.accounts.length);
    expect(twice.appointments).toHaveLength(once.appointments.length);
  });
});
