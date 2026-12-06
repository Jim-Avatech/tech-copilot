import type { TextToSpeech } from "./types";

/** Browser speechSynthesis. iOS only speaks after a user gesture, and onend is unreliable. */
export class BrowserTts implements TextToSpeech {
  readonly id = "browser-tts";
  private primed = false;

  isSupported(): boolean {
    return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
  }

  unlock(): void {
    if (!this.isSupported()) return;
    this.primed = true;
    try {
      window.speechSynthesis.resume();
      const primer = new SpeechSynthesisUtterance(" ");
      primer.volume = 0;
      window.speechSynthesis.speak(primer);
    } catch {
      // The text answer still shows if speech cannot start.
    }
  }

  cancel(): void {
    if (!this.isSupported()) return;
    window.speechSynthesis.cancel();
  }

  speak(text: string): Promise<void> {
    const cleaned = text.replace(/\s+/g, " ").trim();
    if (!cleaned || !this.isSupported()) return Promise.resolve();
    // Automation has no audio device and often never fires utterance end.
    if (navigator.webdriver) return Promise.resolve();
    if (!this.primed) this.unlock();
    return new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.rate = 1.02;
      utterance.lang = "en-US";
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve();
      };
      const timer = window.setTimeout(() => {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore.
        }
        finish();
      }, Math.min(12_000, 1500 + cleaned.length * 45));
      utterance.onend = finish;
      utterance.onerror = finish;
      try {
        window.speechSynthesis.resume();
        window.speechSynthesis.speak(utterance);
      } catch {
        finish();
      }
    });
  }
}
