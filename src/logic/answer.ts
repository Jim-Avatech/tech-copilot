import type { Equipment, Finding, JobType, Measurement } from "../model/types";
import { formatValue } from "./format";

export interface AnswerContext {
  type: JobType;
  equipment: Equipment | null;
  findings: Finding[];
  measurements: Measurement[];
}

function findingText(ctx: AnswerContext): string {
  return ctx.findings.map((finding) => finding.text.toLowerCase()).join(" ");
}

function nextStep(ctx: AnswerContext): string {
  const findings = findingText(ctx);
  const lowFlame = ctx.measurements.some((item) => item.kind === "flame_current" && item.value < 1);
  if (/drops out/.test(findings) || lowFlame || /coated/.test(findings)) {
    return "Next, pull the flame sensor and clean the rod, then recheck flame current. You want at least about 1 microamp. If it still drops out with a strong signal, check the burner ground before you condemn the board.";
  }
  if (/no heat/.test(findings) && !/inducer/.test(findings)) {
    return "Next, confirm the thermostat is actually calling, then see if the inducer starts. If the inducer runs and the pressure switch stays open, check the vent and the condensate trap before the board.";
  }
  if (/dirty filter|filter is dirty/.test(findings)) {
    return "Next, change the filter and recheck temperature rise or static pressure. Do that before you change gas pressure or blower speed.";
  }
  if (!ctx.equipment) {
    return "Snap the data plate when you have a free hand so the checks match this unit. Keep calling out readings as you take them.";
  }
  return "Work down the checklist on the plate card and call out each reading. If a safety switch is open, find out why before you jump it.";
}

/** Short, speakable field guidance used when Gemini is unavailable. */
export function answerFromKnowledge(question: string, ctx: AnswerContext): string {
  const q = question.toLowerCase();

  if (/gas smell|smell(?:s|ing)? gas|odor of gas|gas leak|carbon monoxide|\bco alarm\b|\bco detector\b/.test(q)) {
    return "If you smell gas or a CO alarm is going off, shut the gas off if you can do it safely, get everyone out, and call the utility from outside. Do not keep testing.";
  }

  if (/heat exchanger/.test(q) && /crack|hole|rust through|failed/.test(q)) {
    return "If the heat exchanger looks cracked or rusted through, shut the furnace down and do not leave it running. That is a CO risk. The customer needs a replacement, not a bypass.";
  }

  if ((/superheat|subcool/.test(q)) && ctx.equipment?.equipmentType === "furnace") {
    return "This is a furnace, so superheat and subcool do not apply. Use the temperature rise printed on the data plate. A lot of furnaces land between 40 and 70 degrees, but the plate wins. General guidance only.";
  }

  if (/superheat/.test(q)) {
    const ref = ctx.equipment?.refrigerant ? ` The plate shows ${ctx.equipment.refrigerant}.` : "";
    return `For most TXV systems, superheat at the evaporator is about 8 to 12 degrees. Fixed-orifice systems often want about 10 to 15, and it moves with outdoor temperature.${ref} Do not add refrigerant until you know the metering device and you are on the charging chart. General guidance, not this unit's chart.`;
  }

  if (/subcool/.test(q)) {
    return "TXV systems are usually charged by subcool, often about 8 to 12 degrees, but only this unit's charging chart is the spec. Fixed-orifice systems are charged by superheat instead. General guidance.";
  }

  if (/flame (current|signal|sensor|microamp)|microamp/.test(q)) {
    const low = [...ctx.measurements].reverse().find((item) => item.kind === "flame_current" && item.value < 1);
    const lead = low ? `You are at ${formatValue(low.value)} microamps, which is weak. ` : "";
    return `${lead}Most gas furnaces want the flame sensor above about 1 microamp, and 2 to 6 is a healthy signal. Below 1, the board usually drops the flame. Clean the rod and confirm the burner ground before you condemn the board. General guidance.`;
  }

  if (/next step|what now|what do i do|what's next|whats next/.test(q)) {
    return nextStep(ctx);
  }

  if (/temp(?:erature)? rise|delta t|supply temp/.test(q)) {
    return "Compare supply air minus return air to the rise range printed on the furnace plate. Many furnaces are marked 40 to 70 degrees. High rise usually means low airflow, often the filter, coil, or blower. The plate is the spec.";
  }

  if (/static/.test(q)) {
    return "Total external static on a typical residential furnace wants to be around 0.5 inches of water column or under. Above about 0.8, check the filter, the coil, and closed ducts before you speed the blower up. General guidance.";
  }

  if (/capacitor/.test(q)) {
    return "A weak run capacitor shows up as high amps and a motor that hums or runs hot. Match the microfarad rating printed on the part, kill power, and discharge the capacitor before you touch the terminals.";
  }

  return "I do not have a model-specific chart for that in the field guide. Read it off the data plate or the service manual, and do not guess on gas pressure or refrigerant charge.";
}

export function clampSpoken(text: string): string {
  const clean = text
    .replace(/[*#`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return "";
  const sentences = clean.split(/(?<=[.!?])\s+/).filter(Boolean);
  return sentences.slice(0, 3).join(" ");
}
