import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/**
 * Cohort trainings: a programme (e.g. "Psychothérapies intégratives") with
 * dated sessions, trainers and participants, attendance by rotating QR code
 * or by the trainer's hand, materials and notes. Tables and RPCs come from
 * migration 20261209160000_training_cohorts; they are not in the generated
 * types yet, hence the untyped client.
 */
export const cohortDb = supabase as unknown as SupabaseClient;

export type CohortRole = "coordinator" | "trainer" | "participant";
export type CohortMode = "presentiel" | "distanciel" | "hybride";

export interface MyProgram {
  id: string;
  title: string;
  title_ar: string | null;
  organizer: "upsy" | "lsspm";
  partner: string | null;
  /** "manager" when the viewer manages it without being a member. */
  role: CohortRole | "manager";
  starts_on: string | null;
  ends_on: string | null;
  next_session_at: string | null;
  next_session_title: string | null;
}

export interface CohortProgram {
  id: string;
  title: string;
  title_ar: string | null;
  organizer: "upsy" | "lsspm";
  partner: string | null;
  description: string | null;
  location: string | null;
  meeting_url: string | null;
  starts_on: string | null;
  ends_on: string | null;
  attestation_pct: number;
}

export interface CohortSession {
  id: string;
  program_id: string;
  module: string | null;
  title: string;
  trainer_names: string | null;
  starts_at: string;
  ends_at: string;
  mode: CohortMode;
  location: string | null;
  meeting_url: string | null;
}

export interface RosterRow {
  user_id: string | null;
  email: string;
  full_name: string | null;
  role: CohortRole;
  pending: boolean;
}

export interface AttendanceRow {
  session_id: string;
  user_id: string;
  method: "qr" | "trainer";
}

export interface SummaryRow {
  user_id: string;
  full_name: string | null;
  email: string | null;
  attended: number;
  held: number;
  pct: number;
  attestation: boolean;
}

export interface Material {
  id: string;
  session_id: string | null;
  title: string;
  file_path: string | null;
  url: string | null;
  created_at: string;
}

export interface Note {
  id: string;
  body: string;
  created_at: string;
}

/** Path of the in-app check-in page a QR code points to. */
export function checkinPath(program: string, session: string, code: string) {
  return `/learn/programmes/${program}/checkin?s=${session}&c=${code}`;
}

/** Check-in opens 30 minutes before a session and closes 30 minutes after. */
export function checkinOpen(s: CohortSession, now = Date.now()) {
  const half = 30 * 60_000;
  return (
    now >= Date.parse(s.starts_at) - half && now <= Date.parse(s.ends_at) + half
  );
}

/** The link to join a session online: its own, else the programme's. */
export function joinUrl(s: CohortSession, p: CohortProgram) {
  return s.mode === "presentiel" ? null : (s.meeting_url ?? p.meeting_url);
}

export async function rpc<T>(fn: string, args?: Record<string, unknown>) {
  const { data, error } = await cohortDb.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

/**
 * "2026-12-16" + "20:00" typed in Casablanca time → ISO instant. Morocco's
 * offset has changed several times (UTC+1, UTC+0 around Ramadan…), so it is
 * read from the browser's timezone database for that date, never hard-coded.
 */
export function casablancaToIso(day: string, hm: string) {
  const [y, mo, d] = day.split("-").map(Number);
  const [h, mi] = hm.split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Casablanca",
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(new Date(guess))
      .map((p) => [p.type, p.value]),
  );
  const local = Date.UTC(
    +parts.year,
    +parts.month - 1,
    +parts.day,
    +parts.hour,
    +parts.minute,
  );
  return new Date(guess - (local - guess)).toISOString();
}

/** One row of cohort_staff_overview(): a programme the viewer teaches or runs. */
export interface StaffOverview {
  id: string;
  title: string;
  title_ar: string | null;
  organizer: "upsy" | "lsspm";
  partner: string | null;
  role: CohortRole | "manager";
  attestation_pct: number;
  participants: number;
  pending_invites: number;
  held: number;
  upcoming: number;
  avg_pct: number | null;
  below: number;
  materials: number;
  next_session_id: string | null;
  next_session_at: string | null;
  next_session_title: string | null;
}

/**
 * Add someone to a programme and email them a one-click sign-in link
 * (edge function cohort-invite). Also resends the link to a member.
 */
export async function sendAccessLink(o: {
  programId: string;
  email: string;
  role: CohortRole;
  locale: string;
}): Promise<"added" | "invited"> {
  const { data, error } = await supabase.functions.invoke("cohort-invite", {
    body: o,
  });
  if (error) {
    // The function answers {error}; surface it rather than "non-2xx".
    const ctx = (error as { context?: Response }).context;
    const body = await ctx?.json?.().catch(() => null);
    throw new Error(body?.error ?? error.message);
  }
  return data.status;
}
