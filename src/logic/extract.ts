import type { PartDisposition, Severity } from "../model/types";
import type { Measurement } from "../model/types";

const NUM = "(\\d+(?:\\.\\d+)?|\\.\\d+)";

export interface ExtractedMeasurement {
  kind: Measurement["kind"];
  label: string;
  value: number;
  unit: string;
  raw: string;
  derived: boolean;
}

export interface ExtractedFinding {
  text: string;
  severity: Severity;
  raw: string;
}

export interface ExtractedPart {
  name: string;
  disposition: PartDisposition;
}

export interface Extraction {
  measurements: ExtractedMeasurement[];
  findings: ExtractedFinding[];
  parts: ExtractedPart[];
  actions: { text: string }[];
  question: string | null;
}

interface Hit {
  start: number;
  end: number;
  item: ExtractedMeasurement;
}

export function prep(text: string): string {
  return text
    .toLowerCase()
    .replace(/[μµ]/g, "u")
    .replace(/°\s*c\b/g, " celsius")
    .replace(/°\s*f\b/g, " degrees")
    .replace(/°/g, " degrees ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseNum(raw: string | undefined): number | null {
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function tempUnit(snippet: string): "°F" | "°C" {
  return /celsius|\bc\b/.test(snippet) ? "°C" : "°F";
}

function occupy(spans: Array<[number, number]>, start: number, end: number): boolean {
  return spans.some(([spanStart, spanEnd]) => start < spanEnd && end > spanStart);
}

function findAll(text: string, re: RegExp, map: (match: RegExpExecArray) => ExtractedMeasurement | null): Hit[] {
  const flags = re.flags.includes("g") ? re.flags : `${re.flags}g`;
  const pattern = new RegExp(re.source, flags);
  const hits: Hit[] = [];
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index === pattern.lastIndex) pattern.lastIndex += 1;
    const item = map(match);
    if (!item) continue;
    hits.push({ start: match.index, end: match.index + match[0].length, item });
  }
  return hits;
}

function take(hits: Hit[], spans: Array<[number, number]>, into: ExtractedMeasurement[]) {
  const ordered = [...hits].sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));
  for (const hit of ordered) {
    if (occupy(spans, hit.start, hit.end)) continue;
    if (into.some((item) => item.kind === hit.item.kind && item.label === hit.item.label && Math.abs(item.value - hit.item.value) < 0.05)) {
      spans.push([hit.start, hit.end]);
      continue;
    }
    spans.push([hit.start, hit.end]);
    into.push(hit.item);
  }
}

function measurement(
  kind: ExtractedMeasurement["kind"],
  label: string,
  value: number,
  unit: string,
  raw: string,
): ExtractedMeasurement {
  return { kind, label, value, unit, raw, derived: false };
}

