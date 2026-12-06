import { describe, expect, it } from "vitest";
import { seedDatabase } from "../crm/seed";
import { inferJob, placeForProperty } from "./context";

const db = seedDatabase(new Date(2026, 11, 6, 9, 0, 0));

describe("job context", () => {
  it("trusts a simulated arrival", () => {
    const result = inferJob(db, new Date(2026, 11, 6, 15, 0), null, "seed-job-vasquez");
    expect(result.status).toBe("sure");
    if (result.status === "sure") {
      expect(result.jobId).toBe("seed-job-vasquez");
      expect(result.label).toBe("On site · Elena Vasquez · 418 Maple Ave");
      expect(result.confidence).toBe("high");
    }
  });

  it("matches GPS to the nearest property", () => {
    const here = placeForProperty("seed-prop-hale");
    const result = inferJob(db, new Date(2026, 11, 6, 15, 0), here, null);
    expect(result.status).toBe("sure");
    if (result.status === "sure") expect(result.jobId).toBe("seed-job-hale");
  });

  it("uses the schedule when one window contains now", () => {
    const result = inferJob(db, new Date(2026, 11, 6, 9, 0), null, null);
    expect(result.status).toBe("sure");
    if (result.status === "sure") expect(result.confidence).toBe("schedule");
  });

  it("asks when no window matches", () => {
    const result = inferJob(db, new Date(2026, 11, 6, 12, 10), null, null);
    expect(result.status).toBe("ask");
    if (result.status === "ask") expect(result.options.length).toBeGreaterThan(0);
  });
});
