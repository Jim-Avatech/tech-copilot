import { describe, expect, it } from "vitest";
import { extractJson, scriptedSpec, validateSpec } from "./genui";

describe("generative UI specs", () => {
  it("accepts a checklist and rejects HTML or unknown types", () => {
    const ok = validateSpec({ type: "checklist", id: "a", title: "Steps", items: [{ id: "1", label: "Look" }] });
    expect(ok?.type).toBe("checklist");
    expect(validateSpec({ type: "html", id: "x", html: "<script>" })).toBeNull();
    expect(validateSpec({ type: "card", id: "c", title: "Hi", body: "There" })?.type).toBe("card");
  });

  it("pulls JSON out of a fenced reply", () => {
    const parsed = extractJson('Sure\n```json\n{"type":"form","id":"s","title":"Static","fields":[{"id":"a","label":"Supply"}]}\n```');
    expect(validateSpec(parsed)?.type).toBe("form");
  });

  it("scripts a heat-pump checklist and a static-pressure form without a key", () => {
    expect(scriptedSpec("make me a checklist for a heat pump not cooling")?.type).toBe("checklist");
    expect(scriptedSpec("give me a form to record static pressure readings")?.type).toBe("form");
    expect(scriptedSpec("hello")).toBeNull();
  });
});
