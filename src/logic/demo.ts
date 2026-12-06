import { answerFromKnowledge } from "./answer";
import { buildEquipmentCard, demoEquipment } from "./nameplate";
import { completeJob } from "./summary";
import { appendAnswer, applyUtterance, attachEquipment, createJob, markDemoBeat } from "../model/job";
import type { Job, JobType } from "../model/types";

export interface DemoBeat {
  text: string;
  pauseMs: number;
}

export const DEMO_BEATS: DemoBeat[] = [
  { pauseMs: 700, text: "No heat call. Carrier furnace in the basement. Homeowner says it tries to start and then quits." },
  { pauseMs: 800, text: "Thermostat is calling for heat. Inducer motor is running." },
  { pauseMs: 700, text: "Ignitor is glowing." },
  { pauseMs: 900, text: "Gas valve opens. Flame lights for about three seconds and then drops out." },
  { pauseMs: 800, text: "Flame sensor reading is 0.4 microamps." },
  { pauseMs: 700, text: "What should flame current be on this?" },
  { pauseMs: 900, text: "Pulled the flame sensor. It's coated in white oxide." },
  { pauseMs: 900, text: "Cleaned the flame sensor with a fine abrasive pad and reinstalled it." },
  { pauseMs: 800, text: "Flame current is now 3.2 microamps and the burners stay lit." },
  { pauseMs: 900, text: "Supply temperature is 118 degrees. Return temperature is 70 degrees." },
  { pauseMs: 800, text: "Temperature rise is 48 degrees. Nameplate rise is 40 to 70, so we are in range." },
  { pauseMs: 700, text: "Filter is dirty. I recommended replacement." },
  { pauseMs: 700, text: "Unit is about fifteen years old. I suggested a maintenance plan." },
];

export function isFastPace(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const query = new URLSearchParams(window.location.search).get("fast") === "1";
    if (query) window.sessionStorage.setItem("techcopilot.fast", "1");
    return query || window.sessionStorage.getItem("techcopilot.fast") === "1";
  } catch {
    return false;
  }
}

export function beatPause(ms: number): number {
  return isFastPace() ? 40 : ms;
}

/** Play the whole script instantly. Used by tests and as the shape the live demo fills in. */
export function replayDemo(type: JobType = "diagnostic", now = "2026-01-15T15:00:00.000Z"): Job {
  let job = createJob(type, { demo: true, now, id: "demo-job" });
  let clock = new Date(now).getTime();
  DEMO_BEATS.forEach((beat, index) => {
    clock += 1000;
    const at = new Date(clock).toISOString();
    const applied = applyUtterance(job, beat.text, at);
    job = markDemoBeat(applied.job, index + 1);
    if (applied.question) {
      const answer = answerFromKnowledge(applied.question, {
        type: job.type,
        equipment: job.equipment,
        findings: job.findings,
        measurements: job.measurements,
      });
      job = appendAnswer(job, applied.question, answer, "field-guide", at);
    }
  });
  const equipment = demoEquipment();
  job = attachEquipment(job, equipment, buildEquipmentCard(equipment, job.type), new Date(clock).toISOString());
  return completeJob(job, new Date(clock + 1000).toISOString());
}
