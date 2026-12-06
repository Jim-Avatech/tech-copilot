import { describe, expect, it } from "vitest";
import { attachEquipment } from "../model/job";
import { buildEquipmentCard, demoEquipment } from "../logic/nameplate";
import { beginAppointment, emptyDatabase, prepareDatabase, recordNameplate } from "./book";
import { AGENT_ACTOR, appendEvent, isUndone, undoEvent, USER_ACTOR } from "./events";
import { seedDatabase } from "./seed";

const NOW = new Date(2026, 5, 15, 9, 0, 0);

describe("event log", () => {
  it("appends without rewriting earlier events and keeps actor, source, and correlation", () => {
    const first = appendEvent(emptyDatabase(), {
      id: "e1",
      at: "2026-06-15T12:00:00.000Z",
      actor: USER_ACTOR,
      type: "note.added",
      entityType: "account",
      entityId: "acct",
      accountId: "acct",
      source: "ui",
      correlationId: "turn-1",
      summary: "James added a note",
    });
    const second = appendEvent(first, {
      id: "e2",
      at: "2026-06-15T12:01:00.000Z",
      actor: AGENT_ACTOR,
      type: "agent.spoke",
      entityType: "job",
      entityId: "job",
      jobId: "job",
      source: "agent_tool",
      correlationId: "turn-1",
      summary: "Tech Copilot suggested a filter change",
    });
    expect(first.events).toHaveLength(1);
    expect(second.events.map((event) => event.id)).toEqual(["e1", "e2"]);
    expect(second.events[0]).toEqual(first.events[0]);
    expect(second.events[1]?.actorType).toBe("agent");
    expect(second.events[1]?.actorName).toBe("Tech Copilot");
    expect(second.events.every((event) => event.correlationId === "turn-1")).toBe(true);
  });

  it("undoes a nameplate save with a compensating event and restores the property", () => {
    let db = seedDatabase(NOW);
    const started = beginAppointment(db, "seed-appt-vasquez", "2026-06-15T14:00:00.000Z");
    db = started.db;
    const job = db.jobs.find((item) => item.id === "seed-job-vasquez");
    const plate = demoEquipment();
    const withPlate = attachEquipment(job!, plate, buildEquipmentCard(plate, "diagnostic"), "2026-06-15T14:10:00.000Z");
    const before = db.equipment.length;
    db = recordNameplate(db, withPlate, "2026-06-15T14:10:00.000Z");
    const saved = db.events.find((event) => event.type === "equipment.saved" && event.jobId === "seed-job-vasquez");
    expect(saved?.actorType).toBe("agent");
    expect(saved?.source).toBe("agent_tool");
    expect(saved?.summary).toMatch(/Tech Copilot saved/);
    expect(saved?.summary).toMatch(/418 Maple Ave/);
    expect(db.equipment.length).toBe(before + 1);

    const undone = undoEvent(db, saved!.id, "2026-06-15T14:11:00.000Z", USER_ACTOR);
    expect(isUndone(undone, saved!.id)).toBe(true);
    expect(undone.events.at(-1)?.undoes).toBe(saved!.id);
    expect(undone.events.at(-1)?.actorName).toBe("James");
    expect(undone.events.at(-1)?.correlationId).toBe(saved?.correlationId);
    expect(undone.equipment.some((unit) => unit.model === "58STA090-10114")).toBe(false);
    expect(undoEvent(undone, saved!.id, "2026-06-15T14:12:00.000Z").events).toHaveLength(undone.events.length);
  });

  it("keeps seeded history and migrates a book that has no events yet", () => {
    const seeded = seedDatabase(NOW);
    expect(seeded.events.length).toBeGreaterThan(5);
    expect(seeded.events.some((event) => event.summary.startsWith("System added"))).toBe(false);
    expect(seeded.events.some((event) => event.actorName === "James" && event.type === "appointment.scheduled")).toBe(true);
    expect(seeded.events.some((event) => event.actorName === "Tech Copilot" && event.type === "equipment.saved")).toBe(true);
    const legacy = { ...seeded, events: [] as typeof seeded.events };
    const prepared = prepareDatabase(legacy, [], NOW);
    expect(prepared.jobs).toHaveLength(seeded.jobs.length);
    expect(prepared.events.length).toBeGreaterThan(0);
    expect(prepared.accounts.find((account) => account.id === "seed-acct-vasquez")?.name).toBe("Elena Vasquez");
  });

  it("undoes a reading the agent logged on a job", () => {
    const seeded = seedDatabase(NOW);
    const job = seeded.jobs.find((item) => item.id === "seed-job-vasquez");
    if (!job) throw new Error("missing job");
    const reading = { id: "m1", order: 1, at: "2026-06-15T14:00:00.000Z", kind: "flame_current" as const, label: "Flame sensor", value: 0.4, unit: "µA", raw: "0.4", derived: false };
    const withReading = { ...job, measurements: [reading] };
    const logged = appendEvent(
      { ...seeded, jobs: seeded.jobs.map((item) => (item.id === job.id ? withReading : item)) },
      {
        id: "read-1",
        at: "2026-06-15T14:00:00.000Z",
        actor: AGENT_ACTOR,
        type: "reading.logged",
        entityType: "job",
        entityId: job.id,
        jobId: job.id,
        accountId: job.accountId,
        before: { measurements: [] },
        after: { measurements: [reading] },
        source: "agent_tool",
        correlationId: "read-seed-job-vasquez",
        summary: "Tech Copilot logged Flame sensor: 0.4 µA",
      },
    );
    const undone = undoEvent(logged, "read-1", "2026-06-15T14:01:00.000Z", USER_ACTOR);
    expect(isUndone(undone, "read-1")).toBe(true);
    expect(undone.jobs.find((item) => item.id === job.id)?.measurements).toEqual([]);
    expect(undone.events.at(-1)?.actorName).toBe("James");
  });
});
