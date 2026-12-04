import { describe, expect, it } from "vitest";
import {
  ageDays,
  canReview,
  countByGroup,
  dueState,
  filterItems,
  GROUP_OF,
  groupOf,
  reviewCall,
  type InboxItem,
} from "@/lib/inbox/inbox";

const item = (over: Partial<InboxItem>): InboxItem => ({
  kind: "contact_message",
  item_id: "id",
  section: "upsy",
  title: "t",
  detail: null,
  contact: null,
  amount_mad: null,
  created_at: "2026-12-01T10:00:00Z",
  due_at: null,
  link: null,
  assignee: null,
  assignee_name: null,
  note: null,
  ...over,
});

// Every kind the database returns (inbox_section in the migration).
const KINDS = [
  "psy_application",
  "org_application",
  "proposal_request",
  "contact_message",
  "support_ticket",
  "data_request",
  "payment_proof",
  "webinar_payment",
  "exam_payment",
  "exam_review",
  "publication_order",
  "recruitment_file",
  "league_membership",
  "league_payment",
  "league_commitment",
  "league_contribution",
  "passport_entry",
  "league_exam_review",
  "league_contact",
];

describe("inbox kinds", () => {
  it("maps every database kind to a group", () => {
    for (const k of KINDS) expect(GROUP_OF[k], k).toBeDefined();
    expect(Object.keys(GROUP_OF).sort()).toEqual([...KINDS].sort());
  });

  it("puts League kinds in the League group only", () => {
    for (const k of KINDS) {
      expect(groupOf(k) === "league", k).toBe(
        k.startsWith("league_") || k === "passport_entry",
      );
    }
  });
});

describe("reviewCall", () => {
  it("calls the existing review function with its own argument names", () => {
    expect(
      reviewCall({ kind: "webinar_payment", item_id: "r1" }, true, " ok "),
    ).toEqual({
      fn: "verify_webinar_payment",
      args: { _registration: "r1", _ok: true, _note: "ok" },
    });
    expect(
      reviewCall({ kind: "payment_proof", item_id: "p1" }, false, "flou"),
    ).toEqual({
      fn: "review_payment_proof",
      args: { p_proof_id: "p1", p_accept: false, p_note: "flou" },
    });
    expect(
      reviewCall({ kind: "league_payment", item_id: "l1" }, true, "")?.args,
    ).toEqual({
      _payment: "l1",
      _approve: true,
      _note: null,
    });
  });

  it("maps a publication order to confirm / reject and keeps the declared method", () => {
    const yes = reviewCall(
      { kind: "publication_order", item_id: "o" },
      true,
      null,
    );
    const no = reviewCall(
      { kind: "publication_order", item_id: "o" },
      false,
      "x",
    );
    expect(yes?.args._action).toBe("confirm");
    expect(no?.args._action).toBe("reject");
    expect(yes?.args._method).toBeNull();
  });

  it("has no one-tap verdict for files that need the full record", () => {
    for (const k of [
      "psy_application",
      "org_application",
      "contact_message",
      "data_request",
    ]) {
      expect(canReview(k), k).toBe(false);
    }
    expect(canReview("league_contribution")).toBe(true);
  });
});

describe("filters", () => {
  const items = [
    item({ item_id: "a", kind: "psy_application", assignee: "me" }),
    item({ item_id: "b", kind: "webinar_payment", assignee: "you" }),
    item({ item_id: "c", kind: "contact_message" }),
  ];

  it("filters by owner", () => {
    expect(
      filterItems(items, { owner: "mine", group: "all", me: "me" }).map(
        (i) => i.item_id,
      ),
    ).toEqual(["a"]);
    expect(
      filterItems(items, { owner: "unassigned", group: "all", me: "me" }).map(
        (i) => i.item_id,
      ),
    ).toEqual(["c"]);
    expect(
      filterItems(items, { owner: "mine", group: "all", me: null }),
    ).toEqual([]);
  });

  it("filters by group and counts per group", () => {
    expect(
      filterItems(items, { owner: "all", group: "payments", me: null }).map(
        (i) => i.item_id,
      ),
    ).toEqual(["b"]);
    expect(countByGroup(items)).toEqual({
      applications: 1,
      payments: 1,
      messages: 1,
      compliance: 0,
      league: 0,
    });
  });
});

describe("time", () => {
  const now = new Date("2026-12-04T09:00:00Z").getTime();

  it("counts whole days waiting", () => {
    expect(ageDays("2026-12-04T08:00:00Z", now)).toBe(0);
    expect(ageDays("2026-12-03T08:00:00Z", now)).toBe(1);
    expect(ageDays("2026-12-05T08:00:00Z", now)).toBe(0);
  });

  it("flags overdue and soon-due items", () => {
    expect(dueState(null, now)).toBeNull();
    expect(dueState("2026-12-03T00:00:00Z", now)).toBe("overdue");
    expect(dueState("2026-12-06T00:00:00Z", now)).toBe("soon");
    expect(dueState("2026-12-20T00:00:00Z", now)).toBeNull();
  });
});
