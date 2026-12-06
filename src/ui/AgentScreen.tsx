import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { formatVisit, localDate } from "../crm/dates";
import { formatAddress } from "../crm/labels";
import { isUndone } from "../crm/events";
import { inferJob, type GeoPoint } from "../logic/context";
import { formatMeasurementValue, measurementHint } from "../logic/format";
import { specForPrompt, type UiSpec } from "../logic/genui";
import { buildJobSummary } from "../logic/summary";
import { useSession } from "../session/Session";
import { GenView } from "./GenView";
import { Button } from "@/components/ui/button";

type Item =
  | { id: string; type: "text"; from: "agent" | "user"; text: string }
  | { id: string; type: "spec"; spec: UiSpec }
  | { id: string; type: "receipt"; eventId: string; text: string };

let seq = 0;
const nid = () => `m-${Date.now()}-${seq++}`;

export function AgentScreen() {
  const { db, phase, jobs, startAppointment, submitText, undo, wrapVisit } = useSession();
  const [items, setItems] = useState<Item[]>([]);
  const [draft, setDraft] = useState("");
  const [forced, setForced] = useState<string | null>(null);
  const [position, setPosition] = useState<GeoPoint | null>(null);
  const [started, setStarted] = useState(false);
  const seen = useRef(new Set<string>());
  const checksRef = useRef<string[]>([]);
  const threadRef = useRef<HTMLDivElement>(null);
  const [tail, setTail] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const job = jobs.find((item) => item.id === (phase?.jobId ?? forced)) ?? null;
  const context = inferJob(db, new Date(), position, forced);

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setPosition(null),
      { maximumAge: 60_000, timeout: 4000 },
    );
  }, []);

  useEffect(() => {
    if (started) return;
    setStarted(true);
    const today = localDate(new Date());
    const visits = db.appointments
      .filter((item) => item.date === today && item.status !== "canceled")
      .sort((a, b) => a.windowStart.localeCompare(b.windowStart));
    const open = visits.filter((item) => item.status === "scheduled" || item.status === "on_site");
    const first = open[0];
    const firstJob = db.jobs.find((item) => item.id === first?.jobId);
    const firstAccount = db.accounts.find((item) => item.id === firstJob?.accountId);
    const firstProperty = db.properties.find((item) => item.id === firstJob?.propertyId);
    const hour = new Date().getHours();
    const hello = hour < 12 ? "Good morning." : hour < 17 ? "Good afternoon." : "Good evening.";
    const next: Item[] = [
      {
        id: nid(),
        type: "text",
        from: "agent",
        text: first ? `${hello} Here's the next stop.` : `${hello} Nothing is scheduled today.`,
      },
    ];
    if (first) {
      next.push({
        id: nid(),
        type: "spec",
        spec: {
          type: "record",
          id: "next-stop",
          title: firstAccount?.name ?? "Next stop",
          lines: [
            { label: "Window", value: formatVisit(first.date, first.windowStart, first.windowEnd) },
            { label: "Complaint", value: firstJob?.problem ?? "Visit" },
            ...(firstProperty?.accessNotes ? [{ label: "Access", value: firstProperty.accessNotes }] : []),
          ],
        },
      });
      next.push({
        id: nid(),
        type: "spec",
        spec: {
          type: "choices",
          id: "briefing",
          prompt: firstAccount ? `Start with ${firstAccount.name}?` : "Where should we start?",
          options: open.slice(0, 4).map((item) => {
            const related = db.jobs.find((job) => job.id === item.jobId);
            const account = db.accounts.find((entry) => entry.id === related?.accountId);
            return { id: `go:${item.id}`, label: `${account?.name ?? "Job"} · ${item.windowStart}` };
          }),
        },
      });
    }
    setItems(next);
    fieldRef.current?.focus();
  }, [db, started]);

  useEffect(() => {
    setItems((prev) => {
      const kept = prev.filter((item) => item.type !== "receipt" || !isUndone(db, item.eventId));
      const additions: Item[] = [];
      for (const event of db.events ?? []) {
        if (event.type !== "reading.logged" || seen.current.has(event.id) || isUndone(db, event.id)) continue;
        seen.current.add(event.id);
        additions.push({ id: event.id, type: "receipt", eventId: event.id, text: event.summary });
      }
      if (!additions.length && kept.length === prev.length) return prev;
      return [...kept, ...additions];
    });
  }, [db]);

  useLayoutEffect(() => {
    const scroller = threadRef.current;
    if (!scroller) return;
    const nodes = [...scroller.querySelectorAll<HTMLElement>("[data-thread-item]")];
    if (!nodes.length) return;
    const view = scroller.clientHeight;
    const last = nodes[nodes.length - 1];
    const lastBottom = last.offsetTop + last.offsetHeight;
    let boundary = last.offsetTop;
    if (last.offsetHeight <= view) {
      for (const node of nodes) {
        if (lastBottom - node.offsetTop <= view + 1) {
          boundary = node.offsetTop;
          break;
        }
      }
    }
    const contentHeight = scroller.scrollHeight - tail;
    const neededTail = Math.max(0, boundary + view - contentHeight);
    if (neededTail !== tail) {
      setTail(neededTail);
      return;
    }
    scroller.scrollTop = boundary;
  }, [items, tail]);

  const say = (from: "agent" | "user", text: string) => setItems((prev) => [...prev, { id: nid(), type: "text", from, text }]);
  const show = (spec: UiSpec) => setItems((prev) => [...prev, { id: nid(), type: "spec", spec }]);

  const onSite = (jobId: string) => {
    setForced(jobId);
    const account = db.accounts.find((item) => item.id === db.jobs.find((job) => job.id === jobId)?.accountId);
    const property = db.properties.find((item) => item.id === db.jobs.find((job) => job.id === jobId)?.propertyId);
    say("agent", `On site: ${account?.name ?? "this job"}${property ? `, ${formatAddress(property.address)}` : ""}. Call out readings as you take them. I'll write them down.`);
  };

  const act = async (token: string) => {
    if (token.startsWith("go:")) {
      const id = token.slice(3);
      setItems((prev) => prev.filter((item) => !(item.type === "spec" && item.spec.id === "briefing")));
      startAppointment(id);
      const appointment = db.appointments.find((item) => item.id === id);
      say("agent", "I've got that visit open. Tell me when you're there.");
      show({ type: "choices", id: "arrive", prompt: "Set the job from here?", options: [{ id: `arrive:${appointment?.jobId ?? ""}`, label: "I've arrived" }] });
      return;
    }
    if (token.startsWith("arrive:")) {
      onSite(token.slice(7));
      return;
    }
    if (token.startsWith("Checked:") || token.startsWith("Unchecked:")) {
      const on = token.startsWith("Checked:");
      const label = token.slice(token.indexOf(":") + 1).trim();
      checksRef.current = on ? [...checksRef.current.filter((item) => item !== label), label] : checksRef.current.filter((item) => item !== label);
      return;
    }
    if (token === "wrap") {
      if (!job) return;
      const summary = buildJobSummary(job);
      const flame = [...job.measurements].reverse().find((item) => item.kind === "flame_current");
      const hint = flame ? measurementHint(flame) : null;
      wrapVisit(job.id);
      say("agent", "Here's the wrap-up.");
      show({
        type: "record",
        id: "wrap-summary",
        title: "Wrap-up",
        lines: [
          { label: "Complaint", value: job.problem || "Not written down" },
          ...(flame ? [{ label: "Flame sensor", value: `${formatMeasurementValue(flame)}${hint === "Low" || hint === "High" ? `, ${hint.toLowerCase()} vs typical` : ""}` }] : []),
          { label: "Checklist", value: checksRef.current.length ? checksRef.current.join("; ") : "Nothing checked off" },
          { label: "Customer note", value: summary.customerNotes },
        ],
      });
      if (!job.equipment) say("agent", "Want to snap the nameplate before you go?");
      return;
    }
    await send(token);
  };

  const send = async (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    setDraft("");
    say("user", text);
    const lower = text.toLowerCase();
    if (/^(yes|yeah|start|let's go|lets go)/.test(lower) && !job) {
      const first = db.appointments.find((item) => item.date === localDate(new Date()) && item.status === "scheduled");
      if (first) {
        await act(`go:${first.id}`);
        return;
      }
    }
    if (/history|last time|what did we do|equipment/.test(lower) && (job || context.status === "sure")) {
      const jobId = job?.id ?? (context.status === "sure" ? context.jobId : "");
      const related = db.jobs.find((item) => item.id === jobId);
      const account = db.accounts.find((item) => item.id === related?.accountId);
      const property = db.properties.find((item) => item.id === related?.propertyId);
      const past = db.jobs.filter((item) => item.accountId === account?.id && item.status === "completed");
      show({
        type: "record",
        id: `rec-${jobId}`,
        title: account?.name ?? "Record",
        lines: [
          { label: "Address", value: property ? formatAddress(property.address) : "—" },
          { label: "Access", value: property?.accessNotes || "None on file" },
          { label: "This visit", value: related?.problem || "—" },
          { label: "Last time", value: past[0]?.problem || "No completed visit on file" },
        ],
      });
      say("agent", past[0] ? `Last time: ${past[0].problem}` : "Nothing completed is on file yet. Here's the record.");
      return;
    }
    const generated = /checklist|form|static pressure|heat pump/.test(lower) ? await specForPrompt(text) : null;
    if (generated) {
      show(generated);
      say("agent", "Here's a card for that. Tap it as you go. I won't file anything until you tell me a reading.");
      return;
    }
    if (/wrap up|wrap-up|i'm done|im done|finish the paperwork/.test(lower)) {
      show({ type: "confirm", id: "wrap", prompt: "Wrap up and write the summary?" });
      return;
    }
    if (phase?.jobId) {
      submitText(text);
      return;
    }
    say("agent", "Tell me which job, or pick one above, and I'll take it from there.");
  };

  const talk = () => {
    const Speech = (window as Window & { webkitSpeechRecognition?: new () => { start: () => void; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; lang: string } }).webkitSpeechRecognition;
    if (!Speech) {
      say("agent", "This browser has no speech API. Use the keyboard mic, or type.");
      fieldRef.current?.focus();
      return;
    }
    const rec = new Speech();
    rec.lang = "en-US";
    rec.onresult = (event) => {
      const said = event.results[0]?.[0]?.transcript ?? "";
      if (said) void send(said);
    };
    rec.start();
  };

  return (
    <section className="flex h-full min-h-0 w-full flex-1 flex-col" data-testid="agent-home">
      {job || forced ? (
        <div className="shrink-0 border-b bg-background px-4 py-2.5" data-testid="context-label">
          <p className="text-sm leading-5">{context.status === "sure" ? context.label : "Confirming the job"}</p>
        </div>
      ) : null}
      <div ref={threadRef} className="relative min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3" data-testid="transcript">
        {items.map((item) => {
          if (item.type === "spec") return <div key={item.id} data-thread-item><GenView spec={item.spec} onEvent={(message) => void act(message)} /></div>;
          if (item.type === "receipt") {
            return (
              <div key={item.id} data-thread-item className="flex items-center justify-between gap-3 rounded-xl border bg-card px-3 py-2" data-testid="action-receipt">
                <p className="text-sm">{item.text}</p>
                <Button type="button" variant="outline" className="h-11 shrink-0" data-testid="undo-receipt" onClick={() => undo(item.eventId)}>Undo</Button>
              </div>
            );
          }
          return (
            <p key={item.id} data-thread-item className={`max-w-[95%] text-sm whitespace-pre-wrap ${item.from === "user" ? "ml-auto rounded-2xl bg-muted px-3 py-2" : ""}`} data-testid={item.from === "agent" ? "agent-line" : "user-line"}>
              {item.text}
            </p>
          );
        })}
        <div ref={endRef} data-thread-end />
        {tail > 0 ? <div data-thread-tail style={{ height: tail }} /> : null}
      </div>
      <form
        data-testid="composer-dock"
        className="mt-auto flex w-full shrink-0 items-end gap-2 border-t bg-background p-3 pb-[max(0.75rem,min(var(--safe-bottom),2.125rem))]"
        onSubmit={(event) => {
          event.preventDefault();
          void send(draft);
        }}
      >
        <Button type="button" variant="outline" size="icon" className="size-11 shrink-0" aria-label="Tap to talk" onClick={talk}>
          <Mic />
        </Button>
        <textarea
          ref={fieldRef}
          data-testid="composer"
          rows={1}
          value={draft}
          placeholder="Message"
          enterKeyHint="send"
          autoCapitalize="sentences"
          autoCorrect="on"
          spellCheck
          className="max-h-32 min-h-11 flex-1 resize-none rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus-visible:border-ring"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void send(draft);
            }
          }}
        />
        <Button type="submit" className="h-11" data-testid="composer-send">Send</Button>
      </form>
    </section>
  );
}
