import type { Equipment, EquipmentCard, EquipmentType, JobType, SpecRow } from "../model/types";
import { equipmentLabel } from "./format";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export interface DecodedDate {
  label: string;
  guessed: true;
  note: string;
}

export interface NameplateRead {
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
  notes: string | null;
}

const EQUIPMENT_TYPES = new Set<EquipmentType>([
  "furnace",
  "air_conditioner",
  "heat_pump",
  "air_handler",
  "package_unit",
  "unknown",
]);

function expandYear(yy: number, nowYear: number): number | null {
  const recent = 2000 + yy;
  const older = 1900 + yy;
  if (recent <= nowYear + 1) return recent;
  if (older >= 1970 && older <= nowYear) return older;
  return null;
}

function monthFromWeek(week: number): string {
  const index = Math.min(12, Math.max(1, Math.ceil(week / 4.345))) - 1;
  return MONTHS[index] ?? "January";
}

function weekYear(week: number, year: number): string | null {
  if (week < 1 || week > 52) return null;
  return `${monthFromWeek(week)} ${year} (week ${week})`;
}

/**
 * Decode a manufacture date from a serial number.
 * The result is always a guess: schemes differ by era and plant, and a printed date wins.
 */
export function decodeSerialDate(brand: string, serial: string, nowYear = new Date().getFullYear()): DecodedDate | null {
  const normalizedBrand = brand.trim().toLowerCase();
  const normalizedSerial = serial.trim().toUpperCase();
  if (!normalizedBrand || !normalizedSerial) return null;
  const digits = normalizedSerial.match(/^(\d{2})(\d{2})/);
  if (!digits) return null;
  const first = Number(digits[1]);
  const second = Number(digits[2]);

  if (/carrier|bryant|payne|day\s*&?\s*night/.test(normalizedBrand)) {
    const yearForWeek = expandYear(second, nowYear);
    const preferred = yearForWeek && first >= 1 && first <= 52 ? weekYear(first, yearForWeek) : null;
    const flippedYear = expandYear(first, nowYear);
    const flipped = flippedYear && second >= 1 && second <= 52 ? weekYear(second, flippedYear) : null;
    const label = preferred ?? flipped;
    if (!label) return null;
    return {
      label,
      guessed: true,
      note: "Interpreted from the serial using the Carrier week-year pattern. A printed date on the plate wins.",
    };
  }

  if (/goodman|amana|janitrol/.test(normalizedBrand)) {
    const year = expandYear(first, nowYear);
    if (!year || second < 1 || second > 12) return null;
    return {
      label: `${MONTHS[second - 1]} ${year}`,
      guessed: true,
      note: "Interpreted from a Goodman-style year-month serial. A printed date on the plate wins.",
    };
  }

  return null;
}

function asString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase() === "null" || trimmed.toLowerCase() === "unknown" || trimmed === "n/a") return null;
  return trimmed;
}

export function parseNameplateJson(raw: string): NameplateRead | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  const typeText = asString(record.equipmentType)?.toLowerCase().replace(/[\s-]+/g, "_") ?? "unknown";
  const equipmentType: EquipmentType = EQUIPMENT_TYPES.has(typeText as EquipmentType) ? (typeText as EquipmentType) : "unknown";
  const guessedFields = Array.isArray(record.guessedFields)
    ? record.guessedFields.filter((item): item is string => typeof item === "string")
    : [];
  const mca = asString(record.mca);
  const mop = asString(record.mop);
  const rla = asString(record.rla);
  const electricalBits = [mca ? `MCA ${mca}` : null, mop ? `MOP ${mop}` : null, rla ? `RLA ${rla}` : null].filter(
    (item): item is string => Boolean(item),
  );
  const electrical = asString(record.electricalNotes) ?? (electricalBits.length ? electricalBits.join(", ") : null);

  return {
    brand: asString(record.brand),
    model: asString(record.model),
    serial: asString(record.serial),
    manufactureDate: asString(record.manufactureDate),
    equipmentType,
    btu: asString(record.btu),
    tonnage: asString(record.tonnage),
    refrigerant: asString(record.refrigerant),
    voltage: asString(record.voltage),
    phase: asString(record.phase),
    frequency: asString(record.frequency),
    electricalNotes: electrical,
    guessedFields,
    notes: asString(record.notes),
  };
}

