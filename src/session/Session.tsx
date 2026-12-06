import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { answerFromKnowledge, type AnswerContext } from "../logic/answer";
import { DEMO_BEATS, beatPause } from "../logic/demo";
import { buildEquipmentCard, demoEquipment, equipmentFromRead } from "../logic/nameplate";
import { completeJob } from "../logic/summary";
import { measurementSummary } from "../logic/format";
import { appendAnswer, applyUtterance, attachEquipment, createJob, jobTitle, markDemoBeat } from "../model/job";
import { getApiKey, loadJobs, saveJobs } from "../model/storage";
import type { AnswerSource, Job, JobType } from "../model/types";
import { preparePlatePhoto } from "../providers/image";
import { createProviders } from "../providers";
import { GeminiError } from "../providers/gemini";
import type { ProviderBundle } from "../providers/types";

export type ListenMode = "listening" | "thinking" | "speaking" | "mic-off";

export interface LivePhase {
  jobId: string;
  mode: ListenMode;
  partial: string;
  banner: string | null;
  micOn: boolean;
  speechSupported: boolean;
}

interface SessionApi {
  jobs: Job[];
  phase: LivePhase | null;
  startJob: (type: JobType, demo?: boolean) => void;
  focusJob: (id: string) => void;
  pauseMic: () => void;
  toggleMic: () => void;
  submitText: (text: string) => void;
  endJob: (id: string) => void;
  deleteJob: (id: string) => void;
  useDemoPlate: (id: string) => void;
  readPlateFile: (id: string, file: File) => Promise<string | null>;
  dismissBanner: () => void;
}

const SessionContext = createContext<SessionApi | null>(null);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function contextOf(job: Job): AnswerContext {
  return {
    type: job.type,
    equipment: job.equipment,
    findings: job.findings,
    measurements: job.measurements,
  };
}

function contextBlock(job: Job): string {
  const equipment = job.equipment
    ? `${jobTitle(job)}${job.equipment.model ? ` model ${job.equipment.model}` : ""}${job.equipment.refrigerant ? `, refrigerant ${job.equipment.refrigerant}` : ""}`
    : "not captured";
  return [
    `Job type: ${job.type}`,
    `Equipment: ${equipment}`,
    `Findings: ${job.findings.map((finding) => finding.text).join("; ") || "none yet"}`,
    `Measurements: ${job.measurements.map(measurementSummary).join("; ") || "none yet"}`,
  ].join("\n");
}

