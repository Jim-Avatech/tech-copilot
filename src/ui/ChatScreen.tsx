import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Check, Mic, X } from "lucide-react";
import { toast } from "sonner";
import { DEMO_BEATS, isFastPace } from "../logic/demo";
import { formatMeasurementValue, jobTypeLabel, measurementHint } from "../logic/format";
import { jobTimeline } from "../model/job";
import type { Job } from "../model/types";
import { isUndone } from "../crm/events";
import { useSession } from "../session/Session";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

function useReveal(text: string, active: boolean) {
  const [count, setCount] = useState(active ? 0 : text.length);
  useEffect(() => {
    if (!active) {
      setCount(text.length);
      return;
    }
    setCount(0);
    let shown = 0;
    const step = isFastPace() ? 28 : 4;
    const timer = window.setInterval(() => {
      shown += step;
      setCount(shown);
      if (shown >= text.length) window.clearInterval(timer);
    }, isFastPace() ? 16 : 28);
    return () => window.clearInterval(timer);
  }, [text, active]);
  return text.slice(0, Math.min(count, text.length));
}

export function ChatScreen({ job, contextLabel, contextHref }: { job: Job | null; contextLabel: string; contextHref?: string }) {
  const { db, phase, toggleMic, submitText, endJob, useDemoPlate, confirmPlate, undo, startAppointment, readPlateFile, dismissBanner } = useSession();
  const [draft, setDraft] = useState("");
  const [contextOn, setContextOn] = useState(true);
  const [plateOpen, setPlateOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [endKey, setEndKey] = useState(0);
  const plateFile = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const live = job && phase?.jobId === job.id ? phase : null;
  const timeline = job ? jobTimeline(job) : [];
  const lastAnswer = job?.qa.at(-1)?.answer ?? "";
  const revealed = useReveal(lastAnswer, Boolean(lastAnswer) && live?.mode === "speaking");
  const shownAnswer = live?.mode === "speaking" ? revealed : lastAnswer;
  const saves = (db.events ?? []).filter((event) => event.type === "equipment.saved" && event.jobId === job?.id && !isUndone(db, event.id));
  const pendingSave = Boolean(job?.equipment && job.card && saves.length === 0);
  const demoAppt = job
    ? null
    : db.appointments.find((appointment) => {
        const related = db.jobs.find((item) => item.id === appointment.jobId);
        return related?.demo && appointment.status !== "done" && appointment.status !== "canceled" && contextLabel.includes(db.accounts.find((account) => account.id === related.accountId)?.name ?? "___");
      });

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [timeline.length, shownAnswer, plateOpen, saves.length]);

  const mode = live?.mode ?? "mic-off";
  const status = mode === "thinking" ? "Thinking" : mode === "speaking" ? "Speaking" : mode === "listening" ? "Listening" : "Mic off";

  return (
    <section
      className="flex min-h-0 flex-1 flex-col"
      data-testid="demo-progress"
      data-state={job?.demo ? (job.demoBeat >= DEMO_BEATS.length ? "done" : "playing") : job ? "live" : "idle"}
    >
      <div className="border-b px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-medium text-muted-foreground">Copilot</p>
          {job && (
            <Button type="button" variant="outline" className="h-11 shrink-0" data-testid="end-job" onClick={() => { setEndKey((value) => value + 1); setConfirmEnd(true); }}>
              End
            </Button>
          )}
        </div>
        <h1 className="text-lg font-semibold tracking-tight">{job?.problem || "Ask Tech Copilot"}</h1>
      </div>

      <div className="flex items-center gap-2 px-4 py-2">
        <p className="text-sm text-muted-foreground" data-testid="listening-status" role="status">
          <span className={`mr-2 inline-block size-2 rounded-full ${mode === "listening" || mode === "speaking" ? "bg-primary" : "bg-muted-foreground"}`} />
          {job ? status : "Ready"}
          {live?.partial ? <span className="ml-2 italic">{live.partial}</span> : null}
        </p>
        {contextOn && (
          <div className="flex min-w-0 items-center" data-testid="context-chip">
            <Badge variant="secondary" className="max-w-[12rem] truncate">
              {contextHref ? <a href={contextHref}>{contextLabel}</a> : contextLabel}
            </Badge>
            <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Remove context" data-testid="remove-context" onClick={() => setContextOn(false)}>
              <X />
            </Button>
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {!job && (
          <Card className="p-4">
            <p className="text-sm text-muted-foreground">I can use the record you opened. Nothing is changed until you confirm it.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {demoAppt && (
                <Button type="button" className="h-11" data-testid="start-demo-chat" onClick={() => startAppointment(demoAppt.id)}>
                  Start no-heat demo
                </Button>
              )}
            </div>
          </Card>
        )}

        <ul className="space-y-2" data-testid="job-log">
          {timeline.map((item) => {
            if (item.type === "measurement") {
              const hint = measurementHint(item.measurement);
              return (
                <li key={item.order}>
                  <Card className="px-3 py-2">
                    <p className="text-xs text-muted-foreground">{item.measurement.label}</p>
                    <p className="font-mono text-lg">
                      {formatMeasurementValue(item.measurement)}
                      {hint && <Badge className="ml-2" variant="secondary">{hint} · typical</Badge>}
                      {item.measurement.derived && <Badge className="ml-2" variant="outline">Calculated</Badge>}
                    </p>
                  </Card>
                </li>
              );
            }
            if (item.type === "answer") return null;
            const text = item.type === "finding" || item.type === "part" || item.type === "action" ? item.text : "";
            if (!text) return null;
            return (
              <li key={`${item.type}-${item.order}`} className="text-sm text-muted-foreground">
                {text}
              </li>
            );
          })}
        </ul>

        {job?.transcript.filter((segment) => segment.speaker === "tech").slice(-4).map((segment) => (
          <div key={segment.id} className="ml-8 rounded-2xl bg-muted px-3 py-2 text-sm">
            {segment.text}
          </div>
        ))}

        {shownAnswer && (
          <Card className="p-4" data-testid="agent-answer">
            <p className="mb-1 text-xs font-medium text-muted-foreground">Tech Copilot · {job?.qa.at(-1)?.source === "gemini" ? "Gemini" : "Field guide"}</p>
            <div className="prose prose-sm max-w-none text-sm leading-relaxed dark:prose-invert">
              <ReactMarkdown>{shownAnswer}</ReactMarkdown>
            </div>
          </Card>
        )}

        {job?.card && (
          <Card className="p-4" data-testid="nameplate-card">
            <p className="text-xs font-medium text-muted-foreground">{job.demo ? "Sample plate" : "From the photo"}</p>
            <h2 className="text-xl font-semibold tracking-tight">{job.card.headline}</h2>
            <dl className="mt-2 divide-y">
              {job.card.specs.map((spec) => (
                <div key={spec.label} className="flex items-baseline justify-between gap-3 py-1">
                  <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                    {spec.label}
                    {spec.guessed ? <Badge className="ml-1" variant="secondary">Interpreted</Badge> : null}
                  </dt>
                  <dd className="text-right font-mono text-sm">{spec.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-xs text-muted-foreground">{job.card.disclaimer}</p>
            {pendingSave && (
              <div className="mt-3 flex items-center justify-between gap-3 border-t pt-3" data-testid="agent-action">
                <p className="min-w-0 flex-1 text-sm">Save this plate to the property?</p>
                <Button type="button" className="h-11 shrink-0" data-testid="confirm-save" onClick={() => job && confirmPlate(job.id)}>
                  <Check className="size-4" /> Confirm
                </Button>
              </div>
            )}
            {saves.map((event) => (
              <div key={event.id} className="mt-3 flex items-center justify-between gap-3 border-t pt-3" data-testid="agent-action">
                <p className="min-w-0 flex-1 text-sm">{event.summary}</p>
                <Button type="button" variant="outline" className="h-11 shrink-0" data-testid="undo-save" onClick={() => undo(event.id)}>
                  Undo
                </Button>
              </div>
            ))}
          </Card>
        )}
        {live?.banner ? (
          <div className="flex items-center gap-2 rounded-lg bg-muted px-3" data-testid="mic-banner">
            <p className="flex-1 text-sm">{live.banner}</p>
            <Button type="button" variant="ghost" className="h-11" onClick={dismissBanner}>Dismiss</Button>
          </div>
        ) : null}
        <div ref={endRef} />
      </div>

      {job ? (
      <form
        className="space-y-2 border-t p-3 pb-[max(0.75rem,min(var(--safe-bottom),2.125rem))]"
        onSubmit={(event) => {
          event.preventDefault();
          const text = draft.trim();
          if (!text) return;
          submitText(text);
          setDraft("");
        }}
      >
        <Input data-testid="composer" value={draft} placeholder="Reading, finding, or question" className="h-11" onChange={(event) => setDraft(event.target.value)} />
        <div className="grid grid-cols-[auto_1fr_auto] gap-2">
          <Button type="button" size="icon" variant={live?.micOn ? "default" : "outline"} className="size-11" data-testid="mic-toggle" aria-pressed={Boolean(live?.micOn)} aria-label={live?.micOn ? "Turn microphone off" : "Turn microphone on"} onClick={toggleMic}>
            <Mic />
          </Button>
          <Button type="button" variant="outline" className="h-11" data-testid="capture-nameplate" onClick={() => {
            if (job.demo && !job.equipment) {
              useDemoPlate(job.id);
              setPlateOpen(true);
              return;
            }
            plateFile.current?.click();
          }}>
            Plate
          </Button>
          <Button type="submit" className="h-11" data-testid="composer-send">Send</Button>
        </div>
        <input
          ref={plateFile}
          data-testid="plate-file"
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            void readPlateFile(job.id, file).then((message) => {
              if (message) toast.error(message);
              else setPlateOpen(true);
            });
          }}
        />
      </form>
      ) : null}

      <Sheet open={plateOpen} onOpenChange={setPlateOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Nameplate</SheetTitle>
          </SheetHeader>
          {job?.card ? (
            <div className="px-4 pb-6 text-sm">
              <p className="font-medium">{job.card.headline}</p>
              <ul className="mt-3 list-disc space-y-1 pl-4 text-muted-foreground">
                {job.card.failures.slice(0, 4).map((item) => <li key={item}>{item}</li>)}
              </ul>
              <Button type="button" className="mt-4 h-11" data-testid="close-nameplate" onClick={() => setPlateOpen(false)}>Back to chat</Button>
            </div>
          ) : (
            <div className="px-4 pb-6">
              <Button type="button" className="h-11" onClick={() => { if (job) { useDemoPlate(job.id); } }}>Load sample plate</Button>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <Sheet key={endKey} open={confirmEnd} onOpenChange={setConfirmEnd}>
        <SheetContent side="bottom">
          <SheetHeader>
            <SheetTitle>End this job?</SheetTitle>
          </SheetHeader>
          <div className="flex flex-col gap-2 px-4 pb-6">
            <Button type="button" className="h-11" data-testid="confirm-end" onClick={() => job && endJob(job.id)}>Build summary</Button>
            <Button type="button" variant="outline" className="h-11" onClick={() => setConfirmEnd(false)}>Keep working</Button>
          </div>
        </SheetContent>
      </Sheet>
    </section>
  );
}

export function contextForJob(job: Job, dbName: string): string {
  return [dbName, jobTypeLabel(job.type)].filter(Boolean).join(" · ");
}
