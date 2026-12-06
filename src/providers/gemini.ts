import { clampSpoken } from "../logic/answer";
import { parseNameplateJson, type NameplateRead } from "../logic/nameplate";
import { getApiKey } from "../model/storage";
import type { LanguageModel } from "./types";

export const GEMINI_MODEL = "gemini-3.8-flash";

export class GeminiError extends Error {
  constructor(
    readonly kind: "missing-key" | "bad-key" | "rate-limit" | "network" | "bad-response" | "rejected",
    message: string,
  ) {
    super(message);
    this.name = "GeminiError";
  }
}

interface Part {
  text?: string;
  thought?: boolean;
  inlineData?: { mimeType: string; data: string };
}

/**
 * Calls the Gemini API from the browser. The key is read from localStorage at
 * request time and is never written to logs, errors, or the request URL.
 */
export class GeminiModel implements LanguageModel {
  readonly id = GEMINI_MODEL;

  async answer(input: { question: string; context: string }): Promise<string> {
    const text = await this.generate(
      [
        {
          text: [
            "You are riding along with an HVAC technician on a residential furnace or AC job. They just asked a question out loud.",
            "Reply in 2 or 3 short spoken sentences. No markdown, no lists, no preamble.",
            "Be practical and safety-aware. If the question involves gas smell, carbon monoxide, shock, or a cracked heat exchanger, lead with the safe action.",
            "If you do not have a model-specific number, say it is general guidance and name what to read on the data plate or charging chart.",
            "Do not invent measurements.",
            "",
            input.context,
            "",
            `Question: ${input.question}`,
          ].join("\n"),
        },
      ],
      500,
    );
    const spoken = clampSpoken(text);
    if (!spoken) throw new GeminiError("bad-response", "Empty answer");
    return spoken;
  }

  async complete(input: { prompt: string }): Promise<string> {
    return this.generate([{ text: input.prompt }], 800);
  }

  async readNameplate(input: { imageBase64: string; mimeType: string; jobType: string }): Promise<NameplateRead> {
    const text = await this.generate(
      [
        {
          text: [
            "Read this residential HVAC equipment data plate.",
            "Return only a JSON object with keys: brand, model, serial, manufactureDate, equipmentType, btu, tonnage, refrigerant, voltage, phase, frequency, electricalNotes, guessedFields, notes.",
            "equipmentType must be one of: furnace, air_conditioner, heat_pump, air_handler, package_unit, unknown.",
            "Use null for anything you cannot read. Do not guess brand, model, or serial.",
            "Decode a manufacture date from the serial only when that brand's scheme is well known. If you do, add manufactureDate to guessedFields.",
            "electricalNotes is a short string of MCA, MOP, RLA, or LRA when they are printed, otherwise null.",
            `The visit is a ${input.jobType}.`,
          ].join("\n"),
        },
        { inlineData: { mimeType: input.mimeType, data: input.imageBase64 } },
      ],
      1200,
    );
    const parsed = parseNameplateJson(text);
    if (!parsed) throw new GeminiError("bad-response", "Unreadable plate");
    return parsed;
  }

  private async generate(parts: Part[], maxOutputTokens: number): Promise<string> {
    const apiKey = getApiKey();
    if (!apiKey) throw new GeminiError("missing-key", "No key");
    const body = {
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens,
        thinkingConfig: { thinkingLevel: "low" },
      },
    };
    try {
      return await postGemini(apiKey, body);
    } catch (error) {
      if (error instanceof GeminiError && error.kind === "rejected") {
        return postGemini(apiKey, {
          contents: body.contents,
          generationConfig: { temperature: 0.2, maxOutputTokens },
        });
      }
      throw error;
    }
  }
}

async function postGemini(apiKey: string, body: unknown): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new GeminiError("network", "Network");
  }
  if (response.status === 429) throw new GeminiError("rate-limit", "Rate limit");
  if (response.status === 401 || response.status === 403) throw new GeminiError("bad-key", "Key rejected");
  if (response.status === 400) throw new GeminiError("rejected", "Rejected");
  if (!response.ok) throw new GeminiError("bad-response", "Bad response");
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new GeminiError("bad-response", "Bad JSON");
  }
  const text = readCandidateText(payload);
  if (!text) throw new GeminiError("bad-response", "Empty");
  return text;
}

function readCandidateText(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const candidates = (payload as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] }).candidates;
  const parts = candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter((part) => part.text && !part.thought)
    .map((part) => part.text ?? "")
    .join("")
    .trim();
}
