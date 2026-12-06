import { BrowserTts } from "./browserTts";
import { GeminiModel } from "./gemini";
import type { ProviderBundle } from "./types";
import { WebSpeechStt } from "./webSpeechStt";

export function createProviders(): ProviderBundle {
  return {
    stt: new WebSpeechStt(),
    tts: new BrowserTts(),
    llm: new GeminiModel(),
  };
}

export type { LanguageModel, ProviderBundle, SpeechToText, TextToSpeech } from "./types";
