import { isJob } from "./job";
import type { Job } from "./types";

export const JOBS_KEY = "techcopilot.jobs.v1";
export const SETTINGS_KEY = "techcopilot.geminiKey.v1";
const THUMB_LIMIT = 100_000;

function forStorage(job: Job): Job {
  if (!job.equipment?.photoThumb || job.equipment.photoThumb.length <= THUMB_LIMIT) return job;
  return { ...job, equipment: { ...job.equipment, photoThumb: null } };
}

export function loadJobs(): Job[] {
  try {
    const raw = localStorage.getItem(JOBS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isJob).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export function saveJobs(jobs: Job[]): void {
  try {
    const trimmed = jobs.map(forStorage).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    localStorage.setItem(JOBS_KEY, JSON.stringify(trimmed));
  } catch {
    // Quota or private mode. The in-memory job still works for this visit.
  }
}

export function getApiKey(): string | null {
  try {
    const value = localStorage.getItem(SETTINGS_KEY)?.trim();
    return value ? value : null;
  } catch {
    return null;
  }
}

export function setApiKey(key: string): void {
  const trimmed = key.trim();
  try {
    if (!trimmed) localStorage.removeItem(SETTINGS_KEY);
    else localStorage.setItem(SETTINGS_KEY, trimmed);
  } catch {
    // Ignore storage failures; the settings screen reports them.
    throw new Error("storage");
  }
}

export function clearApiKey(): void {
  try {
    localStorage.removeItem(SETTINGS_KEY);
  } catch {
    // Ignore.
  }
}
