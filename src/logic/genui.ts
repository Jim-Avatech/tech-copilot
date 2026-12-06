import { getApiKey } from "../model/storage";
import { GeminiModel } from "../providers/gemini";

export interface ChoiceSpec {
  type: "choices";
  id: string;
  prompt: string;
  options: { id: string; label: string }[];
}
export interface ChecklistSpec {
  type: "checklist";
  id: string;
  title: string;
  items: { id: string; label: string }[];
}
export interface ReadingsSpec {
  type: "readings";
  id: string;
  title: string;
  rows: { label: string; value: string }[];
}
export interface RecordSpec {
  type: "record";
  id: string;
  title: string;
  lines: { label: string; value: string }[];
}
export interface FormSpec {
  type: "form";
  id: string;
  title: string;
  fields: { id: string; label: string }[];
}
export interface ConfirmSpec {
  type: "confirm";
  id: string;
  prompt: string;
}
export interface CardSpec {
  type: "card";
  id: string;
  title: string;
  body: string;
}

export type UiSpec = ChoiceSpec | ChecklistSpec | ReadingsSpec | RecordSpec | FormSpec | ConfirmSpec | CardSpec;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function strings(value: unknown, key: string): { id: string; label: string }[] | null {
  if (!isRecord(value) || !Array.isArray(value[key])) return null;
  const rows = value[key].flatMap((item) => {
    if (!isRecord(item) || typeof item.id !== "string" || typeof item.label !== "string") return [];
    return [{ id: item.id, label: item.label }];
  });
  return rows.length ? rows : null;
}

/** Accept only the whitelisted catalog. Anything else is rejected. */
export function validateSpec(input: unknown): UiSpec | null {
  if (!isRecord(input) || typeof input.type !== "string" || typeof input.id !== "string") return null;
  if (input.type === "choices" && typeof input.prompt === "string") {
    const options = strings(input, "options");
    return options ? { type: "choices", id: input.id, prompt: input.prompt, options } : null;
  }
  if (input.type === "checklist" && typeof input.title === "string") {
    const items = strings(input, "items");
    return items ? { type: "checklist", id: input.id, title: input.title, items } : null;
  }
  if (input.type === "form" && typeof input.title === "string") {
    const fields = strings(input, "fields");
    return fields ? { type: "form", id: input.id, title: input.title, fields } : null;
  }
  if (input.type === "readings" && typeof input.title === "string" && Array.isArray(input.rows)) {
    const rows = input.rows.flatMap((item) => (isRecord(item) && typeof item.label === "string" && typeof item.value === "string" ? [{ label: item.label, value: item.value }] : []));
    return rows.length ? { type: "readings", id: input.id, title: input.title, rows } : null;
  }
  if (input.type === "record" && typeof input.title === "string" && Array.isArray(input.lines)) {
    const lines = input.lines.flatMap((item) => (isRecord(item) && typeof item.label === "string" && typeof item.value === "string" ? [{ label: item.label, value: item.value }] : []));
    return lines.length ? { type: "record", id: input.id, title: input.title, lines } : null;
  }
  if (input.type === "confirm" && typeof input.prompt === "string") return { type: "confirm", id: input.id, prompt: input.prompt };
  if (input.type === "card" && typeof input.title === "string" && typeof input.body === "string") return { type: "card", id: input.id, title: input.title, body: input.body };
  return null;
}

export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = (fenced?.[1] ?? text).trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
}

/** Scripted specs for the no-key demo. */
export function scriptedSpec(prompt: string): UiSpec | null {
  const q = prompt.toLowerCase();
  if (/checklist/.test(q) && /heat pump|not cooling|no cool/.test(q)) {
    return {
      type: "checklist",
      id: "hp-cool",
      title: "Heat pump not cooling",
      items: [
        { id: "filter", label: "Filter and indoor coil airflow" },
        { id: "stat", label: "Thermostat calls for cool, not emergency heat" },
        { id: "outdoor", label: "Outdoor unit runs and the contactor pulls in" },
        { id: "split", label: "Suction line cools, liquid line warms" },
      ],
    };
  }
  if (/form/.test(q) && /static/.test(q)) {
    return {
      type: "form",
      id: "static-form",
      title: "Static pressure",
      fields: [
        { id: "supply", label: "Supply static (in. w.c.)" },
        { id: "return", label: "Return static (in. w.c.)" },
      ],
    };
  }
  return null;
}

const SPEC_PROMPT = [
  "Return one JSON object and nothing else. No markdown.",
  "type must be one of: checklist, form, card, choices, readings, record, confirm.",
  "checklist: {type,id,title,items:[{id,label}]}",
  "form: {type,id,title,fields:[{id,label}]}",
  "card: {type,id,title,body}",
  "Do not include HTML or code.",
].join("\n");

export async function specForPrompt(prompt: string): Promise<UiSpec | null> {
  const fallback = scriptedSpec(prompt);
  if (!getApiKey()) return fallback;
  try {
    const text = await new GeminiModel().complete({ prompt: `${SPEC_PROMPT}\n\nRequest: ${prompt}` });
    return validateSpec(extractJson(text)) ?? fallback;
  } catch {
    return fallback;
  }
}