function geminiBanner(error: unknown): string {
  if (error instanceof GeminiError) {
    if (error.kind === "bad-key" || error.kind === "missing-key") return "Gemini rejected the key. Check it in Settings.";
    if (error.kind === "rate-limit") return "Gemini's free tier is rate limiting. Try again in a minute. Field guide used for now.";
    if (error.kind === "network") return "Couldn't reach Gemini. Field guide used for now.";
  }
  return "Gemini didn't answer. Field guide used for now.";
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const providers = useRef<ProviderBundle | null>(null);
  if (!providers.current) providers.current = createProviders();
  const { stt, tts, llm } = providers.current;

  const [jobs, setJobs] = useState<Job[]>(() => loadJobs());
  const [phase, setPhase] = useState<LivePhase | null>(null);
  const jobsRef = useRef(jobs);
  const phaseRef = useRef(phase);
  jobsRef.current = jobs;
  phaseRef.current = phase;
  const chain = useRef(Promise.resolve());

  useEffect(() => {
    saveJobs(jobs);
  }, [jobs]);

  const commit = useCallback((next: Job) => {
    const all = jobsRef.current.some((job) => job.id === next.id)
      ? jobsRef.current.map((job) => (job.id === next.id ? next : job))
      : [next, ...jobsRef.current];
    const sorted = [...all].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    jobsRef.current = sorted;
    setJobs(sorted);
  }, []);

  const enqueue = useCallback(<T,>(task: () => Promise<T> | T): Promise<T> => {
    const run = chain.current.then(() => task());
    chain.current = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }, []);

  const patchPhase = useCallback((jobId: string, patch: Partial<LivePhase>) => {
    setPhase((prev) => (prev && prev.jobId === jobId ? { ...prev, ...patch } : prev));
  }, []);

  const beginStt = useCallback(
    (jobId: string) => {
      if (!stt.isSupported()) return;
      stt.start({
        onPartial: (text) => patchPhase(jobId, { partial: text }),
        onFinal: (text) => {
          patchPhase(jobId, { partial: "" });
          void enqueue(() => ingest(jobId, text));
        },
        onError: (message) => {
          stt.stop();
          patchPhase(jobId, { banner: message, micOn: false, mode: "mic-off", partial: "" });
        },
      });
      setPhase((prev) =>
        prev && prev.jobId === jobId
          ? { ...prev, micOn: true, mode: prev.mode === "thinking" || prev.mode === "speaking" ? prev.mode : "listening", speechSupported: true }
          : prev,
      );
    },
    [enqueue, patchPhase, stt],
  );

  async function speakAnswer(jobId: string, answer: string) {
    patchPhase(jobId, { mode: "speaking", partial: "" });
    stt.suspend();
    await tts.speak(answer);
    const live = phaseRef.current;
    const micOn = Boolean(live && live.jobId === jobId && live.micOn);
    if (micOn) stt.resume();
    const stillDemo = jobsRef.current.some((job) => job.id === jobId && job.demo && job.status === "active" && job.demoBeat < DEMO_BEATS.length);
    patchPhase(jobId, { mode: micOn || stillDemo ? "listening" : "mic-off" });
  }

  async function ingest(jobId: string, text: string) {
    const current = jobsRef.current.find((job) => job.id === jobId);
    if (!current || current.status !== "active") return;
    const at = new Date().toISOString();
    const applied = applyUtterance(current, text, at);
    let next = applied.job;
    commit(next);
    if (!applied.question) {
      patchPhase(jobId, { partial: "" });
      return;
    }
    patchPhase(jobId, { mode: "thinking", partial: "" });
    let answer = answerFromKnowledge(applied.question, contextOf(next));
    let source: AnswerSource = "field-guide";
    if (!next.demo && getApiKey()) {
      try {
        answer = await llm.answer({ question: applied.question, context: contextBlock(next) });
        source = "gemini";
      } catch (error) {
        patchPhase(jobId, { banner: geminiBanner(error) });
        answer = answerFromKnowledge(applied.question, contextOf(next));
        source = "field-guide";
      }
    }
    const latest = jobsRef.current.find((job) => job.id === jobId);
    if (!latest || latest.status !== "active") return;
    commit(appendAnswer(latest, applied.question, answer, source, new Date().toISOString()));
    await speakAnswer(jobId, answer);
  }

  const startJob = useCallback(
    (type: JobType, demo = false) => {
      const job = createJob(type, { demo });
      commit(job);
      const speechSupported = stt.isSupported();
      tts.unlock();
      if (demo) {
        setPhase({
          jobId: job.id,
          mode: "listening",
          partial: "",
          banner: null,
          micOn: false,
          speechSupported,
        });
        void tts.speak("Demo job. Playing a no-heat call.");
      } else if (speechSupported) {
        setPhase({
          jobId: job.id,
          mode: "listening",
          partial: "",
          banner: null,
          micOn: true,
          speechSupported: true,
        });
        beginStt(job.id);
      } else {
        setPhase({
          jobId: job.id,
          mode: "mic-off",
          partial: "",
          banner: "This browser can't use the mic. Type notes and questions below.",
          micOn: false,
          speechSupported: false,
        });
      }
      window.location.hash = `#/job/${job.id}`;
    },
    [beginStt, commit, stt, tts],
  );

  const focusJob = useCallback(
    (id: string) => {
      const job = jobsRef.current.find((item) => item.id === id);
      if (!job || job.status !== "active") return;
      if (phaseRef.current?.jobId === id) return;
      setPhase({
        jobId: id,
        mode: "mic-off",
        partial: "",
        banner: job.demo ? null : "Tap the mic to listen.",
        micOn: false,
        speechSupported: stt.isSupported(),
      });
    },
    [stt],
  );

  const pauseMic = useCallback(() => {
    stt.stop();
    setPhase((prev) =>
      prev
        ? {
            ...prev,
            micOn: false,
            partial: "",
            mode: prev.mode === "thinking" || prev.mode === "speaking" ? prev.mode : "mic-off",
          }
        : prev,
    );
  }, [stt]);

  const toggleMic = useCallback(() => {
    const live = phaseRef.current;
    if (!live) return;
    if (!stt.isSupported()) {
      setPhase({
        ...live,
        micOn: false,
        mode: "mic-off",
        banner: "Speech recognition isn't in this browser. Type the note instead.",
      });
      return;
    }
    if (live.micOn) {
      stt.stop();
      setPhase({
        ...live,
        micOn: false,
        partial: "",
        mode: live.mode === "thinking" || live.mode === "speaking" ? live.mode : "mic-off",
      });
      return;
    }
    tts.unlock();
    setPhase({ ...live, micOn: true, banner: null, speechSupported: true, mode: live.mode === "thinking" || live.mode === "speaking" ? live.mode : "listening" });
    beginStt(live.jobId);
  }, [beginStt, stt, tts]);

  const submitText = useCallback(
    (text: string) => {
      const id = phaseRef.current?.jobId;
      if (!id || !text.trim()) return;
      void enqueue(() => ingest(id, text));
    },
    [enqueue],
  );

  const endJob = useCallback(
    (id: string) => {
      stt.stop();
      tts.cancel();
      void enqueue(() => {
        const current = jobsRef.current.find((job) => job.id === id);
        if (!current) return;
        commit(current.status === "completed" ? current : completeJob(current, new Date().toISOString()));
      });
      setPhase((prev) => (prev?.jobId === id ? null : prev));
      window.location.hash = `#/summary/${id}`;
    },
    [commit, enqueue, stt, tts],
  );

  const deleteJob = useCallback((id: string) => {
    if (phaseRef.current?.jobId === id) {
      stt.stop();
      tts.cancel();
      setPhase(null);
    }
    const next = jobsRef.current.filter((job) => job.id !== id);
    jobsRef.current = next;
    setJobs(next);
  }, [stt, tts]);

  const useDemoPlate = useCallback(
    (id: string) => {
      const current = jobsRef.current.find((job) => job.id === id);
      if (!current) return;
      const equipment = demoEquipment();
      commit(attachEquipment(current, equipment, buildEquipmentCard(equipment, current.type), new Date().toISOString()));
    },
    [commit],
  );

  const readPlateFile = useCallback(
    (id: string, file: File) =>
      enqueue(async () => {
        const current = jobsRef.current.find((job) => job.id === id);
        if (!current) return "That job isn't on this phone.";
        if (!getApiKey()) return "Add a Gemini key in Settings to read a plate.";
        patchPhase(id, { mode: "thinking", banner: "Reading the data plate…" });
        try {
          const photo = await preparePlatePhoto(file);
          const read = await llm.readNameplate({ imageBase64: photo.base64, mimeType: "image/jpeg", jobType: current.type });
          const equipment = equipmentFromRead(read, photo.thumb);
          const latest = jobsRef.current.find((job) => job.id === id) ?? current;
          commit(attachEquipment(latest, equipment, buildEquipmentCard(equipment, latest.type), new Date().toISOString()));
          const micOn = Boolean(phaseRef.current?.jobId === id && phaseRef.current.micOn);
          patchPhase(id, { mode: micOn ? "listening" : "mic-off", banner: null });
          return null;
        } catch (error) {
          const micOn = Boolean(phaseRef.current?.jobId === id && phaseRef.current.micOn);
          const message =
            error instanceof GeminiError
              ? error.kind === "bad-key" || error.kind === "missing-key"
                ? "Gemini rejected the key. Check it in Settings."
                : error.kind === "rate-limit"
                  ? "Gemini's free tier is rate limiting. Try the plate again in a minute."
                  : error.kind === "network"
                    ? "Couldn't reach Gemini. Check the connection and try the photo again."
                    : "Couldn't read that plate. Try a closer, straight-on photo."
              : "Couldn't open that photo. Try again in better light.";
          patchPhase(id, { mode: micOn ? "listening" : "mic-off", banner: message });
          return message;
        }
      }),
    [commit, enqueue, llm, patchPhase],
  );

  const dismissBanner = useCallback(() => {
    setPhase((prev) => (prev ? { ...prev, banner: null } : prev));
  }, []);

  useEffect(() => {
    const id = phase?.jobId;
    if (!id) return;
    const job = jobsRef.current.find((item) => item.id === id);
    if (!job?.demo || job.status !== "active" || job.demoBeat >= DEMO_BEATS.length) return;
    let cancelled = false;
    const run = async () => {
      let index = job.demoBeat;
      while (index < DEMO_BEATS.length && !cancelled) {
        const beat = DEMO_BEATS[index];
        if (!beat) break;
        await sleep(beatPause(beat.pauseMs));
        if (cancelled) return;
        const beatIndex = index;
        await enqueue(async () => {
          if (cancelled) return;
          const current = jobsRef.current.find((item) => item.id === id);
          if (!current || current.status !== "active" || current.demoBeat !== beatIndex) return;
          const at = new Date().toISOString();
          const applied = applyUtterance(current, beat.text, at);
          let next = markDemoBeat(applied.job, beatIndex + 1);
          if (applied.question) {
            const answer = answerFromKnowledge(applied.question, contextOf(next));
            next = appendAnswer(next, applied.question, answer, "field-guide", at);
            commit(next);
            await speakAnswer(id, answer);
            return;
          }
          commit(next);
        });
        index += 1;
      }
      if (!cancelled) {
        const micOn = Boolean(phaseRef.current?.jobId === id && phaseRef.current.micOn);
        patchPhase(id, {
          mode: micOn ? "listening" : "mic-off",
          banner: "Script finished. Ask something, or end the job.",
        });
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
    // The script is tied to the job, not to every phase patch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase?.jobId]);

  const activeId =
    phase?.jobId && jobs.some((job) => job.id === phase.jobId && job.status === "active") ? phase.jobId : null;

  useEffect(() => {
    if (!activeId || !("wakeLock" in navigator)) return;
    let released = false;
    let sentinel: { release: () => Promise<void> } | null = null;
    const acquire = async () => {
      if (released) return;
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
        };
        sentinel = (await nav.wakeLock?.request("screen")) ?? null;
      } catch {
        // Older browsers and low-power mode. The job still runs.
      }
    };
    void acquire();
    const onVisible = () => {
      if (document.visibilityState === "visible") void acquire();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      released = true;
      document.removeEventListener("visibilitychange", onVisible);
      void sentinel?.release().catch(() => undefined);
    };
  }, [activeId]);

  const api = useMemo<SessionApi>(
    () => ({
      jobs,
      phase,
      startJob,
      focusJob,
      pauseMic,
      toggleMic,
      submitText,
      endJob,
      deleteJob,
      useDemoPlate,
      readPlateFile,
      dismissBanner,
    }),
    [jobs, phase, startJob, focusJob, pauseMic, toggleMic, submitText, endJob, deleteJob, useDemoPlate, readPlateFile, dismissBanner],
  );

  return <SessionContext.Provider value={api}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionApi {
  const value = useContext(SessionContext);
  if (!value) throw new Error("Session missing");
  return value;
}
