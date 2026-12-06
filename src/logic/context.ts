import { formatAddress } from "../crm/labels";
import { formatVisit } from "../crm/dates";
import type { Database } from "../crm/types";

export interface GeoPoint {
  lat: number;
  lng: number;
}

/** Rough demo coordinates so a simulated arrival can match a property. */
const PLACES: Record<string, GeoPoint> = {
  "seed-prop-vasquez": { lat: 40.0612, lng: -83.0124 },
  "seed-prop-hale": { lat: 40.0718, lng: -83.0201 },
  "seed-prop-oak14": { lat: 40.066, lng: -83.031 },
  "seed-prop-alvarez": { lat: 40.058, lng: -83.004 },
};

export interface ContextChoice {
  id: string;
  label: string;
}

export type JobContext =
  | { status: "sure"; jobId: string; label: string; confidence: "high" | "schedule" }
  | { status: "ask"; prompt: string; options: ContextChoice[] }
  | { status: "none"; label: string };

function miles(a: GeoPoint, b: GeoPoint): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function labelFor(db: Database, jobId: string): string {
  const job = db.jobs.find((item) => item.id === jobId);
  const account = db.accounts.find((item) => item.id === job?.accountId);
  const property = db.properties.find((item) => item.id === job?.propertyId);
  const where = property ? formatAddress(property.address) : "";
  return `On site: ${account?.name ?? "this job"}${where ? `, ${where}` : ""}`;
}

export function placeForProperty(propertyId: string | null): GeoPoint | null {
  if (!propertyId) return null;
  return PLACES[propertyId] ?? null;
}

/** Infer the active job from a simulated fix, GPS, then the clock. Ask when unsure. */
export function inferJob(db: Database, now: Date, position: GeoPoint | null, forcedJobId: string | null): JobContext {
  if (forcedJobId && db.jobs.some((job) => job.id === forcedJobId)) {
    return { status: "sure", jobId: forcedJobId, label: labelFor(db, forcedJobId), confidence: "high" };
  }
  if (position) {
    let best: { id: string; distance: number } | null = null;
    for (const property of db.properties) {
      const point = PLACES[property.id];
      if (!point) continue;
      const distance = miles(position, point);
      if (!best || distance < best.distance) best = { id: property.id, distance };
    }
    if (best && best.distance < 0.2) {
      const job = db.jobs.find((item) => item.propertyId === best!.id && item.status !== "canceled" && item.status !== "completed");
      if (job) return { status: "sure", jobId: job.id, label: labelFor(db, job.id), confidence: "high" };
    }
  }
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const minutes = now.getHours() * 60 + now.getMinutes();
  const open = db.appointments.filter((item) => item.date === date && item.status !== "canceled" && item.status !== "done");
  const inside = open.filter((item) => {
    const [sh, sm] = item.windowStart.split(":").map(Number);
    const [eh, em] = item.windowEnd.split(":").map(Number);
    return minutes >= (sh || 0) * 60 + (sm || 0) && minutes <= (eh || 0) * 60 + (em || 0);
  });
  if (inside.length === 1 && inside[0]) {
    return { status: "sure", jobId: inside[0].jobId, label: labelFor(db, inside[0].jobId), confidence: "schedule" };
  }
  const options = (inside.length > 1 ? inside : open).slice(0, 4).map((item) => {
    const job = db.jobs.find((entry) => entry.id === item.jobId);
    const account = db.accounts.find((entry) => entry.id === job?.accountId);
    return { id: item.jobId, label: `${account?.name ?? "Job"} · ${formatVisit(item.date, item.windowStart, item.windowEnd)}` };
  });
  if (options.length === 0) return { status: "none", label: "No visit inferred" };
  return { status: "ask", prompt: "Which job are you on?", options };
}
