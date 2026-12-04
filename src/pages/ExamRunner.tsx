// Sitting an exam. The server keeps the time and the answer key; this page
// keeps a copy of every answer on the device, sends it when it can, reports
// integrity signals (never penalised automatically) and shows the result.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Clock,
  CloudOff,
  Flag,
  Loader2,
  Maximize,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { Link, useParams } from "@/lib/router-compat";
import { cn } from "@/lib/utils";
import { pick } from "@/lib/exams/exams";
import {
  answeredCount,
  backupKey,
  choose,
  clockLevel,
  clockOffset,
  formatClock,
  isAnswered,
  localPrompt,
  msLeft,
  parseBackup,
  reconcile,
  startError,
  type Answers,
  type Backup,
  type Payload,
  type QueuedSignal,
  type Signal,
} from "@/lib/exams/runner";
import { useRunnerCopy, type RunnerCopy } from "@/lib/exams/runner-copy";

const ACCENT = { upsy: "#7a1f2b", lsspm: "#5b3a8c" } as const;
const GREEN = "#0f6b4f";
const LETTERS = "ABCDEFGH";

const store = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* private mode or full: the server copy still holds */
    }
  },
  del: (k: string) => {
    try {
      localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  },
};

// One id per browser tab: a second tab or device on the same attempt shows
// up in the monitoring room.
function tabSession(): string {
  const make = () =>
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : "00000000-0000-4000-8000-" +
        Math.random().toString(16).slice(2, 14).padEnd(12, "0");
  try {
    let s = sessionStorage.getItem("upsy.exam.session");
    if (!s) {
      s = make();
      sessionStorage.setItem("upsy.exam.session", s);
    }
    return s;
  } catch {
    return make();
  }
}

type Phase =
  | { k: "boot" }
  | { k: "intro" }
  | { k: "error"; msg: string }
  | { k: "running" }
  | { k: "finishing"; auto: boolean }
  | { k: "result"; p: Payload };
type Sync = "saved" | "saving" | "pending" | "offline";

