// Exam centre: the pure part. Shapes returned by exam_catalog() (see
// supabase/migrations/20261204080000_exam_centre.sql), the candidate's
// journey (eligibility → registration → payment → exam → certificate),
// window states and the eligibility checklist. The page only renders.

export type Reason =
  | "sign_in"
  | "profile"
  | "members_only"
  | "training_enrolled"
  | "training_completed"
  | "attempts_used"
  | "certified";

export type Eligibility = {
  eligible: boolean;
  reasons: Reason[];
  member: boolean;
  attempts_used: number;
  attempts_max: number;
  training_required: number;
  training_done: number;
  training_enrolled: boolean;
  certificate: {
    id: string;
    number: string;
    issued_at: string;
    expires_at: string | null;
  } | null;
  price_mad: number;
};

export type ExamWindow = {
  id: string;
  label: string | null;
  opens_at: string;
  closes_at: string;
  registration_closes_at: string;
  capacity: number | null;
  seats_left: number | null;
};

export type AttemptStatus =
  "in_progress" | "under_review" | "passed" | "failed" | "voided";

export type Registration = {
  id: string;
  window_id: string;
  opens_at: string;
  closes_at: string;
  label: string | null;
  amount_mad: number;
  payment_status: "none" | "pending" | "submitted" | "verified" | "rejected";
  payer_reference: string | null;
  payment_note: string | null;
  receipt_number: string | null;
  payment_verified_at: string | null;
  registered_at: string;
  reference: string;
  attempt: {
    id: string;
    status: AttemptStatus;
    score_pct: number | null;
    started_at: string;
    submitted_at: string | null;
    deadline_at: string;
  } | null;
};

export type Exam = {
  id: string;
  slug: string;
  organizer: "upsy" | "lsspm";
  level: "foundation" | "professional" | "expert";
  title: string;
  title_ar: string | null;
  title_en: string | null;
  description: string | null;
  description_ar: string | null;
  description_en: string | null;
  criteria: string | null;
  criteria_ar: string | null;
  criteria_en: string | null;
  profiles_allowed: string[];
  league_members_only: boolean;
  training: {
    id: string;
    slug: string;
    title: string;
    title_fr: string | null;
    title_ar: string | null;
  } | null;
  training_rule: "none" | "enrolled" | "completed";
  duration_minutes: number;
  question_count: number;
  pass_mark_pct: number;
  max_attempts: number;
  price_mad: number;
  member_price_mad: number | null;
  validity_months: number | null;
  cpd_hours: number | null;
  eligibility: Eligibility;
  windows: ExamWindow[];
  registrations: Registration[];
};

export type Lang = "fr" | "en" | "ar";

// Localised field with French as the fallback.
export function pick(
  e: Record<string, unknown>,
  field: "title" | "description" | "criteria",
  lang: Lang,
): string | null {
  const v = lang === "fr" ? e[field] : (e[`${field}_${lang}`] ?? e[field]);
  return typeof v === "string" && v.trim() ? v : null;
}

// The registration that matters now: the latest one (the catalogue sorts
// newest window first).
export const currentRegistration = (e: Pick<Exam, "registrations">) =>
  e.registrations[0] ?? null;

export const isPaid = (r: Pick<Registration, "payment_status">) =>
  r.payment_status === "none" || r.payment_status === "verified";

export type Step =
  "eligibility" | "registration" | "payment" | "exam" | "certificate";
export type StepState = "done" | "current" | "todo";
export const STEPS: Step[] = [
  "eligibility",
  "registration",
  "payment",
  "exam",
  "certificate",
];

// The candidate's journey: each step done or not; the first open step is
// the current one.
export function journey(
  e: Pick<Exam, "eligibility" | "registrations">,
): Record<Step, StepState> {
  const reg = currentRegistration(e);
  const certified = !!e.eligibility.certificate;
  const sat = !!reg?.attempt && reg.attempt.status !== "in_progress";
  const done: Record<Step, boolean> = {
    certificate: certified,
    exam: certified || sat,
    payment: certified || (!!reg && isPaid(reg)),
    registration: certified || !!reg,
    eligibility: certified || !!reg || e.eligibility.eligible,
  };
  const out = {} as Record<Step, StepState>;
  let current = false;
  for (const s of STEPS) {
    if (done[s]) out[s] = "done";
    else if (!current) {
      out[s] = "current";
      current = true;
    } else out[s] = "todo";
  }
  return out;
}

export type WindowState =
  "upcoming" | "registration_closed" | "open" | "closed";

export function windowState(
  w: Pick<ExamWindow, "opens_at" | "closes_at"> & {
    registration_closes_at?: string | null;
  },
  now = Date.now(),
): WindowState {
  const opens = Date.parse(w.opens_at);
  const closes = Date.parse(w.closes_at);
  const regCloses = Date.parse(w.registration_closes_at ?? w.opens_at);
  if (now >= closes) return "closed";
  if (now >= opens) return "open";
  if (now >= regCloses) return "registration_closed";
  return "upcoming";
}

// The candidate may start (or resume) once paid, inside the window, with no
// finished attempt and time left before the window closes.
export function canStart(r: Registration, now = Date.now()): boolean {
  if (!isPaid(r)) return false;
  if (windowState(r, now) !== "open") return false;
  if (!r.attempt) return true;
  return (
    r.attempt.status === "in_progress" &&
    Date.parse(r.attempt.deadline_at) > now
  );
}

export type Check = {
  key: "profile" | "membership" | "training" | "attempts";
  ok: boolean;
  progress?: number;
};

// The checklist shown on each exam: one line per rule that applies.
export function checklist(
  e: Pick<
    Exam,
    | "eligibility"
    | "profiles_allowed"
    | "league_members_only"
    | "training_rule"
    | "training"
  >,
): Check[] {
  const r = new Set(e.eligibility.reasons);
  const out: Check[] = [];
  if (e.profiles_allowed.length > 0)
    out.push({ key: "profile", ok: !r.has("profile") && !r.has("sign_in") });
  if (e.league_members_only)
    out.push({
      key: "membership",
      ok: !r.has("members_only") && !r.has("sign_in"),
    });
  if (e.training_rule !== "none" && e.training) {
    const { training_required: req, training_done: done } = e.eligibility;
    out.push({
      key: "training",
      ok:
        !r.has("training_enrolled") &&
        !r.has("training_completed") &&
        !r.has("sign_in"),
      progress: req > 0 ? Math.round((done / req) * 100) : 0,
    });
  }
  out.push({ key: "attempts", ok: !r.has("attempts_used") });
  return out;
}

// Upcoming windows the candidate can still book.
export const bookable = (ws: ExamWindow[], now = Date.now()) =>
  ws.filter(
    (w) =>
      windowState(w, now) === "upcoming" &&
      (w.seats_left === null || w.seats_left > 0),
  );

export function countdown(
  iso: string,
  now = Date.now(),
): { d: number; h: number; m: number } | null {
  const ms = Date.parse(iso) - now;
  if (ms <= 0) return null;
  const m = Math.floor(ms / 60_000);
  return { d: Math.floor(m / 1440), h: Math.floor((m % 1440) / 60), m: m % 60 };
}
