import type { SpeechEvents, SpeechToText } from "./types";

interface WebSpeechAlternative {
  transcript: string;
}

interface WebSpeechResult {
  isFinal: boolean;
  0: WebSpeechAlternative;
}

interface WebSpeechEvent {
  resultIndex: number;
  results: ArrayLike<WebSpeechResult>;
}

interface WebSpeechError {
  error: string;
}

interface WebSpeechRec extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: WebSpeechEvent) => void) | null;
  onerror: ((event: WebSpeechError) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type RecCtor = new () => WebSpeechRec;

function recognitionCtor(): RecCtor | null {
  if (typeof window === "undefined") return null;
  const host = window as Window & { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

/**
 * Browser Web Speech API. iOS Safari stops recognition after pauses and after
 * speech synthesis, so this restarts itself unless the tech turned the mic off
 * or the browser is refusing permission.
 */
export class WebSpeechStt implements SpeechToText {
  readonly id = "web-speech";
  private wanted = false;
  private suspended = false;
  private rec: WebSpeechRec | null = null;
  private events: SpeechEvents | null = null;
  private restarts: number[] = [];
  private timer = 0;

  isSupported(): boolean {
    return recognitionCtor() !== null;
  }

  start(events: SpeechEvents): void {
    this.events = events;
    this.wanted = true;
    this.suspended = false;
    this.restarts = [];
    this.listen();
  }

  stop(): void {
    this.wanted = false;
    this.suspended = false;
    window.clearTimeout(this.timer);
    this.abort();
  }

  suspend(): void {
    if (!this.wanted) return;
    this.suspended = true;
    window.clearTimeout(this.timer);
    this.abort();
  }

  resume(): void {
    if (!this.wanted) return;
    this.suspended = false;
    this.listen();
  }

  private abort(): void {
    const rec = this.rec;
    this.rec = null;
    if (!rec) return;
    rec.onend = null;
    rec.onerror = null;
    rec.onresult = null;
    try {
      rec.abort();
    } catch {
      // Already stopped.
    }
  }

  private listen(): void {
    const Ctor = recognitionCtor();
    const events = this.events;
    if (!Ctor || !events || !this.wanted || this.suspended) return;
    this.abort();
    const rec = new Ctor();
    this.rec = rec;
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onresult = (event) => {
      let finalText = "";
      let partial = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const text = result?.[0]?.transcript ?? "";
        if (result?.isFinal) finalText += text;
        else partial += text;
      }
      if (partial.trim()) events.onPartial(partial.trim());
      if (finalText.trim()) events.onFinal(finalText.trim());
    };
    rec.onerror = (event) => {
      if (event.error === "aborted" || event.error === "no-speech") return;
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        this.wanted = false;
        events.onError("Microphone blocked. Allow the mic for this site in the browser settings, then tap the mic.");
        return;
      }
      if (event.error === "audio-capture") {
        this.wanted = false;
        events.onError("No microphone found on this device.");
      }
    };
    rec.onend = () => {
      if (this.rec !== rec) return;
      this.rec = null;
      if (!this.wanted || this.suspended) return;
      const now = Date.now();
      this.restarts = this.restarts.filter((stamp) => now - stamp < 12_000);
      if (this.restarts.length >= 8) {
        this.wanted = false;
        events.onError("Listening keeps stopping. Tap the mic to start it again.");
        return;
      }
      this.restarts.push(now);
      this.timer = window.setTimeout(() => this.listen(), 300);
    };
    try {
      rec.start();
    } catch {
      events.onError("Couldn't start the microphone. Tap the mic to try again.");
    }
  }
}