export function equipmentFromRead(read: NameplateRead, photoThumb: string | null): Equipment {
  const guessed = new Set(read.guessedFields);
  let manufactureDate = read.manufactureDate;
  if (!manufactureDate && read.brand && read.serial) {
    const decoded = decodeSerialDate(read.brand, read.serial);
    if (decoded) {
      manufactureDate = decoded.label;
      guessed.add("manufactureDate");
    }
  }
  return {
    brand: read.brand,
    model: read.model,
    serial: read.serial,
    manufactureDate,
    equipmentType: read.equipmentType,
    btu: read.btu,
    tonnage: read.tonnage,
    refrigerant: read.refrigerant,
    voltage: read.voltage,
    phase: read.phase,
    frequency: read.frequency,
    electricalNotes: read.electricalNotes,
    guessedFields: [...guessed],
    notes: read.notes,
    photoThumb,
  };
}

const FAILURES: Record<EquipmentType, string[]> = {
  furnace: [
    "Flame sensor fouled or weak — burners light, then drop out",
    "Hot-surface ignitor cracked or open",
    "Pressure switch not closing from the vent, drain, or inducer",
    "Dirty filter driving a high temperature rise and limit trips",
    "Cracked heat exchanger — stop and treat it as a safety issue",
  ],
  air_conditioner: [
    "Run capacitor weak or open",
    "Contactor pitted or welded",
    "Low refrigerant charge, often a coil leak",
    "Dirty condenser or evaporator coil",
    "Condenser fan motor failed",
  ],
  heat_pump: [
    "Defrost board or sensor stuck",
    "Reversing valve not shifting",
    "Run capacitor or contactor failed",
    "Low charge or dirty outdoor coil",
    "Outdoor fan motor failed",
  ],
  air_handler: [
    "Blower capacitor or motor",
    "Dirty filter and high static",
    "Failed drain safety switch",
    "Electric heat sequencer or limit",
  ],
  package_unit: [
    "Capacitor or contactor",
    "Dirty filters and coils",
    "Condensate switch tripped",
    "Economizer or outdoor fan",
  ],
  unknown: [
    "Dirty filter and restricted airflow",
    "Loose electrical connections",
    "Failed capacitor or contactor on outdoor units",
    "A safety switch open — find out why before jumping it",
  ],
};

function checklist(type: EquipmentType, jobType: JobType): string[] {
  if (jobType === "install") {
    return [
      "Set and level the unit with the clearances on the label",
      "Confirm gas pressure, venting, and electrical match the plate",
      "Condensate drains, traps, and safeties are in place",
      "Record startup readings before you leave",
      "Walk the customer through the filter and the thermostat",
    ];
  }
  if (type === "air_conditioner" || type === "heat_pump") {
    const cooling = [
      "Thermostat call and indoor blower airflow",
      "Contactor pulls in and the capacitor is in spec",
      "Compressor amps versus the RLA on the plate",
      "Superheat or subcool against the charging chart",
      "Coils, filter, and the condensate drain",
    ];
    if (type === "heat_pump") cooling.push("Defrost cycle and the reversing valve");
    if (jobType === "maintenance") cooling.push("Wash the outdoor coil and replace the filter");
    return cooling;
  }
  if (jobType === "maintenance") {
    return [
      "Replace the filter and look at the blower wheel",
      "Clean the flame sensor and inspect the burners",
      "Inducer, pressure switch hose, and condensate",
      "Temperature rise inside the nameplate range",
      "Look over the heat exchanger and check for CO if anything looks off",
      "Confirm the thermostat schedule with the customer",
    ];
  }
  return [
    "Thermostat is calling and 24V is at the board",
    "Inducer runs and the pressure switch closes",
    "Ignitor draws current and glows",
    "Gas valve opens and flame establishes",
    "Flame sensor holds the burners, about 1 µA or more",
    "Temperature rise inside the nameplate range",
    "Filter, vents, and drain are clear",
    "Look for heat exchanger damage before you leave it running",
  ];
}

