import { describe, expect, it } from "vitest";
import type { AnswerContext } from "./answer";
import { answerFromKnowledge } from "./answer";
import type { Measurement } from "../model/types";

function ctx(partial: Partial<AnswerContext> = {}): AnswerContext {
  return {
    type: "diagnostic",
    equipment: null,
    findings: [],
    measurements: [],
    ...partial,
  };
}

describe("answerFromKnowledge", () => {
  it("answers superheat as general guidance and refuses it on a furnace", () => {
    const general = answerFromKnowledge("what should my superheat be on this", ctx());
    expect(general).toMatch(/8 to 12/);
    expect(general).toMatch(/General guidance/);
    expect(general).toMatch(/Do not add refrigerant/);
    const furnace = answerFromKnowledge("what should my superheat be on this", ctx({
      equipment: {
        brand: "Carrier",
        model: "58STA",
        serial: null,
        manufactureDate: null,
        equipmentType: "furnace",
        btu: null,
        tonnage: null,
        refrigerant: null,
        voltage: null,
        phase: null,
        frequency: null,
        electricalNotes: null,
        guessedFields: [],
        notes: null,
        photoThumb: null,
      },
    }));
    expect(furnace).toMatch(/furnace/i);
    expect(furnace).toMatch(/do not apply/i);
  });

  it("uses the weak flame reading in the next answer", () => {
    const measurement: Measurement = {
      id: "m",
      at: "2026-01-01T00:00:00.000Z",
      order: 1,
      kind: "flame_current",
      label: "Flame sensor",
      value: 0.4,
      unit: "µA",
      raw: "",
      derived: false,
    };
    const answer = answerFromKnowledge("What should flame current be on this?", ctx({ measurements: [measurement] }));
    expect(answer).toMatch(/0\.4/);
    expect(answer).toMatch(/microamp/i);
    expect(answer).toMatch(/General guidance/);
  });

  it("leads with the safe action for gas and points at the sensor next", () => {
    expect(answerFromKnowledge("I smell gas, what now?", ctx())).toMatch(/^If you smell gas/);
    const next = answerFromKnowledge("what's the next step", ctx({
      findings: [{ id: "f", at: "2026-01-01T00:00:00.000Z", order: 1, text: "Flame lights, then drops out", severity: "fault", raw: "" }],
    }));
    expect(next).toMatch(/flame sensor/i);
  });
});
