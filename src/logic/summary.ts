import type { Job, JobSummary, PartDisposition } from "../model/types";
import { equipmentLabel, formatValue, measurementSummary } from "./format";

const SEVERITY_ORDER = { fault: 0, watch: 1, info: 2 } as const;

function corpus(job: Job): string {
  return [
    ...job.transcript.map((segment) => segment.text),
    ...job.findings.map((finding) => finding.text),
    ...job.actions.map((action) => action.text),
  ]
    .join(" ")
    .toLowerCase();
}

function equipmentLine(job: Job): string {
  const equipment = job.equipment;
  if (!equipment) return "Equipment not captured";
  const bits = [equipment.brand, equipment.model, equipmentLabel(equipment.equipmentType)].filter(Boolean);
  let line = bits.join(" ");
  if (equipment.serial) line += ` · serial ${equipment.serial}`;
  if (equipment.manufactureDate) {
    const interpreted = equipment.guessedFields.includes("manufactureDate") ? " (interpreted)" : "";
    line += ` · built ${equipment.manufactureDate}${interpreted}`;
  }
  return line;
}

function workLines(job: Job): string[] {
  const byName = new Map<string, Set<PartDisposition>>();
  for (const part of job.parts) {
    const set = byName.get(part.name) ?? new Set<PartDisposition>();
    set.add(part.disposition);
    byName.set(part.name, set);
  }
  const lines: string[] = [];
  for (const [name, set] of byName) {
    const label = name.toLowerCase();
    const productive = ["cleaned", "replaced", "installed", "reinstalled", "ordered"].filter((item) =>
      set.has(item as PartDisposition),
    );
    if (!productive.length) continue;
    if (productive.includes("cleaned") && (productive.includes("reinstalled") || productive.includes("installed"))) {
      lines.push(`Cleaned and reinstalled the ${label}`);
    } else if (productive.includes("cleaned")) lines.push(`Cleaned the ${label}`);
    else if (productive.includes("replaced")) lines.push(`Replaced the ${label}`);
    else if (productive.includes("reinstalled")) lines.push(`Reinstalled the ${label}`);
    else if (productive.includes("installed")) lines.push(`Installed the ${label}`);
    else if (productive.includes("ordered")) lines.push(`Ordered a ${label}`);
  }
  for (const action of job.actions) {
    const text = action.text.toLowerCase();
    const duplicate = lines.some((line) => {
      const existing = line.toLowerCase();
      if (existing === text) return true;
      if (text.includes("maintenance plan") && existing.includes("maintenance plan")) return true;
      if (text.includes("flame sensor") && existing.includes("flame sensor")) return true;
      return false;
    });
    if (!duplicate) lines.push(action.text);
  }
  return lines;
}

function recommendations(job: Job): string[] {
  const text = corpus(job);
  const recs: string[] = [];
  const aging = /\b(1[2-9]|[2-9]\d)\s+years?\s+old\b|\b(?:fifteen|twenty|thirty)\s+years?\s+old\b/.test(text);
  const plan = /maintenance plan/.test(text);
  if (aging || plan) {
    recs.push("Unit is aging. Offer a maintenance plan, and start a replacement conversation if repairs begin to stack up.");
  }
  const dirtyFilter =
    /filter is dirty|dirty filter/.test(text) || job.parts.some((part) => part.name === "Filter" && part.disposition === "needed");
  if (dirtyFilter) recs.push("Replace the air filter and recheck temperature rise or static pressure after.");
  const sensorFouled =
    job.parts.some((part) => /flame sensor/i.test(part.name) && part.disposition === "cleaned") || /coated/.test(text);
  if (sensorFouled) {
    recs.push("Flame sensor was fouled. Clean it again at the next maintenance visit, and keep the filter fresh so it stays that way.");
  }
  if (job.measurements.some((item) => item.kind === "static_pressure" && item.value >= 0.8)) {
    recs.push("Static pressure is high. Check the filter, coil, and ducts before changing blower speed.");
  }
  if (!recs.length) recs.push("No extra follow-up flagged from this visit.");
  return recs;
}

