// Exam runner: the pure part. What exam_start / exam_submit return (see
// supabase/migrations/20261204085000_exam_runner.sql), the copy of the
// answers kept on the device, the server clock, and answering itself.

import type { AttemptStatus } from "./exams";

export type Option = { id: string; text: string };
export type Question = {
  id: string;
  kind: "single" | "multiple" | "true_false";
  section: string | null;
  points: number;
  prompt: string;
  prompt_ar: string | null;
  prompt_en: string | null;
  options: Option[];
};
export type Answers = Record<string, string[]>;

export type Payload = {
  attempt_id: string;
  registration_id: string;
  status: AttemptStatus;
  started_at: string;
  deadline_at: string;
  submitted_at: string | null;
  server_now: string;
  answers: Answers;
  answers_seq: number;
  exam: {
    id: string;
    title: string;
    title_ar: string | null;
    title_en: string | null;
    organizer: "upsy" | "lsspm";
    pass_mark_pct: number;
    duration_minutes: number;
  };
  score_pct: number | null;
  certificate: { id: string; number: string } | null;
  attempts_left: number;
  questions: Question[];
};

// Signals the page reports; the server adds its own.
export type Signal =
  | "tab_hidden"
  | "window_blur"
  | "fullscreen_exit"
  | "copy"
  | "paste"
  | "offline"
  | "online";
export type QueuedSignal = { kind: Signal; at: string };

// What stays on the device between reloads and through a lost connection.
export type Backup = {
  attempt_id: string;
  answers: Answers;
  seq: number;
  synced_seq: number;
  signals: QueuedSignal[];
  flagged: string[];
  saved_at: string;
};

export const backupKey = (registrationId: string) =>
  `upsy.exam.${registrationId}`;

export function parseBackup(raw: string | null): Backup | null {
  if (!raw) return null;
  try {
    const b = JSON.parse(raw) as Partial<Backup>;
    if (typeof b.attempt_id !== "string" || typeof b.seq !== "number")
      return null;
    return {
      attempt_id: b.attempt_id,
      answers: b.answers && typeof b.answers === "object" ? b.answers : {},
      seq: b.seq,
      synced_seq: typeof b.synced_seq === "number" ? b.synced_seq : 0,
      signals: Array.isArray(b.signals) ? b.signals.slice(-200) : [],
      flagged: Array.isArray(b.flagged) ? b.flagged : [],
      saved_at: typeof b.saved_at === "string" ? b.saved_at : "",
    };
  } catch {
    return null;
  }
}

// On load: the device's copy wins when it is newer than what the server
// holds (answers given offline); otherwise the server's.
export function reconcile(
  p: Pick<Payload, "attempt_id" | "answers" | "answers_seq">,
  local: Backup | null,
): { answers: Answers; seq: number; unsynced: boolean; local: Backup | null } {
  const mine = local && local.attempt_id === p.attempt_id ? local : null;
  if (mine && mine.seq > p.answers_seq)
    return {
      answers: mine.answers,
      seq: mine.seq,
      unsynced: true,
      local: mine,
    };
  return {
    answers: p.answers ?? {},
    seq: p.answers_seq,
    unsynced: false,
    local: mine,
  };
}

// Server time = device time + offset, measured on every response.
export const clockOffset = (serverNow: string, deviceNow = Date.now()) =>
  Date.parse(serverNow) - deviceNow;

export const msLeft = (
  deadline: string,
  offset: number,
  deviceNow = Date.now(),
) => Math.max(0, Date.parse(deadline) - (deviceNow + offset));

export function formatClock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const p = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${p(m)}:${p(s % 60)}` : `${p(m)}:${p(s % 60)}`;
}

// Choosing an option: one answer for single and true/false questions,
// toggled for multiple choice.
export function choose(
  answers: Answers,
  q: Pick<Question, "id" | "kind">,
  optionId: string,
): Answers {
  const cur = answers[q.id] ?? [];
  const next =
    q.kind === "multiple"
      ? cur.includes(optionId)
        ? cur.filter((x) => x !== optionId)
        : [...cur, optionId].sort()
      : [optionId];
  return { ...answers, [q.id]: next };
}

export const isAnswered = (answers: Answers, id: string) =>
  (answers[id]?.length ?? 0) > 0;

export const answeredCount = (answers: Answers, qs: Pick<Question, "id">[]) =>
  qs.filter((q) => isAnswered(answers, q.id)).length;

export function localPrompt(q: Question, lang: "fr" | "en" | "ar"): string {
  const v = lang === "ar" ? q.prompt_ar : lang === "en" ? q.prompt_en : null;
  return v?.trim() ? v : q.prompt;
}

// The warning colour of the clock.
export const clockLevel = (ms: number): "calm" | "soon" | "last" =>
  ms <= 60_000 ? "last" : ms <= 5 * 60_000 ? "soon" : "calm";

// Server error messages the page turns into its own words.
export type StartError =
  | "window not open"
  | "window closed"
  | "payment pending"
  | "no attempt left"
  | "question bank incomplete"
  | "not found";
export function startError(message: string | undefined): StartError | null {
  const known: StartError[] = [
    "window not open",
    "window closed",
    "payment pending",
    "no attempt left",
    "question bank incomplete",
    "not found",
  ];
  return known.find((k) => message?.includes(k)) ?? null;
}
