import type { NameplateRead } from "../logic/nameplate";

/**
 * Speech-to-text, text-to-speech, and the language model sit behind these
 * interfaces so a paid realtime voice model can replace the browser speech
 * APIs and Gemini without rewriting the job flow.
 */
export interface SpeechEvents {
  onPartial: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (message: string) => void;
}

export interface SpeechToText {
  readonly id: string;
  isSupported(): boolean;
  start(events: SpeechEvents): void;
  stop(): void;
  /** Drop the mic while the agent is talking, without forgetting that the tech wants it on. */
  suspend(): void;
  resume(): void;
}

export interface TextToSpeech {
  readonly id: string;
  isSupported(): boolean;
  /** Call from a tap so iOS will allow later speech. */
  unlock(): void;
  speak(text: string): Promise<void>;
  cancel(): void;
}

export interface LanguageModel {
  readonly id: string;
  answer(input: { question: string; context: string }): Promise<string>;
  /** Raw completion for structured specs. Not spoken aloud. */
  complete(input: { prompt: string }): Promise<string>;
  readNameplate(input: { imageBase64: string; mimeType: string; jobType: string }): Promise<NameplateRead>;
}

export interface ProviderBundle {
  stt: SpeechToText;
  tts: TextToSpeech;
  llm: LanguageModel;
}
