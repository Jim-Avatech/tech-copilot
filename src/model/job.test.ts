import { describe, expect, it, vi } from "vitest";
import { replayDemo } from "../logic/demo";
import { applyUtterance, createJob, isJob, jobTimeline, jobToExport } from "./job";
import { loadJobs, saveJobs } from "./storage";

describe("job model", () => {
  it("derives temperature rise once and exports without the photo", () => {
    const started = createJob("diagnostic", { now: "2026-01-15T15:00:00.000Z", id: "job-1" });
    const withTemps = applyUtterance(
      started,
      "Supply temperature is 118 degrees. Return temperature is 70 degrees.",
      "2026-01-15T15:01:00.000Z",
    ).job;
    const rise = withTemps.measurements.find((item) => item.kind === "temperature_rise");
    expect(rise).toMatchObject({ value: 48, derived: true, unit: "°F" });

    const again = applyUtterance(withTemps, "Temperature rise is 48 degrees.", "2026-01-15T15:02:00.000Z").job;
    expect(again.measurements.filter((item) => item.kind === "temperature_rise")).toHaveLength(1);

    const pictured = {
      ...again,
      equipment: {
        brand: "Carrier",
        model: "58STA",
        serial: "3206A17345",
        manufactureDate: null,
        equipmentType: "furnace" as const,
        btu: null,
        tonnage: null,
        refrigerant: null,
        voltage: null,
        phase: null,
        frequency: null,
        electricalNotes: null,
        guessedFields: [],
        notes: null,
        photoThumb: "data:image/jpeg;base64,abc",
      },
    };
    const exported = JSON.parse(JSON.stringify(jobToExport(pictured))) as { equipment: Record<string, unknown>; schemaVersion: number };
    expect(exported.schemaVersion).toBe(1);
    expect(exported.equipment.photoThumb).toBeUndefined();
    expect(exported.equipment.photoCaptured).toBe(true);
    expect(exported.equipment.brand).toBe("Carrier");
    expect(jobTimeline(again).some((item) => item.type === "measurement")).toBe(true);
  });

  it("round-trips jobs through storage and ignores corrupt payloads", () => {
    const memory = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => memory.set(key, value),
      removeItem: (key: string) => memory.delete(key),
    });
    try {
      const job = createJob("maintenance", { id: "stored", now: "2026-02-01T12:00:00.000Z" });
      saveJobs([job, { schemaVersion: 1, id: 5 } as never]);
      const loaded = loadJobs();
      expect(loaded.map((item) => item.id)).toEqual(["stored"]);
      expect(isJob(loaded[0])).toBe(true);
      expect(isJob({ schemaVersion: 1 })).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("demo replay", () => {
  const job = replayDemo();

  it("keeps the transcript and a structured no-heat log", () => {
    expect(job.demo).toBe(true);
    expect(job.status).toBe("completed");
    expect(job.transcript.some((segment) => /no heat/i.test(segment.text))).toBe(true);
    expect(job.measurements.map((item) => item.value)).toEqual(expect.arrayContaining([0.4, 3.2, 118, 70, 48]));
    expect(job.findings.map((item) => item.text).join(" ")).toMatch(/drops out/i);
    expect(job.findings.map((item) => item.text).join(" ")).toMatch(/coated/i);
    expect(job.findings.map((item) => item.text)).toContain("Unit is about 15 years old");
    expect(job.parts).toEqual(expect.arrayContaining([expect.objectContaining({ name: "Flame sensor", disposition: "cleaned" })]));
    expect(job.qa).toHaveLength(1);
    expect(job.qa[0]?.source).toBe("field-guide");
    expect(job.qa[0]?.answer).toMatch(/microamp/i);
  });

  it("builds an invoice-ready summary from that log", () => {
    const summary = job.summary;
    expect(summary).not.toBeNull();
    expect(summary?.equipment).toMatch(/Carrier/);
    expect(summary?.equipment).toMatch(/58STA/);
    expect(summary?.equipment).toMatch(/interpreted/i);
    expect(summary?.measurements.join(" ")).toMatch(/0\.4/);
    expect(summary?.workDone.join(" ")).toMatch(/flame sensor/i);
    expect(summary?.recommendations.join(" ")).toMatch(/maintenance plan/i);
    expect(summary?.recommendations.join(" ")).toMatch(/filter/i);
    expect(summary?.customerNotes).toMatch(/flame sensor/i);
    expect(summary?.customerNotes).toMatch(/filter/i);
    expect(summary?.customerNotes).toMatch(/maintenance plan/i);
  });
});