export default function ExamRunner() {
  const c = useRunnerCopy();
  const { registrationId = "" } = useParams<{ registrationId: string }>();
  const key = backupKey(registrationId);
  const session = useMemo(tabSession, []);

  const [phase, setPhase] = useState<Phase>({ k: "boot" });
  const [payload, setPayload] = useState<Payload | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [flagged, setFlagged] = useState<string[]>([]);
  const [idx, setIdx] = useState(0);
  const [sync, setSync] = useState<Sync>("saved");
  const [left, setLeft] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [hasBackup] = useState(() => !!parseBackup(store.get(key)));

  const offset = useRef(0);
  const seq = useRef(0);
  const synced = useRef(0);
  const signals = useRef<QueuedSignal[]>([]);
  const busy = useRef(false);
  const answersRef = useRef<Answers>({});
  const flaggedRef = useRef<string[]>([]);
  const attemptRef = useRef<string | null>(null);
  const finishing = useRef(false);
  const lastSignal = useRef<Record<string, number>>({});

  const persist = useCallback(() => {
    if (!attemptRef.current) return;
    const b: Backup = {
      attempt_id: attemptRef.current,
      answers: answersRef.current,
      seq: seq.current,
      synced_seq: synced.current,
      signals: signals.current,
      flagged: flaggedRef.current,
      saved_at: new Date().toISOString(),
    };
    store.set(key, JSON.stringify(b));
  }, [key]);

  const showResult = useCallback(
    (p: Payload) => {
      store.del(key);
      attemptRef.current = null;
      setPayload(p);
      setPhase({ k: "result", p });
    },
    [key],
  );

  // Start or resume ------------------------------------------------------------
  const start = useCallback(async () => {
    setPhase({ k: "boot" });
    const { data, error } = await supabase.rpc("exam_start", {
      _registration: registrationId,
      _session: session,
    });
    if (error || !data) {
      const e = startError(error?.message);
      setPhase({ k: "error", msg: e ? c.errors[e] : c.genericError });
      return;
    }
    const p = data as unknown as Payload;
    offset.current = clockOffset(p.server_now);
    if (p.status !== "in_progress") return showResult(p);
    const local = parseBackup(store.get(key));
    const r = reconcile(p, local);
    attemptRef.current = p.attempt_id;
    answersRef.current = r.answers;
    seq.current = r.seq;
    synced.current = r.unsynced ? p.answers_seq : r.seq;
    signals.current = r.local?.signals ?? [];
    flaggedRef.current = r.local?.flagged ?? [];
    setAnswers(r.answers);
    setFlagged(flaggedRef.current);
    setPayload(p);
    setLeft(msLeft(p.deadline_at, offset.current));
    setSync(r.unsynced ? "pending" : "saved");
    persist();
    setPhase({ k: "running" });
  }, [registrationId, session, key, c, persist, showResult]);

  useEffect(() => {
    if (hasBackup) void start();
    else setPhase({ k: "intro" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Saving -----------------------------------------------------------------------
  const save = useCallback(async () => {
    const id = attemptRef.current;
    if (!id || busy.current || finishing.current) return;
    busy.current = true;
    const sent = seq.current;
    if (sent > synced.current) setSync("saving");
    const { data, error } = await supabase.rpc("exam_save", {
      _attempt: id,
      _answers: answersRef.current,
      _seq: sent,
      _session: session,
    });
    busy.current = false;
    if (error || !data) {
      setSync(navigator.onLine ? "pending" : "offline");
      return;
    }
    const r = data as {
      status: string;
      server_now: string;
      answers_seq: number;
    };
    offset.current = clockOffset(r.server_now);
    synced.current = Math.max(synced.current, Math.min(sent, r.answers_seq));
    persist();
    setSync(seq.current > synced.current ? "pending" : "saved");
    // Closed elsewhere (another device handed in, or the session ended).
    if (r.status !== "in_progress") void start();
  }, [session, persist, start]);

  const flushSignals = useCallback(async () => {
    const id = attemptRef.current;
    if (!id || signals.current.length === 0) return;
    const batch = signals.current.slice(0, 50);
    const { error } = await supabase.rpc("exam_events", {
      _attempt: id,
      _events: batch,
      _session: session,
    });
    if (!error) {
      signals.current = signals.current.slice(batch.length);
      persist();
    }
  }, [session, persist]);

  const signal = useCallback(
    (kind: Signal) => {
      const now = Date.now();
      if (now - (lastSignal.current[kind] ?? 0) < 3000) return;
      lastSignal.current[kind] = now;
      signals.current = [
        ...signals.current,
        { kind, at: new Date().toISOString() },
      ].slice(-200);
      persist();
    },
    [persist],
  );

  // Hand in ------------------------------------------------------------------------
  const finish = useCallback(
    async (auto: boolean) => {
      const id = attemptRef.current;
      if (!id) return;
      finishing.current = true;
      setPhase({ k: "finishing", auto });
      persist();
      await flushSignals();
      const { data, error } = await supabase.rpc("exam_submit", {
        _attempt: id,
        _answers: answersRef.current,
        _seq: seq.current,
        _session: session,
      });
      if (error || !data) {
        // Kept on the device; the retry loop below sends it.
        setSync(navigator.onLine ? "pending" : "offline");
        return;
      }
      showResult(data as unknown as Payload);
    },
    [persist, flushSignals, session, showResult],
  );

  const running = phase.k === "running";
  const finishingPhase = phase.k === "finishing";

  // Debounced save after each answer.
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const onChoose = (
    qid: string,
    kind: Payload["questions"][number]["kind"],
    opt: string,
  ) => {
    const next = choose(answersRef.current, { id: qid, kind }, opt);
    answersRef.current = next;
    seq.current += 1;
    setAnswers(next);
    setSync("pending");
    persist();
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void save(), 1200);
  };

  const toggleFlag = (qid: string) => {
    const next = flaggedRef.current.includes(qid)
      ? flaggedRef.current.filter((x) => x !== qid)
      : [...flaggedRef.current, qid];
    flaggedRef.current = next;
    setFlagged(next);
    persist();
  };

  // Answers given offline before a reload go out as soon as the page is back.
  useEffect(() => {
    if (running && seq.current > synced.current) void save();
  }, [running, save]);

  // Clock, heartbeat, retries.
  useEffect(() => {
    if (!running || !payload) return;
    const tick = setInterval(() => {
      const ms = msLeft(payload.deadline_at, offset.current);
      setLeft(ms);
      if (ms <= 0 && !finishing.current) void finish(true);
    }, 500);
    const beat = setInterval(() => void save(), 30_000);
    const retry = setInterval(() => {
      if (seq.current > synced.current) void save();
      void flushSignals();
    }, 10_000);
    return () => {
      clearInterval(tick);
      clearInterval(beat);
      clearInterval(retry);
    };
  }, [running, payload, save, flushSignals, finish]);

  // A paper waiting to go out after the end keeps trying.
  useEffect(() => {
    if (!finishingPhase) return;
    const auto = phase.k === "finishing" && phase.auto;
    const t = setInterval(() => {
      finishing.current = false;
      void finish(auto);
    }, 10_000);
    return () => clearInterval(t);
  }, [finishingPhase, finish, phase]);

  // Integrity signals and connection.
  useEffect(() => {
    if (!running && !finishingPhase) return;
    let wasFull = !!document.fullscreenElement;
    const onVis = () => document.hidden && signal("tab_hidden");
    const onBlur = () =>
      setTimeout(
        () => !document.hidden && !document.hasFocus() && signal("window_blur"),
        300,
      );
    const onFull = () => {
      if (wasFull && !document.fullscreenElement) signal("fullscreen_exit");
      wasFull = !!document.fullscreenElement;
    };
    const onCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      signal("copy");
    };
    const onPaste = () => signal("paste");
    const onOffline = () => {
      signal("offline");
      setSync("offline");
    };
    const onOnline = () => {
      signal("online");
      if (finishing.current && phase.k === "finishing") {
        finishing.current = false;
        void finish(phase.auto);
      } else {
        void save();
        void flushSignals();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (seq.current > synced.current) {
        persist();
        e.preventDefault();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    document.addEventListener("fullscreenchange", onFull);
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCopy);
    document.addEventListener("paste", onPaste);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("fullscreenchange", onFull);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCopy);
      document.removeEventListener("paste", onPaste);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [
    running,
    finishingPhase,
    phase,
    signal,
    save,
    flushSignals,
    persist,
    finish,
  ]);

  const goFull = () => {
    void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };

  // Render ----------------------------------------------------------------------------
  const accent = payload ? ACCENT[payload.exam.organizer] : ACCENT.upsy;
  const title = payload
    ? (pick(
        payload.exam as unknown as Record<string, unknown>,
        "title",
        c.lang,
      ) ?? payload.exam.title)
    : "";

  return (
    <div
      className="min-h-screen bg-[#f7f5f2]"
      dir={c.lang === "ar" ? "rtl" : "ltr"}
    >
      <SEOHead
        title={`${title || c.back} | U.Psy`}
        description={c.introLead}
        path={`/exams/${registrationId}`}
      />
      {phase.k === "boot" && (
        <Centered>
          <Loader2 className="h-6 w-6 animate-spin" /> {c.loading}
        </Centered>
      )}
      {phase.k === "error" && (
        <Centered>
          <div className="max-w-md rounded-2xl border bg-white p-6 text-center shadow-sm">
            <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-amber-600" />
            <p className="mb-5 text-[15px] leading-relaxed">{phase.msg}</p>
            <div className="flex justify-center gap-2">
              <Button variant="outline" asChild>
                <Link to="/exams">{c.back}</Link>
              </Button>
              <Button onClick={() => void start()}>
                <RefreshCw className="me-2 h-4 w-4" />
                {c.retry}
              </Button>
            </div>
          </div>
        </Centered>
      )}
      {phase.k === "intro" && (
        <Intro
          c={c}
          agreed={agreed}
          setAgreed={setAgreed}
          onStart={() => void start()}
        />
      )}
      {(running || finishingPhase) && payload && (
        <Runner
          c={c}
          p={payload}
          title={title}
          accent={accent}
          answers={answers}
          flagged={flagged}
          idx={idx}
          setIdx={setIdx}
          left={left}
          sync={sync}
          onChoose={onChoose}
          onFlag={toggleFlag}
          onSubmit={() => setConfirm(true)}
          onFull={goFull}
        />
      )}
      {finishingPhase && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <div className="max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl">
            {phase.auto ? (
              <Clock
                className="mx-auto mb-3 h-8 w-8"
                style={{ color: accent }}
              />
            ) : (
              <Loader2
                className="mx-auto mb-3 h-8 w-8 animate-spin"
                style={{ color: accent }}
              />
            )}
            <p className="mb-2 font-semibold">
              {phase.auto ? c.timeUp : c.sending}
            </p>
            {(phase.auto || sync === "offline" || sync === "pending") && (
              <p className="text-sm text-muted-foreground">{c.timeUpBody}</p>
            )}
            {sync === "offline" && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-amber-700">
                <CloudOff className="h-3.5 w-3.5" /> {c.sync.offline}
              </p>
            )}
          </div>
        </div>
      )}
      {phase.k === "result" && <Result c={c} p={phase.p} title={title} />}

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{c.submitTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {c.submitBody(
                (payload?.questions.length ?? 0) -
                  answeredCount(answers, payload?.questions ?? []),
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{c.keepWorking}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void finish(false)}>
              {c.submitConfirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center gap-2 p-4 text-muted-foreground">
      {children}
    </div>
  );
}

function Intro({
  c,
  agreed,
  setAgreed,
  onStart,
}: {
  c: RunnerCopy;
  agreed: boolean;
  setAgreed: (v: boolean) => void;
  onStart: () => void;
}) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:py-16">
      <Link
        to="/exams"
        className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> {c.back}
      </Link>
      <div className="rounded-3xl border bg-white p-6 shadow-sm sm:p-10">
        <div
          className="mb-6 grid h-12 w-12 place-items-center rounded-2xl"
          style={{ background: "rgba(122,31,43,0.08)" }}
        >
          <ShieldCheck className="h-6 w-6" style={{ color: ACCENT.upsy }} />
        </div>
        <h1 className="mb-2 font-serif text-2xl font-semibold sm:text-3xl">
          {c.introTitle}
        </h1>
        <p className="mb-6 text-muted-foreground">{c.introLead}</p>
        <ol className="mb-8 space-y-3">
          {c.rules.map((r, i) => (
            <li key={i} className="flex gap-3 text-[15px] leading-relaxed">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#f1ece6] text-xs font-semibold">
                {i + 1}
              </span>
              <span>{r}</span>
            </li>
          ))}
        </ol>
        <label className="mb-6 flex cursor-pointer items-start gap-3 rounded-xl border bg-[#faf8f5] p-4 text-sm">
          <Checkbox
            checked={agreed}
            onCheckedChange={(v) => setAgreed(v === true)}
            className="mt-0.5"
          />
          <span>{c.consent}</span>
        </label>
        <Button
          size="lg"
          className="w-full"
          disabled={!agreed}
          onClick={onStart}
          style={{ color: "#fff", background: ACCENT.upsy }}
        >
          {c.start}
        </Button>
      </div>
    </main>
  );
}

function Runner({
  c,
  p,
  title,
  accent,
  answers,
  flagged,
  idx,
  setIdx,
  left,
  sync,
  onChoose,
  onFlag,
  onSubmit,
  onFull,
}: {
  c: RunnerCopy;
  p: Payload;
  title: string;
  accent: string;
  answers: Answers;
  flagged: string[];
  idx: number;
  setIdx: (n: number) => void;
  left: number;
  sync: Sync;
  onChoose: (
    qid: string,
    kind: Payload["questions"][number]["kind"],
    opt: string,
  ) => void;
  onFlag: (qid: string) => void;
  onSubmit: () => void;
  onFull: () => void;
}) {
  const qs = p.questions;
  const q = qs[Math.min(idx, qs.length - 1)];
  const done = answeredCount(answers, qs);
  const level = clockLevel(left);
  const last = idx >= qs.length - 1;
  if (!q) return null;
  const chosen = answers[q.id] ?? [];
  const isFlagged = flagged.includes(q.id);

  return (
    <div className="select-none">
      <header className="sticky top-0 z-30 border-b bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{title}</p>
            <p className="text-xs text-muted-foreground">
              {c.answered(done, qs.length)}
            </p>
          </div>
          <SyncPill c={c} sync={sync} />
          <div
            className={cn(
              "flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-sm font-semibold tabular-nums",
              level === "last" && "animate-pulse",
            )}
            style={{
              background:
                level === "calm"
                  ? "#f1ece6"
                  : level === "soon"
                    ? "#fff1d6"
                    : "#fde2e2",
              color:
                level === "calm"
                  ? "#2b2b2b"
                  : level === "soon"
                    ? "#8a5a00"
                    : "#a11a1a",
            }}
            aria-label={c.timeLeft}
            role="timer"
          >
            <Clock className="h-4 w-4" />
            {formatClock(left)}
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onFull}
            aria-label={c.fullscreen}
            className="hidden sm:inline-flex"
          >
            <Maximize className="h-4 w-4" />
          </Button>
        </div>
        <div className="h-1 w-full bg-[#eee8e1]">
          <div
            className="h-1 transition-all duration-500"
            style={{
              width: `${(done / qs.length) * 100}%`,
              background: accent,
            }}
          />
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1fr_280px]">
        <main>
          <article className="rounded-3xl border bg-white p-5 shadow-sm sm:p-8">
            <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
              <span
                className="font-semibold uppercase tracking-wide"
                style={{ color: accent }}
              >
                {c.question(idx + 1, qs.length)}
              </span>
              {q.section && (
                <span className="rounded-full bg-[#f1ece6] px-2 py-0.5">
                  {q.section}
                </span>
              )}
              <span className="text-muted-foreground">
                · {c.points(q.points)}
              </span>
              <span className="text-muted-foreground">
                · {q.kind === "multiple" ? c.multiple : c.single}
              </span>
            </div>
            <h2 className="mb-6 font-sans text-lg font-medium leading-relaxed sm:text-xl">
              {localPrompt(q, c.lang)}
            </h2>
            <div
              className="space-y-3"
              role={q.kind === "multiple" ? "group" : "radiogroup"}
            >
              {q.options.map((o, i) => {
                const on = chosen.includes(o.id);
                return (
                  <button
                    key={o.id}
                    type="button"
                    role={q.kind === "multiple" ? "checkbox" : "radio"}
                    aria-checked={on}
                    onClick={() => onChoose(q.id, q.kind, o.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-2xl border-2 p-4 text-start text-[15px] transition-all active:scale-[0.99]",
                      on
                        ? "shadow-sm"
                        : "border-[#e8e2da] hover:border-[#cfc6bb] hover:bg-[#faf8f5]",
                    )}
                    style={
                      on
                        ? { borderColor: accent, background: `${accent}0d` }
                        : undefined
                    }
                  >
                    <span
                      className={cn(
                        "grid h-8 w-8 shrink-0 place-items-center text-sm font-semibold transition-colors",
                        q.kind === "multiple" ? "rounded-lg" : "rounded-full",
                      )}
                      style={
                        on
                          ? { background: accent, color: "#fff" }
                          : { background: "#f1ece6" }
                      }
                    >
                      {on ? <Check className="h-4 w-4" /> : LETTERS[i]}
                    </span>
                    <span>{o.text}</span>
                  </button>
                );
              })}
            </div>
          </article>

          <nav className="mt-4 flex items-center gap-2">
            <Button
              variant="outline"
              disabled={idx === 0}
              onClick={() => setIdx(idx - 1)}
            >
              <ArrowLeft className="me-1.5 h-4 w-4 rtl:rotate-180" />
              <span className="hidden sm:inline">{c.prev}</span>
            </Button>
            <Button
              variant="ghost"
              onClick={() => onFlag(q.id)}
              className={cn(isFlagged && "text-amber-700")}
              aria-pressed={isFlagged}
            >
              <Flag
                className={cn("me-1.5 h-4 w-4", isFlagged && "fill-current")}
              />
              {isFlagged ? c.flagged : c.flag}
            </Button>
            <div className="flex-1" />
            {last ? (
              <Button
                onClick={onSubmit}
                style={{ color: "#fff", background: accent }}
              >
                {c.submit}
              </Button>
            ) : (
              <Button
                onClick={() => setIdx(idx + 1)}
                style={{ color: "#fff", background: accent }}
              >
                <span className="hidden sm:inline">{c.next}</span>
                <ArrowRight className="ms-1.5 h-4 w-4 rtl:rotate-180" />
              </Button>
            )}
          </nav>
          <p className="mt-6 text-center text-xs text-muted-foreground">
            {c.stayOnPage}
          </p>
        </main>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-3xl border bg-white p-5 shadow-sm">
            <p className="mb-3 text-sm font-semibold">{c.overview}</p>
            <div className="grid grid-cols-8 gap-1.5 lg:grid-cols-5">
              {qs.map((x, i) => {
                const a = isAnswered(answers, x.id);
                const f = flagged.includes(x.id);
                return (
                  <button
                    key={x.id}
                    type="button"
                    onClick={() => setIdx(i)}
                    aria-label={c.question(i + 1, qs.length)}
                    aria-current={i === idx}
                    className={cn(
                      "relative grid aspect-square place-items-center rounded-lg text-xs font-semibold transition-all",
                      i === idx && "ring-2 ring-offset-1",
                    )}
                    style={{
                      background: a ? accent : "#f1ece6",
                      color: a ? "#fff" : "#4b4540",
                      ["--tw-ring-color" as string]: accent,
                    }}
                  >
                    {i + 1}
                    {f && (
                      <span className="absolute -end-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-amber-500" />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
              <Legend color={accent} label={c.legendAnswered} />
              <Legend color="#f1ece6" label={c.legendOpen} />
              <Legend color="#f59e0b" label={c.legendFlagged} dot />
            </div>
            <Button
              variant="outline"
              className="mt-5 w-full"
              onClick={onSubmit}
            >
              {c.submit}
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Legend({
  color,
  label,
  dot,
}: {
  color: string;
  label: string;
  dot?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={cn(dot ? "h-2.5 w-2.5 rounded-full" : "h-3 w-3 rounded")}
        style={{ background: color }}
      />
      {label}
    </span>
  );
}

function SyncPill({ c, sync }: { c: RunnerCopy; sync: Sync }) {
  const icon =
    sync === "saved" ? (
      <Check className="h-3.5 w-3.5" />
    ) : sync === "saving" ? (
      <Loader2 className="h-3.5 w-3.5 animate-spin" />
    ) : sync === "offline" ? (
      <CloudOff className="h-3.5 w-3.5" />
    ) : (
      <RefreshCw className="h-3.5 w-3.5" />
    );
  return (
    <span
      className={cn(
        "hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs sm:inline-flex",
        sync === "offline"
          ? "bg-amber-50 text-amber-800"
          : "text-muted-foreground",
      )}
      aria-live="polite"
    >
      {icon}
      {c.sync[sync]}
    </span>
  );
}

function Result({ c, p, title }: { c: RunnerCopy; p: Payload; title: string }) {
  const s = p.status;
  const tone =
    s === "passed"
      ? { fg: GREEN, bg: "rgba(15,107,79,0.08)", Icon: Award }
      : s === "under_review"
        ? { fg: "#8a5a00", bg: "#fff6e0", Icon: ShieldCheck }
        : { fg: "#7a1f2b", bg: "rgba(122,31,43,0.08)", Icon: XCircle };
  const body =
    s === "passed"
      ? c.result.passedBody
      : s === "failed"
        ? c.result.failedBody(p.attempts_left)
        : s === "under_review"
          ? c.result.reviewBody
          : c.result.voidedBody;
  return (
    <main className="mx-auto max-w-xl px-4 py-12 sm:py-20">
      <div className="rounded-3xl border bg-white p-8 text-center shadow-sm">
        <div
          className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-full"
          style={{ background: tone.bg }}
        >
          <tone.Icon className="h-8 w-8" style={{ color: tone.fg }} />
        </div>
        <p className="mb-1 text-sm text-muted-foreground">{title}</p>
        <h1 className="mb-3 font-serif text-2xl font-semibold">
          {c.result[s]}
        </h1>
        {p.score_pct !== null && (
          <p
            className="mb-3 text-lg font-semibold tabular-nums"
            style={{ color: tone.fg }}
          >
            {c.result.score(Number(p.score_pct), Number(p.exam.pass_mark_pct))}
          </p>
        )}
        <p className="mb-6 text-[15px] leading-relaxed text-muted-foreground">
          {body}
        </p>
        {p.certificate && (
          <p className="mb-6 inline-block rounded-full border px-3 py-1 font-mono text-xs">
            {c.result.certificate(p.certificate.number)}
          </p>
        )}
        <div className="flex flex-col justify-center gap-2 sm:flex-row">
          <Button variant="outline" asChild>
            <Link to="/exams">{c.back}</Link>
          </Button>
          {p.certificate && (
            <Button asChild style={{ color: "#fff", background: GREEN }}>
              <Link to="/my-space">{c.result.viewCerts}</Link>
            </Button>
          )}
        </div>
      </div>
    </main>
  );
}
