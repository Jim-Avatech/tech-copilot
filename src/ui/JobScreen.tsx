import { useEffect, useRef, useState, type Ref } from "react";
import { DEMO_BEATS } from "../logic/demo";
import { formatClock, formatElapsed, formatMeasurementValue, jobTypeLabel, measurementHint } from "../logic/format";
import { jobTimeline, jobTitle } from "../model/job";
import type { EquipmentCard, Job, TimelineItem } from "../model/types";
import { useSession, type ListenMode } from "../session/Session";
import { BackIcon, MicIcon } from "./icons";

function statusLabel(mode: ListenMode, typingOnly: boolean): string {
  if (mode === "thinking") return "Thinking";
  if (mode === "speaking") return "Speaking";
  if (mode === "listening") return "Listening";
  return typingOnly ? "Typing" : "Mic off";
}

export function JobScreen({ job }: { job: Job }) {
  const { phase, focusJob, pauseMic, toggleMic, submitText, endJob, useDemoPlate, readPlateFile, dismissBanner } = useSession();
  const live = phase?.jobId === job.id ? phase : null;
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [plateOpen, setPlateOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const lastRow = useRef<HTMLLIElement>(null);
  const timeline = jobTimeline(job);
  const mode: ListenMode = live?.mode ?? "mic-off";
  const typingOnly = live ? !live.speechSupported && !job.demo : false;
  const lastAnswer = job.qa[job.qa.length - 1];

  useEffect(() => {
    focusJob(job.id);
    return () => pauseMic();
  }, [job.id, focusJob, pauseMic]);

  useEffect(() => {
    if (!live?.speechSupported && !job.demo) setTyping(true);
  }, [live?.speechSupported, job.demo]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    lastRow.current?.scrollIntoView({ block: "nearest" });
  }, [timeline.length, live?.partial]);

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    await readPlateFile(job.id, file);
  }

  return (
    <section
      className="screen job-screen"
      data-testid="demo-progress"
      data-state={job.demo ? (job.demoBeat >= DEMO_BEATS.length ? "done" : "playing") : "live"}
    >
      <header className="topbar">
        <a className="icon-btn" href="#/" aria-label="Back">
          <BackIcon />
        </a>
        <div className="topbar-copy">
          <p className="eyebrow">
            {job.demo ? "Demo" : jobTypeLabel(job.type)} · {formatElapsed(job.startedAt, now)}
          </p>
          <h1>{jobTitle(job)}</h1>
        </div>
        <button type="button" className="end-btn" data-testid="end-job" onClick={() => setConfirmEnd(true)}>
          End
        </button>
      </header>

      <div className="status-wrap">
        <p className={`status mode-${mode}`} data-testid="listening-status" role="status">
          <span className="dot" />
          {statusLabel(mode, typingOnly)}
          {live?.partial ? <span className="partial">{live.partial}</span> : null}
        </p>
        {job.equipment && (
          <button type="button" className="equip-chip" onClick={() => setPlateOpen(true)}>
            {job.card?.headline ?? jobTitle(job)}
          </button>
        )}
      </div>

      {live?.banner && (
        <button type="button" className="banner" onClick={dismissBanner}>
          {live.banner}
        </button>
      )}

      <div className="log-scroll">
        {timeline.length === 0 ? (
          <p className="empty-copy">Listening. Talk through what you see. Readings and parts land here.</p>
        ) : (
          <ul className="log" data-testid="job-log">
            {timeline.map((item, index) => (
              <LogRow key={`${item.type}-${item.order}`} item={item} rowRef={index === timeline.length - 1 ? lastRow : undefined} />
            ))}
          </ul>
        )}
        {job.transcript.length > 0 && (
          <details className="transcript">
            <summary>Transcript ({job.transcript.length})</summary>
            <ol>
              {job.transcript.map((segment) => (
                <li key={segment.id} className={segment.speaker === "agent" ? "agent-line" : undefined}>
                  <span>{segment.speaker === "agent" ? "Copilot" : "Tech"}</span>
                  {segment.text}
                </li>
              ))}
            </ol>
          </details>
        )}
      </div>

      {lastAnswer && (
        <div className="answer-card" data-testid="agent-answer">
          <p className="eyebrow">{lastAnswer.source === "gemini" ? "Gemini" : "Field guide"}</p>
          <p>{lastAnswer.answer}</p>
        </div>
      )}

      {typing && (
        <form
          className="composer"
          onSubmit={(event) => {
            event.preventDefault();
            const text = draft.trim();
            if (!text) return;
            submitText(text);
            setDraft("");
          }}
        >
          <input
            data-testid="composer"
            value={draft}
            placeholder="Reading, finding, or question"
            enterKeyHint="send"
            onChange={(event) => setDraft(event.target.value)}
          />
          <button type="submit" data-testid="composer-send">
            Send
          </button>
        </form>
      )}

      <div className="dock">
        <button
          type="button"
          className={`mic mode-${mode} ${live?.micOn ? "on" : ""}`}
          data-testid="mic-toggle"
          aria-pressed={Boolean(live?.micOn)}
          aria-label={live?.micOn ? "Turn microphone off" : "Turn microphone on"}
          onClick={toggleMic}
        >
          <MicIcon />
        </button>
        <button
          type="button"
          className="dock-btn"
          data-testid="capture-nameplate"
          onClick={() => {
            if (job.demo && !job.equipment) useDemoPlate(job.id);
            setPlateOpen(true);
          }}
        >
          Nameplate
        </button>
        <button type="button" className="dock-btn" data-testid="type-toggle" aria-expanded={typing} onClick={() => setTyping((open) => !open)}>
          Type
        </button>
      </div>

      {confirmEnd && (
        <div className="sheet-root" role="dialog" aria-modal="true" aria-labelledby="end-title">
          <div className="sheet">
            <h2 id="end-title">End this job?</h2>
            <p>The summary is built from the log on this phone.</p>
            <button type="button" className="btn-primary" data-testid="confirm-end" onClick={() => endJob(job.id)}>
              Build summary
            </button>
            <button type="button" className="btn-ghost" onClick={() => setConfirmEnd(false)}>
              Keep working
            </button>
          </div>
        </div>
      )}

      {plateOpen && (
        <div className="sheet-root" role="dialog" aria-modal="true" aria-labelledby="plate-title">
          <div className="sheet plate-sheet">
            <div className="sheet-bar">
              <h2 id="plate-title">Nameplate</h2>
              <button type="button" className="text-link as-button" data-testid="close-nameplate" onClick={() => setPlateOpen(false)}>
                Back to job
              </button>
            </div>
            {job.demo && !job.card && (
              <button type="button" className="btn-primary" onClick={() => useDemoPlate(job.id)}>
                Load sample plate
              </button>
            )}
            {!job.demo && !job.card && (
              <div className="plate-actions">
                <button type="button" className="btn-primary" onClick={() => cameraRef.current?.click()}>
                  Take photo
                </button>
                <button type="button" className="btn-ghost" onClick={() => libraryRef.current?.click()}>
                  Choose photo
                </button>
                <input
                  ref={cameraRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  hidden
                  onChange={(event) => void onPhoto(event.target.files?.[0])}
                />
                <input ref={libraryRef} type="file" accept="image/*" hidden onChange={(event) => void onPhoto(event.target.files?.[0])} />
              </div>
            )}
            {job.card && <NameplateCard card={job.card} demo={job.demo} />}
            {job.demo && job.card && <p className="help">Sample plate for the demo. A real job uses the camera.</p>}
            {!job.demo && job.card && (
              <button type="button" className="btn-ghost" onClick={() => cameraRef.current?.click()}>
                Retake photo
              </button>
            )}
            {!job.demo && job.card && (
              <input
                ref={cameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={(event) => void onPhoto(event.target.files?.[0])}
              />
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function NameplateCard({ card, demo }: { card: EquipmentCard; demo: boolean }) {
  return (
    <article className="nameplate" data-testid="nameplate-card">
      <p className="eyebrow">{demo ? "Sample plate" : "From the photo"}</p>
      <h3>{card.headline}</h3>
      <div className="spec-grid">
        {card.specs.map((spec) => (
          <div key={spec.label} className={spec.label === "Electrical" ? "spec spec-wide" : "spec"}>
            <span>
              {spec.label}
              {spec.guessed ? <em>Interpreted</em> : null}
            </span>
            <strong>{spec.value}</strong>
            {spec.hint && <small>{spec.hint}</small>}
          </div>
        ))}
      </div>
      <h3>Common failure points</h3>
      <ul>
        {card.failures.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <h3>{card.checklistTitle}</h3>
      <ol>
        {card.checklist.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ol>
      <p className="disclaimer">{card.disclaimer}</p>
    </article>
  );
}

function LogRow({ item, rowRef }: { item: TimelineItem; rowRef?: Ref<HTMLLIElement> }) {
  const time = formatClock(item.at);
  if (item.type === "measurement") {
    const hint = measurementHint(item.measurement);
    return (
      <li ref={rowRef} className="log-row measure" data-kind="measurement">
        <div className="log-kicker">
          <span>{item.measurement.label}</span>
          <time>{time}</time>
        </div>
        <p className="reading">
          {formatMeasurementValue(item.measurement)}
          {hint && (
            <em className={`hint hint-${hint.toLowerCase()}`} title="Typical residential range, not this unit's spec">
              {hint} · typical
            </em>
          )}
          {item.measurement.derived && <em className="hint hint-calc">Calculated</em>}
        </p>
      </li>
    );
  }
  if (item.type === "finding") {
    return (
      <li ref={rowRef} className={`log-row finding ${item.severity}`} data-kind="finding">
        <div className="log-kicker">
          <span>{item.severity === "fault" ? "Fault" : item.severity === "watch" ? "Watch" : "Check"}</span>
          <time>{time}</time>
        </div>
        <p>{item.text}</p>
      </li>
    );
  }
  if (item.type === "answer") {
    return (
      <li ref={rowRef} className="log-row answer" data-kind="answer">
        <div className="log-kicker">
          <span>Copilot</span>
          <time>{time}</time>
        </div>
        <p>{item.answer}</p>
      </li>
    );
  }
  return (
    <li ref={rowRef} className="log-row action" data-kind={item.type}>
      <div className="log-kicker">
        <span>{item.type === "part" ? "Part" : "Action"}</span>
        <time>{time}</time>
      </div>
      <p>{item.text}</p>
    </li>
  );
}
