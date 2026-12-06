import { describe, expect, it } from "vitest";
import { buildEquipmentCard, decodeSerialDate, demoEquipment, equipmentFromRead, parseNameplateJson } from "./nameplate";

describe("nameplate", () => {
  it("interprets a Carrier serial as week-year and labels it a guess", () => {
    const decoded = decodeSerialDate("Carrier", "3206A17345", 2026);
    expect(decoded?.label).toBe("August 2006 (week 32)");
    expect(decoded?.guessed).toBe(true);
    expect(decodeSerialDate("Bryant", "9923", 2026)?.label).toMatch(/1999/);
    expect(decodeSerialDate("Goodman", "1403", 2026)?.label).toBe("March 2014");
    expect(decodeSerialDate("Lennox", "3206A17345", 2026)).toBeNull();
    expect(decodeSerialDate("Carrier", "ABC", 2026)).toBeNull();
  });

  it("parses a model JSON payload and decodes a missing date", () => {
    const parsed = parseNameplateJson(
      'Sure.\n```json\n{"brand":"Carrier","model":"58STA090-10114","serial":"3206A17345","equipmentType":"furnace","btu":"88000","voltage":"115","guessedFields":[],"notes":null}\n```',
    );
    expect(parsed?.brand).toBe("Carrier");
    expect(parsed?.equipmentType).toBe("furnace");
    const equipment = equipmentFromRead(parsed!, null);
    expect(equipment.manufactureDate).toMatch(/2006/);
    expect(equipment.guessedFields).toContain("manufactureDate");
    expect(equipment.model).toBe("58STA090-10114");
  });

  it("builds a furnace card and a different AC checklist", () => {
    const furnace = buildEquipmentCard(demoEquipment(), "diagnostic");
    expect(furnace.headline).toBe("Carrier furnace");
    expect(furnace.specs.find((spec) => spec.label === "Built")?.guessed).toBe(true);
    expect(furnace.failures.join(" ")).toMatch(/Flame sensor/);
    expect(furnace.checklist.join(" ")).toMatch(/Flame sensor/);
    expect(furnace.disclaimer).toMatch(/Interpreted/);

    const cooling = buildEquipmentCard(
      { ...demoEquipment(), brand: "Trane", equipmentType: "air_conditioner", refrigerant: "R-410A", guessedFields: [] },
      "diagnostic",
    );
    expect(cooling.failures.join(" ")).toMatch(/capacitor/i);
    expect(cooling.checklist.join(" ")).toMatch(/superheat|subcool/i);
    expect(cooling.checklist.join(" ")).not.toMatch(/Flame sensor/);
  });
});