function extractMeasurements(text: string): ExtractedMeasurement[] {
  const found: ExtractedMeasurement[] = [];
  const spans: Array<[number, number]> = [];

  take(
    findAll(text, new RegExp(`${NUM}\\s*(?:micro\\s*amps?|microamps?|ua)\\b`, "gi"), (match) => {
      const value = parseNum(match[1]);
      if (value === null) return null;
      const before = text.slice(Math.max(0, match.index - 60), match.index);
      const label = /flame/.test(before) || /flame/.test(text) ? "Flame sensor" : "Microamps";
      return measurement("flame_current", label, value, "µA", match[0]);
    }),
    spans,
    found,
  );

  take(
    findAll(text, new RegExp(`super\\s*heat\\s*(?:is|was|at|of|reading|:)?\\s*${NUM}`, "gi"), (match) => {
      const value = parseNum(match[1]);
      return value === null ? null : measurement("superheat", "Superheat", value, tempUnit(match[0]), match[0]);
    }),
    spans,
    found,
  );
  take(
    findAll(text, new RegExp(`${NUM}\\s*(?:degrees?|celsius)\\s*(?:of\\s*)?super\\s*heat`, "gi"), (match) => {
      const value = parseNum(match[1]);
      return value === null ? null : measurement("superheat", "Superheat", value, tempUnit(match[0]), match[0]);
    }),
    spans,
    found,
  );

  take(
    findAll(text, new RegExp(`sub\\s*-?\\s*cool(?:ing)?\\s*(?:is|was|at|of|reading|:)?\\s*${NUM}`, "gi"), (match) => {
      const value = parseNum(match[1]);
      return value === null ? null : measurement("subcool", "Subcool", value, tempUnit(match[0]), match[0]);
    }),
    spans,
    found,
  );
  take(
    findAll(text, new RegExp(`${NUM}\\s*(?:degrees?|celsius)\\s*(?:of\\s*)?sub\\s*-?\\s*cool(?:ing)?`, "gi"), (match) => {
      const value = parseNum(match[1]);
      return value === null ? null : measurement("subcool", "Subcool", value, tempUnit(match[0]), match[0]);
    }),
    spans,
    found,
  );

  take(
    findAll(
      text,
      new RegExp(`(?:total\\s+)?static(?:\\s+pressure)?\\s*(?:is|was|at|of|reading|:)?\\s*${NUM}`, "gi"),
      (match) => {
        const value = parseNum(match[1]);
        if (value === null || value > 10) return null;
        return measurement("static_pressure", "Static pressure", value, "in. w.c.", match[0]);
      },
    ),
    spans,
    found,
  );
  take(
    findAll(
      text,
      new RegExp(`${NUM}\\s*(?:inches|inch|in\\.?)\\s*(?:of\\s*)?(?:water\\s*column|w\\.c\\.|wc)\\b`, "gi"),
      (match) => {
        const value = parseNum(match[1]);
        if (value === null || value > 10) return null;
        return measurement("static_pressure", "Static pressure", value, "in. w.c.", match[0]);
      },
    ),
    spans,
    found,
  );

  take(
    findAll(
      text,
      new RegExp(`(?:temperature|temp)\\s+rise\\s*(?:is|was|of|at|:)?\\s*${NUM}(?!\\s*to\\b)`, "gi"),
      (match) => {
        const value = parseNum(match[1]);
        if (value === null) return null;
        return measurement("temperature_rise", "Temperature rise", value, tempUnit(match[0]), match[0]);
      },
    ),
    spans,
    found,
  );

  const pressureLabels: Record<string, string> = {
    suction: "Suction pressure",
    "low side": "Suction pressure",
    "low-side": "Suction pressure",
    head: "Head pressure",
    "high side": "Head pressure",
    "high-side": "Head pressure",
    discharge: "Discharge pressure",
    liquid: "Liquid pressure",
  };

  take(
    findAll(
      text,
      new RegExp(
        `(suction|low side|low-side|head|high side|high-side|discharge|liquid)\\s+(?:line\\s+)?(?:pressure\\s*)?(?:is|was|at|of|:)?\\s*${NUM}(?:\\s*psi[g]?)?`,
        "gi",
      ),
      (match) => {
        if (!/pressure|\bpsi/.test(match[0]) && !/side|head|suction|discharge|liquid/.test(match[1] ?? "")) {
          return null;
        }
        // Liquid/suction line temperatures are handled later. Require pressure context
        // unless the word itself is a refrigerant-side name paired with psi.
        const side = (match[1] ?? "").toLowerCase();
        const hasPsi = /psi/.test(match[0]);
        const pressureWord = /pressure|side|head/.test(match[0]);
        if (!hasPsi && !pressureWord && (side === "liquid" || side === "suction" || side === "discharge")) return null;
        const value = parseNum(match[2]);
        if (value === null) return null;
        return measurement("pressure", pressureLabels[side] ?? "Pressure", value, "psi", match[0]);
      },
    ),
    spans,
    found,
  );
  take(
    findAll(text, new RegExp(`${NUM}\\s*psi[g]?\\b`, "gi"), (match) => {
      const value = parseNum(match[1]);
      if (value === null) return null;
      const before = text.slice(Math.max(0, match.index - 32), match.index);
      let label = "Pressure";
      if (/suction|low side|low-side/.test(before)) label = "Suction pressure";
      else if (/head|high side|high-side/.test(before)) label = "Head pressure";
      else if (/liquid/.test(before)) label = "Liquid pressure";
      else if (/discharge/.test(before)) label = "Discharge pressure";
      return measurement("pressure", label, value, "psi", match[0]);
    }),
    spans,
    found,
  );

  take(
    findAll(
      text,
      new RegExp(
        `(compressor|condenser fan|blower|inducer(?:\\s+motor)?|fan)\\s+(?:motor\\s+)?(?:is\\s+|was\\s+)?(?:drawing\\s+|draws\\s+|pulling\\s+|at\\s+)?${NUM}\\s*(?:amps?|amperes)\\b`,
        "gi",
      ),
      (match) => {
        const value = parseNum(match[2]);
        if (value === null) return null;
        return measurement("current", currentLabel(match[1] ?? ""), value, "A", match[0]);
      },
    ),
    spans,
    found,
  );
  take(
    findAll(
      text,
      new RegExp(`(compressor|condenser fan|blower|inducer|fan)\\s+amps?\\s*(?:is|was|at|:)?\\s*${NUM}`, "gi"),
      (match) => {
        const value = parseNum(match[2]);
        if (value === null) return null;
        return measurement("current", currentLabel(match[1] ?? ""), value, "A", match[0]);
      },
    ),
    spans,
    found,
  );

  take(
    findAll(text, new RegExp(`(?:line\\s+)?voltage\\s*(?:is|was|at|of|:)?\\s*${NUM}`, "gi"), (match) => {
      const value = parseNum(match[1]);
      if (value === null || value < 20) return null;
      return measurement("voltage", "Line voltage", value, "V", match[0]);
    }),
    spans,
    found,
  );
  take(
    findAll(text, new RegExp(`${NUM}\\s*(?:volts?|vac)\\b`, "gi"), (match) => {
      const value = parseNum(match[1]);
      if (value === null || value < 20) return null;
      return measurement("voltage", "Line voltage", value, "V", match[0]);
    }),
    spans,
    found,
  );

  take(
    findAll(
      text,
      new RegExp(
        `(supply(?:\\s+air)?|return(?:\\s+air)?|liquid(?:\\s+line)?|suction(?:\\s+line)?|outdoor(?:\\s+air)?|ambient|discharge(?:\\s+air)?)\\s+(?:temp(?:erature)?\\s+)?(?:is|was|at|of|reading|:)?\\s*${NUM}(?:\\s*(?:degrees?|celsius))?`,
        "gi",
      ),
      (match) => {
        if (/pressure|\bpsi\b|\bamp/.test(match[0])) return null;
        const value = parseNum(match[2]);
        if (value === null || value > 400) return null;
        return measurement("temperature", tempLabel(match[1] ?? ""), value, tempUnit(match[0]), match[0]);
      },
    ),
    spans,
    found,
  );

  take(
    findAll(text, new RegExp(`${NUM}\\s*(?:degrees?(?:\\s*f)?|celsius)\\b`, "gi"), (match) => {
      const after = text.slice(match.index + match[0].length, match.index + match[0].length + 8);
      if (/^\s*to\b/.test(after)) return null;
      const before = text.slice(Math.max(0, match.index - 24), match.index);
      if (/nameplate/.test(before)) return null;
      const value = parseNum(match[1]);
      if (value === null || value > 400) return null;
      return measurement("temperature", "Temperature", value, tempUnit(match[0]), match[0]);
    }),
    spans,
    found,
  );

  take(
    findAll(text, new RegExp(`${NUM}\\s*(?:amps?|amperes)\\b`, "gi"), (match) => {
      const value = parseNum(match[1]);
      if (value === null) return null;
      const before = text.slice(Math.max(0, match.index - 40), match.index);
      return measurement("current", currentLabel(before), value, "A", match[0]);
    }),
    spans,
    found,
  );

  return found;
}

