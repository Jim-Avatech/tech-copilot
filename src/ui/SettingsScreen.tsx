import { useRef, useState } from "react";
import { clearApiKey, getApiKey, setApiKey } from "../model/storage";
import { useSession } from "../session/Session";
import { BackIcon } from "./icons";
import { downloadJson } from "./share";

export function SettingsScreen() {
  const { exportAll, importAll, resetDemo } = useSession();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [draft, setDraft] = useState("");
  const [saved, setSaved] = useState(() => Boolean(getApiKey()));
  const [message, setMessage] = useState<string | null>(null);
  const host = window as Window & { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  const speech = Boolean(host.SpeechRecognition || host.webkitSpeechRecognition);
  const tts = typeof window !== "undefined" && "speechSynthesis" in window;
  const wake = typeof navigator !== "undefined" && "wakeLock" in navigator;

  return (
    <section className="screen">
      <header className="topbar">
        <a className="icon-btn" href="#/" aria-label="Back">
          <BackIcon />
        </a>
        <div>
          <p className="eyebrow">On this phone</p>
          <h1>Settings</h1>
        </div>
      </header>
      <div className="stack">
        <section className="card">
          <h2>Gemini key</h2>
          <p className="help">
            The key stays in this browser’s local storage. It is not built into the app.
          </p>
          <p className="help">
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
              Get a free key in Google AI Studio
            </a>
          </p>
          <p className="help warn">Free-tier requests may be used by Google to improve their products. Test on non-customer jobs.</p>
          {saved && <p className="saved-key">A key is saved on this device.</p>}
          <label className="field" htmlFor="gemini-key">
            {saved ? "Replace key" : "Paste key"}
          </label>
          <input
            id="gemini-key"
            data-testid="api-key-input"
            type="password"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value={draft}
            placeholder="Paste key"
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className="row-actions">
            <button
              type="button"
              className="btn-primary slim"
              onClick={() => {
                try {
                  setApiKey(draft);
                  setSaved(Boolean(draft.trim()) || Boolean(getApiKey()));
                  if (!draft.trim()) setSaved(false);
                  setDraft("");
                  setMessage(draft.trim() ? "Key saved on this device." : "Key removed.");
                  if (!draft.trim()) clearApiKey();
                } catch {
                  setMessage("Couldn't save on this device.");
                }
              }}
            >
              Save key
            </button>
            {saved && (
              <button
                type="button"
                className="btn-ghost slim"
                onClick={() => {
                  clearApiKey();
                  setSaved(false);
                  setDraft("");
                  setMessage("Key removed from this device.");
                }}
              >
                Remove
              </button>
            )}
          </div>
          {message && <p className="help">{message}</p>}
        </section>

        <section className="card">
          <h2>Book on this phone</h2>
          <p className="help">Customers, properties, jobs, and copilot logs stay in this browser. Reset only replaces the built-in demo customers.</p>
          <button
            type="button"
            className="btn-ghost slim"
            data-testid="export-data"
            onClick={() => downloadJson(`tech-copilot-book.json`, JSON.parse(exportAll()) as unknown)}
          >
            Export all data
          </button>
          <button type="button" className="btn-ghost slim" onClick={() => fileRef.current?.click()}>
            Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              void file.text().then((text) => {
                try {
                  const error = importAll(JSON.parse(text));
                  setMessage(error ?? "Book replaced from the file.");
                } catch {
                  setMessage("That file isn't JSON.");
                }
              });
            }}
          />
          <button
            type="button"
            className="btn-ghost slim"
            data-testid="reset-demo"
            onClick={() => {
              if (!confirmReset) {
                setConfirmReset(true);
                return;
              }
              resetDemo();
              setConfirmReset(false);
              setMessage("Demo customers restored. Jobs you created are still here.");
            }}
          >
            {confirmReset ? "Confirm reset demo data" : "Reset demo data"}
          </button>
        </section>

        <section className="card">
          <h2>This browser</h2>
          <ul className="status-list">
            <li>
              <span>Speech recognition</span>
              <strong>{speech ? "Available" : "Not supported"}</strong>
            </li>
            <li>
              <span>Spoken answers</span>
              <strong>{tts ? "Available" : "Not supported"}</strong>
            </li>
            <li>
              <span>Keep screen awake</span>
              <strong>{wake ? "Available" : "Not supported"}</strong>
            </li>
          </ul>
          <p className="help">
            iPhone Safari often stops the mic after a pause or after the app talks. Tap the mic to start it again. Silent mode
            also mutes spoken answers — the text stays on screen.
          </p>
        </section>
      </div>
    </section>
  );
}