export function buildCustomerNotes(job: Job): string {
  const kind = job.equipment ? equipmentLabel(job.equipment.equipmentType) : "system";
  const name = job.equipment?.brand
    ? `The ${job.equipment.brand} ${kind}`
    : /furnace/i.test(job.problem)
      ? "The furnace"
      : job.equipment
        ? `The ${kind}`
        : "The system";
  const text = `${corpus(job)} ${job.problem}`.toLowerCase();
  const sentences: string[] = [];
  const cleanedSensor = job.parts.some(
    (part) => /flame sensor/i.test(part.name) && (part.disposition === "cleaned" || part.disposition === "replaced"),
  );

  if (/no heat|drops out|quits|burners quit/.test(text)) {
    sentences.push(`${name} was starting, then the burners were shutting off.`);
  }
  if (cleanedSensor) sentences.push("The flame sensor was coated. We cleaned it and put it back.");
  const latestFlame = [...job.measurements].reverse().find((item) => item.kind === "flame_current");
  const recovered = Boolean(latestFlame && latestFlame.value >= 1);
  if (cleanedSensor && recovered) sentences.push("After that, the flame signal looked healthy and the burners stayed on.");
  else if (latestFlame && latestFlame.value < 1) {
    sentences.push(`Flame sensor read ${formatValue(latestFlame.value)} µA, which is low compared with a typical 2 to 6 µA.`);
  }

  const rise = job.measurements.find((item) => item.kind === "temperature_rise");
  if (rise && /in range|within the nameplate/.test(text)) {
    sentences.push(`Temperature rise was ${formatRise(rise.value)} degrees, inside the range on the data plate.`);
  } else if (rise) {
    sentences.push(`Temperature rise was ${formatRise(rise.value)} degrees.`);
  }

  if (/filter is dirty|dirty filter/.test(text) || job.parts.some((part) => part.name === "Filter" && part.disposition === "needed")) {
    sentences.push("The air filter is dirty and should be replaced.");
  }
  if (/\d+\s+years old|fifteen years|twenty years|maintenance plan/.test(text)) {
    sentences.push("The equipment is getting older, so a maintenance plan is worth setting up.");
  }

  if (!sentences.length) {
    const work = workLines(job);
    if (work.length) sentences.push(`Work today: ${work.join(". ")}.`);
    else if (job.findings.length) sentences.push(`${job.findings.map((finding) => finding.text).join(". ")}.`);
    else if (job.problem.trim()) sentences.push(job.problem.trim());
    else sentences.push("Visit notes were captured. Add customer-facing wording before you invoice.");
  }
  return sentences.join(" ");
}

function formatRise(value: number): string {
  return Number.isInteger(value) ? value.toFixed(0) : String(Math.round(value * 10) / 10);
}

export function buildJobSummary(job: Job, generatedAt = job.endedAt ?? new Date().toISOString()): JobSummary {
  const findings = [...job.findings].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || a.order - b.order);
  return {
    equipment: equipmentLine(job),
    findings: findings.map((finding) => finding.text),
    measurements: job.measurements.map(measurementSummary),
    workDone: workLines(job),
    recommendations: recommendations(job),
    customerNotes: buildCustomerNotes(job),
    generatedAt,
  };
}

export function completeJob(job: Job, endedAt: string): Job {
  const ended: Job = { ...job, status: "completed", endedAt, updatedAt: endedAt };
  return { ...ended, summary: buildJobSummary(ended, endedAt) };
}

export function formatSummaryText(job: Job): string {
  const summary = job.summary ?? buildJobSummary(job);
  const started = new Date(job.startedAt);
  const when = Number.isNaN(started.getTime())
    ? ""
    : started.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
  const type = job.type.charAt(0).toUpperCase() + job.type.slice(1);
  const lines = [
    "Tech Copilot job summary",
    [type, when].filter(Boolean).join(" · "),
    "",
    "Equipment",
    summary.equipment,
    "",
    "Findings",
    ...(summary.findings.length ? summary.findings.map((item) => `- ${item}`) : ["- None recorded"]),
    "",
    "Measurements",
    ...(summary.measurements.length ? summary.measurements.map((item) => `- ${item}`) : ["- None recorded"]),
    "",
    "Work done",
    ...(summary.workDone.length ? summary.workDone.map((item) => `- ${item}`) : ["- None recorded"]),
    "",
    "Recommendations",
    ...summary.recommendations.map((item) => `- ${item}`),
    "",
    "Customer notes",
    summary.customerNotes,
  ];
  return lines.join("\n");
}