function currentLabel(context: string): string {
  const text = context.toLowerCase();
  if (/compressor/.test(text)) return "Compressor";
  if (/condenser/.test(text)) return "Condenser fan";
  if (/inducer/.test(text)) return "Inducer";
  if (/blower/.test(text)) return "Blower";
  if (/\bfan\b/.test(text)) return "Fan";
  return "Current";
}

function tempLabel(context: string): string {
  const text = context.toLowerCase();
  if (text.startsWith("supply")) return "Supply air";
  if (text.startsWith("return")) return "Return air";
  if (text.startsWith("liquid")) return "Liquid line";
  if (text.startsWith("suction")) return "Suction line";
  if (text.startsWith("outdoor") || text.startsWith("ambient")) return "Outdoor air";
  if (text.startsWith("discharge")) return "Discharge air";
  return "Temperature";
}

const WORD_YEARS: Record<string, string> = {
  ten: "10",
  eleven: "11",
  twelve: "12",
  thirteen: "13",
  fourteen: "14",
  fifteen: "15",
  sixteen: "16",
  seventeen: "17",
  eighteen: "18",
  nineteen: "19",
  twenty: "20",
  thirty: "30",
};

function extractFindings(text: string, raw: string): ExtractedFinding[] {
  const found: ExtractedFinding[] = [];
  const add = (ok: boolean, severity: Severity, label: string) => {
    if (!ok) return;
    if (found.some((item) => item.text === label)) return;
    found.push({ text: label, severity, raw });
  };

  add(/no heat/.test(text), "fault", "No heat call");
  add(/tries to start and then quits|starts? then quits|then quits/.test(text), "fault", "Unit tries to start and then quits");
  add(/thermostat is calling/.test(text), "info", "Thermostat is calling for heat");
  add(/inducer(?: motor)? is running/.test(text), "info", "Inducer motor is running");
  add(/ignit(?:or|er) is glowing/.test(text), "info", "Ignitor is glowing");
  add(/gas valve opens/.test(text), "info", "Gas valve opens");
  add(
    /flame (?:lights|establishes|comes on|starts).{0,90}(?:drops out|goes out)|flame drops out|burners? drop/.test(text),
    "fault",
    "Flame lights, then drops out",
  );
  add(/coated/.test(text) && /flame sensor|flame rod|white oxide/.test(text), "fault", "Flame sensor is coated in white oxide");
  add(/burners stay lit|burners stayed lit|stays lit/.test(text), "info", "Burners stay lit");
  add(/filter is dirty|dirty filter/.test(text), "watch", "Filter is dirty");
  add(/\bin range\b|\bwithin (?:the )?nameplate range\b/.test(text), "info", "Temperature rise is within the nameplate range");
  add(/short cycl/.test(text), "fault", "Short cycling");
  add(/won't start|will not start|does not start|doesn't start|no start/.test(text), "fault", "Will not start");
  add(/heat exchanger/.test(text) && /crack|rust|hole|failed/.test(text), "fault", "Possible heat exchanger damage — stop and treat as a safety issue");
  add(/smell(?:s|ing)? (?:like )?gas|gas leak|gas odor/.test(text), "fault", "Gas odor reported — shut down and get people out");

  const age = text.match(/(?:about\s+|around\s+)?([a-z]+|\d{1,2})\s+years?\s+old/);
  if (age) {
    const token = age[1] ?? "";
    const years = WORD_YEARS[token] ?? (/^\d+$/.test(token) ? token : "");
    if (years) add(true, "watch", `Unit is about ${years} years old`);
  }

  return found;
}

