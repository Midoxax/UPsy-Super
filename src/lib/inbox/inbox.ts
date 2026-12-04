// The Inbox: every item that waits on a person (see
// supabase/migrations/20261204090000_inbox.sql). This module is the pure part:
// which group a kind belongs to, which ones can be decided in one tap, and
// the filters. The page only renders.

export type InboxItem = {
  kind: string;
  item_id: string;
  section: string;
  title: string;
  detail: string | null;
  contact: string | null;
  amount_mad: number | null;
  created_at: string;
  due_at: string | null;
  link: string | null;
  assignee: string | null;
  assignee_name: string | null;
  note: string | null;
};

export type InboxGroup =
  "applications" | "payments" | "messages" | "compliance" | "league";

export const GROUP_OF: Record<string, InboxGroup> = {
  psy_application: "applications",
  org_application: "applications",
  recruitment_file: "applications",
  proposal_request: "messages",
  contact_message: "messages",
  support_ticket: "messages",
  payment_proof: "payments",
  webinar_payment: "payments",
  exam_payment: "payments",
  exam_review: "compliance",
  publication_order: "payments",
  data_request: "compliance",
  league_membership: "league",
  league_payment: "league",
  league_commitment: "league",
  league_contribution: "league",
  passport_entry: "league",
  league_exam_review: "league",
  league_contact: "league",
};

export const GROUPS: InboxGroup[] = [
  "applications",
  "payments",
  "messages",
  "compliance",
  "league",
];

export function groupOf(kind: string): InboxGroup {
  return GROUP_OF[kind] ?? "messages";
}

// Kinds that have a one-tap verdict through an existing review function.
// Everything else opens its own screen (an application needs the full file).
export type Review = { fn: string; args: Record<string, unknown> };

export function reviewCall(
  item: Pick<InboxItem, "kind" | "item_id">,
  ok: boolean,
  note: string | null,
): Review | null {
  const n = note?.trim() ? note.trim() : null;
  switch (item.kind) {
    case "payment_proof":
      return {
        fn: "review_payment_proof",
        args: { p_proof_id: item.item_id, p_accept: ok, p_note: n },
      };
    case "webinar_payment":
      return {
        fn: "verify_webinar_payment",
        args: { _registration: item.item_id, _ok: ok, _note: n },
      };
    case "exam_payment":
      return {
        fn: "verify_exam_payment",
        args: { _registration: item.item_id, _ok: ok, _note: n },
      };
    case "publication_order":
      return {
        fn: "publication_order_admin",
        args: {
          _order: item.item_id,
          _action: ok ? "confirm" : "reject",
          // The method the buyer declared is kept.
          _method: null,
          _note: n,
        },
      };
    case "league_payment":
      return {
        fn: "league_review_payment",
        args: { _payment: item.item_id, _approve: ok, _note: n },
      };
    case "league_commitment":
      return {
        fn: "league_review_commitment",
        args: { _commitment: item.item_id, _ok: ok, _note: n },
      };
    case "league_contribution":
      return {
        fn: "league_review_contribution",
        args: { _contribution: item.item_id, _ok: ok, _note: n },
      };
    case "passport_entry":
      return {
        fn: "passport_review",
        args: { _entry: item.item_id, _approve: ok, _note: n },
      };
    default:
      return null;
  }
}

export const canReview = (kind: string) =>
  reviewCall({ kind, item_id: "" }, true, null) !== null;

// A refusal is explained to the person, so it needs a reason.
export const rejectNeedsNote = (kind: string) => canReview(kind);

export type Owner = "all" | "mine" | "unassigned";

export function filterItems(
  items: InboxItem[],
  opts: { owner: Owner; group: InboxGroup | "all"; me: string | null },
): InboxItem[] {
  return items.filter((i) => {
    if (opts.group !== "all" && groupOf(i.kind) !== opts.group) return false;
    if (opts.owner === "mine")
      return i.assignee !== null && i.assignee === opts.me;
    if (opts.owner === "unassigned") return i.assignee === null;
    return true;
  });
}

export function countByGroup(items: InboxItem[]): Record<InboxGroup, number> {
  const out = Object.fromEntries(GROUPS.map((g) => [g, 0])) as Record<
    InboxGroup,
    number
  >;
  for (const i of items) out[groupOf(i.kind)] += 1;
  return out;
}

const DAY = 86_400_000;

// Whole days since an item arrived (0 = today).
export function ageDays(iso: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / DAY));
}

// "overdue" past the due date, "soon" within 3 days, else null.
export function dueState(
  iso: string | null,
  now = Date.now(),
): "overdue" | "soon" | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (t < now) return "overdue";
  if (t - now <= 3 * DAY) return "soon";
  return null;
}

// Items waiting more than this many days are flagged as stale.
export const STALE_DAYS = 3;
