import { useMemo, useState } from "react";
import {
  Award,
  Check,
  CircleDollarSign,
  Clock,
  ExternalLink,
  Inbox as InboxIcon,
  Mail,
  MessageSquare,
  MoreHorizontal,
  RefreshCw,
  ShieldCheck,
  StickyNote,
  UserCheck,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Link } from "@/lib/router-compat";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import {
  useInboxItems,
  useInboxReview,
  useInboxTeam,
  useInboxTriage,
} from "@/hooks/useInbox";
import {
  ageDays,
  canReview,
  countByGroup,
  dueState,
  filterItems,
  groupOf,
  GROUPS,
  STALE_DAYS,
  type InboxGroup,
  type InboxItem,
  type Owner,
} from "@/lib/inbox/inbox";
import { useInboxCopy, type InboxCopy } from "@/lib/inbox/copy";

// One accent per group, inline so the Inbox adds no CSS to the bundle.
const ACCENT: Record<InboxGroup, { fg: string; bg: string; icon: LucideIcon }> =
  {
    applications: { fg: "#7a1f2b", bg: "rgba(122,31,43,0.08)", icon: Award },
    payments: {
      fg: "#0f6b4f",
      bg: "rgba(15,107,79,0.09)",
      icon: CircleDollarSign,
    },
    messages: {
      fg: "#1f4f8a",
      bg: "rgba(31,79,138,0.09)",
      icon: MessageSquare,
    },
    compliance: { fg: "#8a5a00", bg: "rgba(138,90,0,0.10)", icon: ShieldCheck },
    league: { fg: "#5b3a8c", bg: "rgba(91,58,140,0.09)", icon: Award },
  };

type Dialogue =
  | { mode: "reject"; item: InboxItem }
  | { mode: "note"; item: InboxItem }
  | null;