const PART_CATALOG: { name: string; keys: string[] }[] = [
  { name: "Flame sensor", keys: ["flame sensor", "flame rod"] },
  { name: "Hot surface ignitor", keys: ["hot surface ignitor", "hot surface igniter"] },
  { name: "Ignitor", keys: ["ignitor", "igniter"] },
  { name: "Pressure switch", keys: ["pressure switch"] },
  { name: "Inducer motor", keys: ["inducer motor", "inducer"] },
  { name: "Gas valve", keys: ["gas valve"] },
  { name: "Limit switch", keys: ["limit switch", "high limit"] },
  { name: "Rollout switch", keys: ["rollout"] },
  { name: "Blower motor", keys: ["blower motor", "blower"] },
  { name: "Capacitor", keys: ["capacitor", "cap "] },
  { name: "Contactor", keys: ["contactor"] },
  { name: "Compressor", keys: ["compressor"] },
  { name: "Condenser fan motor", keys: ["condenser fan"] },
  { name: "TXV", keys: ["thermostatic expansion", "txv"] },
  { name: "Filter drier", keys: ["filter drier", "filter-drier"] },
  { name: "Filter", keys: ["filter"] },
  { name: "Thermostat", keys: ["thermostat"] },
  { name: "Heat exchanger", keys: ["heat exchanger"] },
  { name: "Evaporator coil", keys: ["evaporator"] },
  { name: "Condenser coil", keys: ["condenser coil"] },
  { name: "Reversing valve", keys: ["reversing valve"] },
  { name: "Defrost board", keys: ["defrost board", "defrost control"] },
  { name: "Control board", keys: ["control board", "circuit board"] },
].sort((a, b) => Math.max(...b.keys.map((key) => key.length)) - Math.max(...a.keys.map((key) => key.length)));

