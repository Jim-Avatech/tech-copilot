import { describe, expect, it } from "vitest";
import { extractFromUtterance } from "./extract";

function kinds(text: string) {
  return extractFromUtterance(text).measurements.map((item) => ({
    kind: item.kind,
    label: item.label,
    value: item.value,
    unit: item.unit,
  }));
}

describe("extractFromUtterance", () => {
  it("pulls supply and return temperatures without doubling them", () => {
    const found = kinds("Supply temperature is 118 degrees. Return temperature is 70 degrees.");
    expect(found).toEqual([
      { kind: "temperature", label: "Supply air", value: 118, unit: "°F" },
      { kind: "temperature", label: "Return air", value: 70, unit: "°F" },
    ]);
  });

  it("reads superheat, subcool, static pressure, amps, and voltage", () => {
    expect(kinds("Superheat is 12 degrees and subcool is 10 degrees.")).toEqual([
      { kind: "superheat", label: "Superheat", value: 12, unit: "°F" },
      { kind: "subcool", label: "Subcool", value: 10, unit: "°F" },
    ]);
    expect(kinds("Total static is 0.82 inches of water column.")).toEqual([
      { kind: "static_pressure", label: "Static pressure", value: 0.82, unit: "in. w.c." },
    ]);
    expect(kinds("Static pressure is .5 in wc.")[0]).toMatchObject({ value: 0.5, kind: "static_pressure" });
    expect(kinds("Compressor is drawing 8.4 amps. Line voltage is 238 volts.")).toEqual([
      { kind: "current", label: "Compressor", value: 8.4, unit: "A" },
      { kind: "voltage", label: "Line voltage", value: 238, unit: "V" },
    ]);
  });

  it("reads suction and head pressure", () => {
    expect(kinds("Suction pressure is 118 psi and head pressure is 340 psi.")).toEqual([
      { kind: "pressure", label: "Suction pressure", value: 118, unit: "psi" },
      { kind: "pressure", label: "Head pressure", value: 340, unit: "psi" },
    ]);
  });

  it("reads flame current and does not treat a nameplate range as readings", () => {
    const parsed = extractFromUtterance("Temperature rise is 48 degrees. Nameplate rise is 40 to 70, so we are in range.");
    expect(parsed.measurements).toEqual([
      expect.objectContaining({ kind: "temperature_rise", label: "Temperature rise", value: 48, unit: "°F" }),
    ]);
    expect(parsed.findings.map((finding) => finding.text)).toContain("Temperature rise is within the nameplate range");
    const flame = extractFromUtterance("Flame sensor reading is 0.4 microamps.");
    expect(flame.measurements[0]).toMatchObject({ kind: "flame_current", label: "Flame sensor", value: 0.4, unit: "µA" });
  });

  it("records the flame-drop fault, a fouled sensor, and the cleaning", () => {
    const drop = extractFromUtterance("Gas valve opens. Flame lights for about three seconds and then drops out.");
    expect(drop.findings.map((finding) => finding.text)).toEqual(
      expect.arrayContaining(["Gas valve opens", "Flame lights, then drops out"]),
    );
    expect(drop.parts).toEqual([]);

    const fouled = extractFromUtterance("Pulled the flame sensor. It's coated in white oxide.");
    expect(fouled.findings.map((finding) => finding.text)).toContain("Flame sensor is coated in white oxide");
    expect(fouled.parts).toEqual([{ name: "Flame sensor", disposition: "inspected" }]);

    const cleaned = extractFromUtterance("Cleaned the flame sensor with a fine abrasive pad and reinstalled it.");
    expect(cleaned.parts).toEqual(
      expect.arrayContaining([
        { name: "Flame sensor", disposition: "cleaned" },
        { name: "Flame sensor", disposition: "reinstalled" },
      ]),
    );
  });

  it("flags a dirty filter as needing replacement and an aging unit", () => {
    const filter = extractFromUtterance("Filter is dirty. I recommended replacement.");
    expect(filter.findings.map((finding) => finding.text)).toContain("Filter is dirty");
    expect(filter.parts).toEqual([{ name: "Filter", disposition: "needed" }]);

    const age = extractFromUtterance("Unit is about fifteen years old. I suggested a maintenance plan.");
    expect(age.findings.map((finding) => finding.text)).toContain("Unit is about 15 years old");
    expect(age.actions).toEqual([{ text: "Suggested a maintenance plan" }]);
  });

  it("detects technician questions and ignores spec statements", () => {
    expect(extractFromUtterance("What should my superheat be on this?").question).toMatch(/superheat/i);
    expect(extractFromUtterance("What's the next step").question).toMatch(/next step/i);
    expect(extractFromUtterance("Should be at least 1.").question).toBeNull();
  });
});
