import { describe, expect, it } from "vitest";
import {
  bookable,
  canStart,
  checklist,
  countdown,
  journey,
  pick,
  windowState,
  type Eligibility,
  type Exam,
  type Registration,
} from "@/lib/exams/exams";

const NOW = Date.parse("2026-12-10T10:00:00Z");
const h = (n: number) => new Date(NOW + n * 3_600_000).toISOString();

const elig = (over: Partial<Eligibility> = {}): Eligibility => ({
  eligible: true,
  reasons: [],
  member: false,
  attempts_used: 0,
  attempts_max: 2,
  training_required: 4,
  training_done: 4,
  training_enrolled: true,
  certificate: null,
  price_mad: 500,
  ...over,
});

const reg = (over: Partial<Registration> = {}): Registration => ({
  id: "r",
  window_id: "w",
  opens_at: h(-1),
  closes_at: h(2),
  label: null,
  amount_mad: 500,
  payment_status: "verified",
  payer_reference: "VIR",
  payment_note: null,
  receipt_number: "EXM-2026-0001",
  payment_verified_at: h(-48),
  registered_at: h(-72),
  reference: "EXM-ABCD1234",
  attempt: null,
  ...over,
});

describe("journey", () => {
  it("starts at eligibility when the candidate is not eligible", () => {
    const j = journey({
      eligibility: elig({ eligible: false, reasons: ["training_completed"] }),
      registrations: [],
    });
    expect(j.eligibility).toBe("current");
    expect(j.registration).toBe("todo");
  });

  it("moves to registration, then payment, then the exam", () => {
    expect(
      journey({ eligibility: elig(), registrations: [] }).registration,
    ).toBe("current");
    expect(
      journey({
        eligibility: elig(),
        registrations: [reg({ payment_status: "submitted" })],
      }).payment,
    ).toBe("current");
    expect(journey({ eligibility: elig(), registrations: [reg()] }).exam).toBe(
      "current",
    );
  });

  it("keeps the exam current while an attempt is in progress", () => {
    const r = reg({
      attempt: {
        id: "a",
        status: "in_progress",
        score_pct: null,
        started_at: h(-1),
        submitted_at: null,
        deadline_at: h(1),
      },
    });
    expect(journey({ eligibility: elig(), registrations: [r] }).exam).toBe(
      "current",
    );
  });

  it("is complete once certified, even with no registration on file", () => {
    const j = journey({
      eligibility: elig({
        eligible: false,
        reasons: ["certified"],
        certificate: {
          id: "c",
          number: "N",
          issued_at: h(-1),
          expires_at: null,
        },
      }),
      registrations: [],
    });
    expect(Object.values(j).every((s) => s === "done")).toBe(true);
  });
});

describe("windows", () => {
  const w = {
    opens_at: h(24),
    closes_at: h(26),
    registration_closes_at: h(12),
  };
  it("tracks registration, opening and closing", () => {
    expect(windowState(w, NOW)).toBe("upcoming");
    expect(windowState(w, NOW + 13 * 3_600_000)).toBe("registration_closed");
    expect(windowState(w, NOW + 25 * 3_600_000)).toBe("open");
    expect(windowState(w, NOW + 27 * 3_600_000)).toBe("closed");
  });

  it("offers only bookable windows with seats", () => {
    const ws = [
      { id: "a", label: null, ...w, capacity: 10, seats_left: 0 },
      { id: "b", label: null, ...w, capacity: null, seats_left: null },
      {
        id: "c",
        label: null,
        opens_at: h(-1),
        closes_at: h(1),
        registration_closes_at: h(-1),
        capacity: null,
        seats_left: null,
      },
    ];
    expect(bookable(ws, NOW).map((x) => x.id)).toEqual(["b"]);
  });
});

describe("canStart", () => {
  it("needs a paid seat inside an open window", () => {
    expect(canStart(reg(), NOW)).toBe(true);
    expect(canStart(reg({ payment_status: "submitted" }), NOW)).toBe(false);
    expect(canStart(reg({ opens_at: h(1) }), NOW)).toBe(false);
  });

  it("lets an unfinished attempt resume before its deadline only", () => {
    const att = {
      id: "a",
      status: "in_progress" as const,
      score_pct: null,
      started_at: h(-1),
      submitted_at: null,
    };
    expect(canStart(reg({ attempt: { ...att, deadline_at: h(1) } }), NOW)).toBe(
      true,
    );
    expect(
      canStart(reg({ attempt: { ...att, deadline_at: h(-0.1) } }), NOW),
    ).toBe(false);
    expect(
      canStart(
        reg({ attempt: { ...att, status: "passed", deadline_at: h(1) } }),
        NOW,
      ),
    ).toBe(false);
  });
});

describe("checklist", () => {
  const base = {
    profiles_allowed: ["psychologist"],
    league_members_only: true,
    training_rule: "completed" as Exam["training_rule"],
    training: {
      id: "t",
      slug: "s",
      title: "T",
      title_fr: null,
      title_ar: null,
    },
  };
  it("lists each rule that applies, with training progress", () => {
    const c = checklist({
      ...base,
      eligibility: elig({
        eligible: false,
        reasons: ["members_only", "training_completed"],
        training_done: 1,
      }),
    });
    expect(c.map((x) => [x.key, x.ok])).toEqual([
      ["profile", true],
      ["membership", false],
      ["training", false],
      ["attempts", true],
    ]);
    expect(c.find((x) => x.key === "training")?.progress).toBe(25);
  });

  it("marks everything unmet when signed out", () => {
    const c = checklist({
      ...base,
      eligibility: elig({ eligible: false, reasons: ["sign_in"] }),
    });
    expect(c.filter((x) => x.key !== "attempts").every((x) => !x.ok)).toBe(
      true,
    );
  });
});

describe("helpers", () => {
  it("falls back to French", () => {
    expect(pick({ title: "Titre", title_en: null }, "title", "en")).toBe(
      "Titre",
    );
    expect(pick({ title: "Titre", title_ar: "عنوان" }, "title", "ar")).toBe(
      "عنوان",
    );
    expect(pick({ criteria: "  " }, "criteria", "fr")).toBeNull();
  });

  it("counts down to a date", () => {
    expect(countdown(h(26.5), NOW)).toEqual({ d: 1, h: 2, m: 30 });
    expect(countdown(h(-1), NOW)).toBeNull();
  });
});