function dispositionsFor(windowText: string, name: string): PartDisposition[] {
  const found = new Set<PartDisposition>();
  if (/clean|abrasive|steel wool|scotch-?brite|emery/.test(windowText)) found.add("cleaned");
  if (/reinstall/.test(windowText)) found.add("reinstalled");
  else if (/install/.test(windowText)) found.add("installed");
  if (/replac/.test(windowText) && /recommend|need|needs|needed|should/.test(windowText)) found.add("needed");
  else if (/replac/.test(windowText)) found.add("replaced");
  if (/\border(?:ed)?\b/.test(windowText)) found.add("ordered");
  if (/pull(?:ed)?|remov(?:e|ed)|inspect/.test(windowText)) found.add("inspected");
  if (name === "Filter" && /dirty|restricted|plugged|clogged/.test(windowText)) found.add("needed");
  if (/failed|bad|cracked|open winding|shorted/.test(windowText)) found.add("failed");
  if (found.has("cleaned") || found.has("replaced") || found.has("reinstalled")) found.delete("inspected");
  return [...found];
}

function extractParts(text: string): ExtractedPart[] {
  const parts: ExtractedPart[] = [];
  const spans: Array<[number, number]> = [];
  for (const entry of PART_CATALOG) {
    for (const key of entry.keys) {
      const index = text.indexOf(key);
      if (index < 0) continue;
      const end = index + key.length;
      if (occupy(spans, index, end)) continue;
      const windowText = text.slice(Math.max(0, index - 50), Math.min(text.length, end + 90));
      const dispositions = dispositionsFor(windowText, entry.name);
      if (!dispositions.length) continue;
      spans.push([index, end]);
      for (const disposition of dispositions) {
        if (parts.some((part) => part.name === entry.name && part.disposition === disposition)) continue;
        parts.push({ name: entry.name, disposition });
      }
      break;
    }
  }
  return parts;
}

function extractActions(text: string): { text: string }[] {
  const actions: { text: string }[] = [];
  const add = (ok: boolean, label: string) => {
    if (ok && !actions.some((action) => action.text === label)) actions.push({ text: label });
  };
  add(/suggest(?:ed)? (?:a )?maintenance plan|recommend(?:ed)? (?:a )?maintenance plan/.test(text), "Suggested a maintenance plan");
  add(/reset (?:the )?(?:power|breaker|furnace|board)/.test(text), "Reset power");
  return actions;
}

export function detectQuestion(original: string): string | null {
  const parts = original
    .split(/(?<=[?.!])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const questions = parts.filter((part) => {
    if (/^should be\b/i.test(part) || /^supposed to be\b/i.test(part)) return false;
    if (/\?\s*$/.test(part)) return true;
    return /^(what|what's|whats|why|how|should|can|where|when|which)\b/i.test(part);
  });
  return questions.length ? questions.join(" ") : null;
}

export function extractFromUtterance(original: string): Extraction {
  const raw = original.replace(/\s+/g, " ").trim();
  const text = prep(raw);
  const question = detectQuestion(raw);
  if (!text) {
    return { measurements: [], findings: [], parts: [], actions: [], question };
  }
  return {
    measurements: extractMeasurements(text),
    findings: extractFindings(text, raw),
    parts: extractParts(text),
    actions: extractActions(text),
    question,
  };
}
