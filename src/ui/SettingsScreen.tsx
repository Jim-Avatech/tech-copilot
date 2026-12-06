import { useRef, useState } from "react";
import { toast } from "sonner";
import { clearApiKey, getApiKey, setApiKey } from "../model/storage";
import { useSession } from "../session/Session";
import { downloadJson } from "./share";
import { Screen } from "./page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";

export function SettingsScreen() {
  const { exportAll, importAll, resetDemo } = useSession();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [draft, setDraft] = useState("");
  const [saved, setSaved] = useState(() => Boolean(getApiKey()));
  const host = window as Window & { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  const speech = Boolean(host.SpeechRecognition || host.webkitSpeechRecognition);
  const tts = typeof window !== "undefined" && "speechSynthesis" in window;
  const wake = typeof navigator !== "undefined" && "wakeLock" in navigator;

  return (
    <Screen title="Settings" eyebrow="On this phone" back="#/" testId="settings-screen">
      <Card className="gap-3 p-4">
        <h2 className="text-base font-medium">Gemini key</h2>
        <p className="text-sm text-muted-foreground">The key stays in this browser. It is not built into the app.</p>
        <p className="text-sm">
          <a className="font-medium text-foreground underline-offset-4 hover:underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
            Get a free key in Google AI Studio
          </a>
        </p>
        <p className="text-sm text-muted-foreground">Free-tier requests may be used by Google to improve their products. Test on non-customer jobs.</p>
        {saved ? <p className="text-sm font-medium">A key is saved on this device.</p> : null}
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            try {
              setApiKey(draft);
              const next = Boolean(draft.trim());
              setSaved(next);
              setDraft("");
              toast(next ? "Key saved on this device." : "Key removed.");
            } catch {
              toast.error("Couldn't save on this device.");
            }
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="gemini-key">{saved ? "Replace key" : "Paste key"}</Label>
            <Input
              id="gemini-key"
              className="h-11"
              data-testid="api-key-input"
              type="password"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              value={draft}
              placeholder="Paste key"
              onChange={(event) => setDraft(event.target.value)}
            />
          </div>
          <div className={saved ? "grid grid-cols-2 gap-2" : "space-y-2"}>
            <Button type="submit" className="h-11 w-full" data-testid="save-key">
              Save key
            </Button>
            {saved ? (
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => {
                  clearApiKey();
                  setSaved(false);
                  setDraft("");
                  toast("Key removed from this device.");
                }}
              >
                Remove
              </Button>
            ) : null}
          </div>
        </form>
      </Card>

      <Card className="gap-3 p-4">
        <h2 className="text-base font-medium">Book on this phone</h2>
        <p className="text-sm text-muted-foreground">Reset only replaces the built-in demo customers. Jobs you created stay.</p>
        <Button
          type="button"
          variant="outline"
          className="h-11"
          data-testid="export-data"
          onClick={() => {
            downloadJson("tech-copilot-book.json", JSON.parse(exportAll()) as unknown);
            toast("Export downloaded.");
          }}
        >
          Export all data
        </Button>
        <Button type="button" variant="outline" className="h-11" onClick={() => fileRef.current?.click()}>
          Import JSON
        </Button>
        <input
          ref={fileRef}
          data-testid="import-file"
          type="file"
          accept="application/json"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            void file.text().then((text) => {
              try {
                const error = importAll(JSON.parse(text));
                toast(error ?? "Book replaced from the file.");
              } catch {
                toast.error("That file isn't JSON.");
              }
            });
          }}
        />
        <Button
          type="button"
          variant="outline"
          className="h-11"
          data-testid="reset-demo"
          onClick={() => {
            if (!confirmReset) {
              setConfirmReset(true);
              return;
            }
            resetDemo();
            setConfirmReset(false);
            toast("Demo customers restored.");
          }}
        >
          {confirmReset ? "Confirm reset demo data" : "Reset demo data"}
        </Button>
      </Card>

      <Button variant="outline" className="h-11 w-full" asChild>
        <a href="#/history">Job history</a>
      </Button>

      <Card className="gap-2 p-4">
        <h2 className="text-base font-medium">This browser</h2>
        <ul className="divide-y text-sm">
          <li className="flex justify-between py-2"><span className="text-muted-foreground">Speech recognition</span><span>{speech ? "Available" : "Not supported"}</span></li>
          <li className="flex justify-between py-2"><span className="text-muted-foreground">Spoken answers</span><span>{tts ? "Available" : "Not supported"}</span></li>
          <li className="flex justify-between py-2"><span className="text-muted-foreground">Keep screen awake</span><span>{wake ? "Available" : "Not supported"}</span></li>
        </ul>
        <p className="text-sm text-muted-foreground">iPhone Safari often stops the mic after a pause or after the app talks. Tap the mic to start it again. The text answer stays on screen.</p>
      </Card>
    </Screen>
  );
}
