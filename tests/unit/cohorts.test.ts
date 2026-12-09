import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

const { casablancaToIso, checkinOpen, checkinPath, joinUrl } =
  await import("@/lib/cohorts");

const session = {
  id: "s1",
  program_id: "p1",
  module: null,
  title: "Synthèse M02",
  trainer_names: null,
  starts_at: "2026-12-16T19:00:00.000Z",
  ends_at: "2026-12-16T21:00:00.000Z",
  mode: "distanciel" as const,
  location: null,
  meeting_url: null,
};
const program = {
  id: "p1",
  title: "Cycle initial",
  title_ar: null,
  organizer: "lsspm" as const,
  partner: null,
  description: null,
  location: null,
  meeting_url: "https://meet.google.com/abc-defg-hij",
  starts_on: null,
  ends_on: null,
  attestation_pct: 75,
};

describe("casablancaToIso", () => {
  const casablanca = (iso: string) =>
    new Date(iso).toLocaleString("en-GB", {
      timeZone: "Africa/Casablanca",
      hourCycle: "h23",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  // Whatever Morocco's offset is on a date, 20:00 typed must read 20:00 back.
  it.each(["2026-07-01", "2026-12-16", "2027-02-24", "2027-07-14"])(
    "round-trips 20:00 on %s",
    (day) => {
      const [, m, d] = day.split("-");
      expect(casablanca(casablancaToIso(day, "20:00"))).toBe(
        `${d}/${m}, 20:00`,
      );
    },
  );
});

describe("checkinOpen", () => {
  const at = (iso: string) => Date.parse(iso);
  it("opens 30 minutes before and closes 30 minutes after", () => {
    expect(checkinOpen(session, at("2026-12-16T18:29:00Z"))).toBe(false);
    expect(checkinOpen(session, at("2026-12-16T18:31:00Z"))).toBe(true);
    expect(checkinOpen(session, at("2026-12-16T21:29:00Z"))).toBe(true);
    expect(checkinOpen(session, at("2026-12-16T21:31:00Z"))).toBe(false);
  });
});

describe("joinUrl", () => {
  it("falls back to the programme link and hides it in person", () => {
    expect(joinUrl(session, program)).toBe(program.meeting_url);
    expect(
      joinUrl({ ...session, meeting_url: "https://x.test/s" }, program),
    ).toBe("https://x.test/s");
    expect(joinUrl({ ...session, mode: "presentiel" }, program)).toBeNull();
  });
});

it("builds the QR check-in path", () => {
  expect(checkinPath("p1", "s1", "AB12CD")).toBe(
    "/learn/programmes/p1/checkin?s=s1&c=AB12CD",
  );
});

it("translates every check-in error the database raises", async () => {
  const { readFileSync } = await import("node:fs");
  const sql = readFileSync(
    "supabase/migrations/20261209160000_training_cohorts.sql",
    "utf8",
  );
  const body = sql.slice(sql.indexOf("FUNCTION public.cohort_check_in"));
  const raised = [
    ...body
      .slice(0, body.indexOf("END $$"))
      .matchAll(/RAISE EXCEPTION '([^']+)'/g),
  ].map((m) => m[1]);
  const copy = readFileSync("src/lib/cohortsCopy.ts", "utf8");
  expect(raised.length).toBeGreaterThan(0);
  for (const msg of raised) expect(copy).toContain(`"${msg}":`);
});