function electricalLine(equipment: Equipment): { value: string; guessed: boolean } | null {
  const bits: string[] = [];
  if (equipment.voltage) bits.push(/v/i.test(equipment.voltage) ? equipment.voltage : `${equipment.voltage} V`);
  if (equipment.phase) bits.push(/ph/i.test(equipment.phase) ? equipment.phase : `${equipment.phase} ph`);
  if (equipment.frequency) bits.push(/hz/i.test(equipment.frequency) ? equipment.frequency : `${equipment.frequency} Hz`);
  if (equipment.electricalNotes) bits.push(equipment.electricalNotes);
  if (!bits.length) return null;
  const guessed = ["voltage", "phase", "frequency", "electricalNotes"].some((field) => equipment.guessedFields.includes(field));
  return { value: bits.join(" · "), guessed };
}

export function buildEquipmentCard(equipment: Equipment, jobType: JobType): EquipmentCard {
  const kind = equipmentLabel(equipment.equipmentType);
  const headline = equipment.brand ? `${equipment.brand} ${kind}` : kind.charAt(0).toUpperCase() + kind.slice(1);
  const specs: SpecRow[] = [];
  if (equipment.model) specs.push({ label: "Model", value: equipment.model, guessed: equipment.guessedFields.includes("model") });
  if (equipment.serial) specs.push({ label: "Serial", value: equipment.serial, guessed: equipment.guessedFields.includes("serial") });
  if (equipment.manufactureDate) {
    specs.push({
      label: "Built",
      value: equipment.manufactureDate,
      guessed: equipment.guessedFields.includes("manufactureDate"),
      hint: equipment.guessedFields.includes("manufactureDate") ? "From the serial" : undefined,
    });
  }
  if (equipment.btu) specs.push({ label: "Capacity", value: equipment.btu, guessed: equipment.guessedFields.includes("btu") });
  if (equipment.tonnage) specs.push({ label: "Tonnage", value: equipment.tonnage, guessed: equipment.guessedFields.includes("tonnage") });
  if (equipment.refrigerant) {
    specs.push({ label: "Refrigerant", value: equipment.refrigerant, guessed: equipment.guessedFields.includes("refrigerant") });
  }
  const electrical = electricalLine(equipment);
  if (electrical) specs.push({ label: "Electrical", value: electrical.value, guessed: electrical.guessed });

  const title =
    jobType === "install" ? "Startup checks" : jobType === "maintenance" ? "Maintenance checks" : "Diagnostic checks";

  return {
    headline,
    specs,
    failures: FAILURES[equipment.equipmentType] ?? FAILURES.unknown,
    checklist: checklist(equipment.equipmentType, jobType),
    checklistTitle: title,
    disclaimer: "Failure points are typical for this kind of unit, not a diagnosis. Interpreted values were not read off the plate.",
  };
}

export function demoEquipment(): Equipment {
  const serial = "3206A17345";
  const decoded = decodeSerialDate("Carrier", serial);
  return {
    brand: "Carrier",
    model: "58STA090-10114",
    serial,
    manufactureDate: decoded?.label ?? null,
    equipmentType: "furnace",
    btu: "88,000 in / 71,000 out",
    tonnage: null,
    refrigerant: null,
    voltage: "115 V",
    phase: "1",
    frequency: "60 Hz",
    electricalNotes: null,
    guessedFields: decoded ? ["manufactureDate"] : [],
    notes: "Sample plate for the demo. Not a customer unit.",
    photoThumb: null,
  };
}