export default function Inbox() {
  const c = useInboxCopy();
  const { user } = useAuth();
  const { data, isLoading, error, refetch, isFetching } = useInboxItems();
  const forbidden = (error as { code?: string } | null)?.code === "42501";
  const team = useInboxTeam(!!data);
  const triage = useInboxTriage();
  const review = useInboxReview();

  const [owner, setOwner] = useState<Owner>("all");
  const [group, setGroup] = useState<InboxGroup | "all">("all");
  const [dialogue, setDialogue] = useState<Dialogue>(null);
  const [text, setText] = useState("");

  const items = useMemo(() => data ?? [], [data]);
  const counts = useMemo(() => countByGroup(items), [items]);
  const shown = useMemo(
    () => filterItems(items, { owner, group, me: user?.id ?? null }),
    [items, owner, group, user?.id],
  );
  const onlyLeague =
    items.length > 0 && items.every((i) => i.section === "league");
  const groups = GROUPS.filter((g) => counts[g] > 0);

  const fail = () => toast.error(c.error);

  const markDone = (item: InboxItem) =>
    triage.mutate(
      { item, done: true },
      {
        onError: fail,
        onSuccess: () =>
          toast(c.doneToast, {
            action: {
              label: c.undo,
              onClick: () =>
                triage.mutate({ item, done: false }, { onError: fail }),
            },
          }),
      },
    );

  const assign = (item: InboxItem, to: string | null) =>
    triage.mutate(to ? { item, assignee: to } : { item, clearAssignee: true }, {
      onError: fail,
    });

  const approve = (item: InboxItem) =>
    review.mutate(
      { item, ok: true, note: null },
      { onError: fail, onSuccess: () => toast.success(c.verifiedToast) },
    );

  const openDialogue = (d: Exclude<Dialogue, null>) => {
    setText(d.mode === "note" ? (d.item.note ?? "") : "");
    setDialogue(d);
  };

  const submitDialogue = () => {
    if (!dialogue) return;
    const { item, mode } = dialogue;
    if (mode === "reject") {
      review.mutate(
        { item, ok: false, note: text },
        {
          onError: fail,
          onSuccess: () => {
            toast(c.rejectedToast);
            setDialogue(null);
          },
        },
      );
    } else {
      triage.mutate(
        { item, note: text },
        { onError: fail, onSuccess: () => setDialogue(null) },
      );
    }
  };

  return (
    <>
      <SEOHead
        title={`${c.title} | U.Psy`}
        description={c.subtitle}
        path="/inbox"
      />
      <section className="section-spacing">
        <div className="container-custom max-w-3xl">
          <header className="flex items-start justify-between gap-4 mb-6">
            <div className="flex items-start gap-3">
              <div
                className="rounded-2xl p-2.5 shrink-0"
                style={{ background: "rgba(122,31,43,0.08)", color: "#7a1f2b" }}
              >
                <InboxIcon className="h-6 w-6" aria-hidden />
              </div>
              <div>
                <h1 className="text-2xl md:text-3xl font-bold font-[Outfit] leading-tight">
                  {c.title}
                </h1>
                <p className="text-sm text-muted-foreground mt-1">
                  {onlyLeague ? c.leagueSubtitle : c.subtitle}
                </p>
                {data && (
                  <p className="text-sm font-medium mt-2" aria-live="polite">
                    {c.waiting(items.length)}
                  </p>
                )}
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => refetch()}
              aria-label={c.refresh}
              disabled={isFetching}
            >
              <RefreshCw
                className={cn("h-4 w-4", isFetching && "animate-spin")}
              />
            </Button>
          </header>

          {forbidden ? (
            <p className="rounded-2xl border p-6 text-sm text-muted-foreground">
              {c.forbidden}
            </p>
          ) : isLoading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-28 w-full rounded-2xl" />
              ))}
            </div>
          ) : error ? (
            <p className="rounded-2xl border p-6 text-sm">{c.error}</p>
          ) : (
            <>
              {/* Filters: owner, then the groups that have items. */}
              <div className="space-y-3 mb-5">
                <div
                  role="radiogroup"
                  aria-label={c.owner.all}
                  className="inline-flex rounded-full border p-1 bg-background"
                >
                  {(["all", "mine", "unassigned"] as Owner[]).map((o) => (
                    <button
                      key={o}
                      role="radio"
                      aria-checked={owner === o}
                      onClick={() => setOwner(o)}
                      className={cn(
                        "px-3.5 py-1.5 text-sm rounded-full transition-colors min-h-9",
                        owner === o
                          ? "bg-foreground text-background font-medium"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {c.owner[o]}
                    </button>
                  ))}
                </div>
                {groups.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                    <Chip
                      active={group === "all"}
                      onClick={() => setGroup("all")}
                      label={c.allGroups}
                      count={items.length}
                    />
                    {groups.map((g) => (
                      <Chip
                        key={g}
                        active={group === g}
                        onClick={() => setGroup(g)}
                        label={c.groups[g]}
                        count={counts[g]}
                        color={ACCENT[g].fg}
                      />
                    ))}
                  </div>
                )}
              </div>

              {shown.length === 0 ? (
                <div className="rounded-2xl border border-dashed p-10 text-center">
                  <Check
                    className="h-8 w-8 mx-auto mb-3"
                    style={{ color: "#0f6b4f" }}
                  />
                  <p className="font-semibold">
                    {items.length === 0 ? c.empty : c.emptyFiltered}
                  </p>
                  {items.length === 0 && (
                    <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
                      {c.emptyHelp}
                    </p>
                  )}
                </div>
              ) : (
                <ul className="space-y-3">
                  {shown.map((item) => (
                    <InboxCard
                      key={`${item.kind}:${item.item_id}`}
                      item={item}
                      c={c}
                      me={user?.id ?? null}
                      team={(team.data ?? []).filter(
                        (m) => m.section === item.section,
                      )}
                      busy={review.isPending || triage.isPending}
                      onApprove={() => approve(item)}
                      onReject={() => openDialogue({ mode: "reject", item })}
                      onNote={() => openDialogue({ mode: "note", item })}
                      onDone={() => markDone(item)}
                      onAssign={(to) => assign(item, to)}
                    />
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </section>

      <Dialog open={!!dialogue} onOpenChange={(o) => !o && setDialogue(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialogue?.mode === "reject" ? c.rejectTitle : c.noteTitle}
            </DialogTitle>
            <DialogDescription>
              {dialogue?.mode === "reject" ? c.rejectHelp : c.noteHelp}
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            rows={4}
            autoFocus
          />
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setDialogue(null)}>
              {c.cancel}
            </Button>
            <Button
              variant={dialogue?.mode === "reject" ? "destructive" : "default"}
              onClick={submitDialogue}
              disabled={
                review.isPending ||
                triage.isPending ||
                (dialogue?.mode === "reject" && text.trim().length < 3)
              }
            >
              {dialogue?.mode === "reject" ? c.confirmReject : c.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Chip(props: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
  color?: string;
}) {
  return (
    <button
      onClick={props.onClick}
      aria-pressed={props.active}
      className={cn(
        "shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm min-h-9 transition-colors",
        props.active
          ? "border-foreground bg-foreground/5 font-medium"
          : "hover:bg-muted",
      )}
    >
      {props.color && (
        <span
          aria-hidden
          className="h-2 w-2 rounded-full"
          style={{ background: props.color }}
        />
      )}
      {props.label}
      <span className="text-xs text-muted-foreground tabular-nums">
        {props.count}
      </span>
    </button>
  );
}

function InboxCard(props: {
  item: InboxItem;
  c: InboxCopy;
  me: string | null;
  team: { user_id: string; full_name: string }[];
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
  onNote: () => void;
  onDone: () => void;
  onAssign: (to: string | null) => void;
}) {
  const { item, c } = props;
  const g = groupOf(item.kind);
  const accent = ACCENT[g];
  const Icon = accent.icon;
  const days = ageDays(item.created_at);
  const due = dueState(item.due_at);
  const [open, setOpen] = useState(false);
  const reviewable = canReview(item.kind);
  const mine = item.assignee !== null && item.assignee === props.me;

  return (
    <li
      className="rounded-2xl border bg-card p-4 md:p-5 shadow-sm"
      style={{ borderInlineStartWidth: 4, borderInlineStartColor: accent.fg }}
    >
      <div className="flex items-start gap-3">
        <div
          className="rounded-xl p-2 shrink-0 hidden sm:block"
          style={{ background: accent.bg, color: accent.fg }}
        >
          <Icon className="h-5 w-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span
              className="font-semibold uppercase tracking-wide"
              style={{ color: accent.fg }}
            >
              {c.kinds[item.kind] ?? item.kind}
            </span>
            <span className="text-muted-foreground">· {c.age(days)}</span>
            {days >= STALE_DAYS && !due && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5"
                style={{ background: "rgba(138,90,0,0.10)", color: "#8a5a00" }}
              >
                <Clock className="h-3 w-3" aria-hidden />
                {c.stale}
              </span>
            )}
            {due && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium"
                style={
                  due === "overdue"
                    ? { background: "rgba(180,35,24,0.10)", color: "#b42318" }
                    : { background: "rgba(138,90,0,0.10)", color: "#8a5a00" }
                }
                title={
                  item.due_at
                    ? c.dueOn(
                        new Date(item.due_at).toLocaleDateString(c.dateLocale),
                      )
                    : undefined
                }
              >
                <Clock className="h-3 w-3" aria-hidden />
                {c.due[due]}
              </span>
            )}
          </div>

          <div className="flex items-start justify-between gap-3 mt-1">
            <h2 className="font-semibold text-base leading-snug break-words">
              {item.title}
            </h2>
            {item.amount_mad != null && (
              <span className="shrink-0 font-semibold tabular-nums text-sm">
                {c.mad(Number(item.amount_mad))}
              </span>
            )}
          </div>

          {item.detail && (
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              className={cn(
                "text-sm text-muted-foreground mt-1 text-start whitespace-pre-line break-words",
                !open && "line-clamp-2",
              )}
            >
              {item.detail}
            </button>
          )}

          {(item.assignee_name || item.note) && (
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {item.assignee_name && (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5"
                  style={
                    mine
                      ? { background: "rgba(122,31,43,0.10)", color: "#7a1f2b" }
                      : { background: "rgba(0,0,0,0.05)" }
                  }
                >
                  <UserCheck className="h-3 w-3" aria-hidden />
                  {c.assignedTo(item.assignee_name)}
                </span>
              )}
              {item.note && (
                <button
                  type="button"
                  onClick={props.onNote}
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-start"
                  style={{ background: "rgba(138,90,0,0.08)" }}
                >
                  <StickyNote className="h-3 w-3 shrink-0" aria-hidden />
                  <span className="line-clamp-1">{item.note}</span>
                </button>
              )}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {reviewable && (
              <>
                <Button
                  size="sm"
                  onClick={props.onApprove}
                  disabled={props.busy}
                  className="min-h-9"
                >
                  <Check className="h-4 w-4 me-1" aria-hidden />
                  {c.verify}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={props.onReject}
                  disabled={props.busy}
                  className="min-h-9"
                >
                  <X className="h-4 w-4 me-1" aria-hidden />
                  {c.reject}
                </Button>
              </>
            )}
            {item.link && (
              <Button
                size="sm"
                variant={reviewable ? "ghost" : "outline"}
                asChild
                className="min-h-9"
              >
                <Link to={item.link}>
                  <ExternalLink className="h-4 w-4 me-1" aria-hidden />
                  {c.open}
                </Link>
              </Button>
            )}
            {item.contact && (
              <Button size="sm" variant="ghost" asChild className="min-h-9">
                <a href={`mailto:${item.contact}`}>
                  <Mail className="h-4 w-4 me-1" aria-hidden />
                  {c.reply}
                </a>
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="sm"
                  variant="ghost"
                  className="min-h-9 ms-auto"
                  aria-label={c.more}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {props.me && !mine && (
                  <DropdownMenuItem onClick={() => props.onAssign(props.me)}>
                    {c.assignMe}
                  </DropdownMenuItem>
                )}
                {props.team
                  .filter(
                    (m) =>
                      m.user_id !== props.me && m.user_id !== item.assignee,
                  )
                  .map((m) => (
                    <DropdownMenuItem
                      key={m.user_id}
                      onClick={() => props.onAssign(m.user_id)}
                    >
                      {c.assignTo(m.full_name)}
                    </DropdownMenuItem>
                  ))}
                {item.assignee && (
                  <DropdownMenuItem onClick={() => props.onAssign(null)}>
                    {c.unassign}
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={props.onNote}>
                  {item.note ? c.editNote : c.addNote}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={props.onDone}>
                  {c.done}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </li>
  );
}
