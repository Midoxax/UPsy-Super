// Monitoring room for one exam session: who is sitting, how far along, time
// left, connection, network and integrity signals, live. A paper with
// signals is decided here by a person (validate or void with a reason).
// Admins see every session; League reviewers the League's (exam_room()).
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  Globe,
  Loader2,
  MonitorSmartphone,
  ShieldAlert,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { toast } from "sonner";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { Link, useParams } from "@/lib/router-compat";
import { cn } from "@/lib/utils";
import { formatClock } from "@/lib/exams/runner";
import { useRunnerCopy, type RunnerCopy } from "@/lib/exams/runner-copy";

type Candidate = {
  registration_id: string;
  attempt_id: string | null;
  name: string | null;
  email: string | null;
  payment_status: string;
  status: string;
  started_at: string | null;
  deadline_at: string | null;
  submitted_at: string | null;
  answered: number;
  total: number;
  last_seen_at: string | null;
  ip: string | null;
  start_ip: string | null;
  country: string | null;
  user_agent: string | null;
  score_pct: number | null;
  flags: number;
  signals: Record<string, number>;
};
type Room = {
  server_now: string;
  window: {
    id: string;
    label: string | null;
    opens_at: string;
    closes_at: string;
  };
  exam: { id: string; title: string; organizer: string; pass_mark_pct: number };
  candidates: Candidate[];
};
type Ev = {
  kind: string;
  severity: string;
  detail: Record<string, unknown>;
  ip: string | null;
  client_at: string | null;
  created_at: string;
};

const STATUS_TONE: Record<string, string> = {
  not_started: "bg-slate-100 text-slate-600",
  in_progress: "bg-sky-50 text-sky-800",
  under_review: "bg-amber-50 text-amber-800",
  passed: "bg-emerald-50 text-emerald-800",
  failed: "bg-rose-50 text-rose-800",
  voided: "bg-zinc-200 text-zinc-700",
};

const minutesAgo = (iso: string | null, now: number) =>
  iso ? Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000)) : null;

export default function ExamRoom() {
  const c = useRunnerCopy();
  const { windowId = "" } = useParams<{ windowId: string }>();
  const [open, setOpen] = useState<Candidate | null>(null);

  const room = useQuery({
    queryKey: ["exam-room", windowId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("exam_room", {
        _window: windowId,
      });
      if (error) throw error;
      return data as unknown as Room;
    },
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
    retry: (n, e) => (e as { code?: string })?.code !== "42501" && n < 2,
  });

  const list = useMemo(() => room.data?.candidates ?? [], [room.data]);
  const now = room.data ? Date.parse(room.data.server_now) : Date.now();
  const stats = useMemo(
    () => ({
      registered: list.length,
      inProgress: list.filter((x) => x.status === "in_progress").length,
      submitted: list.filter(
        (x) => !["in_progress", "not_started"].includes(x.status),
      ).length,
      flagged: list.filter((x) => x.flags > 0).length,
    }),
    [list],
  );
  // Live candidates first, then those with signals.
  const sorted = useMemo(
    () =>
      [...list].sort(
        (a, b) =>
          Number(b.status === "under_review") -
            Number(a.status === "under_review") ||
          Number(b.status === "in_progress") -
            Number(a.status === "in_progress") ||
          b.flags - a.flags,
      ),
    [list],
  );

  const forbidden = (room.error as { code?: string } | null)?.code === "42501";

  return (
    <>
      <SEOHead
        title={`${c.room.eyebrow} | U.Psy`}
        path={`/admin/exams/room/${windowId}`}
      />
      <section className="section-spacing">
        <div className="container-custom max-w-6xl">
          <Link
            to="/admin/exams"
            className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> Exams
          </Link>
          <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7a1f2b]">
                {c.room.eyebrow}
              </p>
              <h1 className="font-serif text-2xl font-semibold sm:text-3xl">
                {room.data?.exam.title ?? "…"}
              </h1>
              {room.data && (
                <p className="text-sm text-muted-foreground">
                  {room.data.window.label ?? ""}{" "}
                  {new Date(room.data.window.opens_at).toLocaleString(
                    c.lang === "ar" ? "ar-MA" : c.lang,
                  )}{" "}
                  →{" "}
                  {new Date(room.data.window.closes_at).toLocaleTimeString(
                    c.lang === "ar" ? "ar-MA" : c.lang,
                    { hour: "2-digit", minute: "2-digit" },
                  )}
                </p>
              )}
            </div>
            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              {c.room.refresh}
            </p>
          </header>

          {forbidden ? (
            <p className="rounded-2xl border bg-white p-6 text-center text-muted-foreground">
              {c.room.forbidden}
            </p>
          ) : room.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : (
            <>
              <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label={c.room.registered} value={stats.registered} />
                <Stat
                  label={c.room.inProgress}
                  value={stats.inProgress}
                  tone="#0369a1"
                />
                <Stat
                  label={c.room.submitted}
                  value={stats.submitted}
                  tone="#0f6b4f"
                />
                <Stat
                  label={c.room.flagged}
                  value={stats.flagged}
                  tone="#b45309"
                />
              </div>
              {sorted.length === 0 && (
                <p className="rounded-2xl border bg-white p-6 text-center text-muted-foreground">
                  {c.room.empty}
                </p>
              )}
              <ul className="space-y-2">
                {sorted.map((x) => (
                  <CandidateRow
                    key={x.registration_id}
                    c={c}
                    x={x}
                    now={now}
                    onOpen={() => setOpen(x)}
                  />
                ))}
              </ul>
            </>
          )}
        </div>
      </section>
      <Sheet open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {open && (
            <Detail
              c={c}
              x={
                list.find((y) => y.registration_id === open.registration_id) ??
                open
              }
              windowId={windowId}
            />
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: string;
}) {
  return (
    <div className="rounded-2xl border bg-white p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className="text-2xl font-semibold tabular-nums"
        style={tone ? { color: tone } : undefined}
      >
        {value}
      </p>
    </div>
  );
}

function CandidateRow({
  c,
  x,
  now,
  onOpen,
}: {
  c: RunnerCopy;
  x: Candidate;
  now: number;
  onOpen: () => void;
}) {
  const seen = minutesAgo(x.last_seen_at, now);
  const live = x.status === "in_progress" && seen !== null && seen < 1;
  const left =
    x.status === "in_progress" && x.deadline_at
      ? Math.max(0, Date.parse(x.deadline_at) - now)
      : null;
  const pct = x.total > 0 ? Math.round((x.answered / x.total) * 100) : 0;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        disabled={!x.attempt_id}
        className="grid w-full grid-cols-[1fr_auto] items-center gap-3 rounded-2xl border bg-white p-4 text-start transition hover:shadow-sm disabled:cursor-default sm:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_auto_auto]"
      >
        <div className="min-w-0">
          <p className="truncate font-medium">{x.name ?? x.email}</p>
          <p className="truncate text-xs text-muted-foreground">
            {x.payment_status === "submitted" || x.payment_status === "pending"
              ? c.room.unpaid
              : x.email}
          </p>
        </div>
        <div className="order-last col-span-2 sm:order-none sm:col-span-1">
          {x.attempt_id ? (
            <div className="flex items-center gap-2 text-xs">
              <div className="h-1.5 flex-1 rounded-full bg-[#eee8e1]">
                <div
                  className="h-1.5 rounded-full bg-[#7a1f2b]"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="tabular-nums text-muted-foreground">
                {c.room.progress(x.answered, x.total)}
              </span>
              {left !== null && (
                <span className="inline-flex items-center gap-1 tabular-nums text-muted-foreground">
                  <Clock className="h-3 w-3" /> {formatClock(left)}
                </span>
              )}
            </div>
          ) : null}
        </div>
        <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
          {x.status === "in_progress" &&
            (live ? (
              <Wifi
                className="h-4 w-4 text-emerald-600"
                aria-label={c.room.live}
              />
            ) : (
              <WifiOff className="h-4 w-4 text-amber-600" />
            ))}
          {x.country && <span>{x.country}</span>}
          {x.flags > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
              <ShieldAlert className="h-3.5 w-3.5" /> {x.flags}
            </span>
          )}
        </div>
        <span
          className={cn(
            "justify-self-end rounded-full px-2.5 py-1 text-xs font-medium",
            STATUS_TONE[x.status],
          )}
        >
          {c.room.status[x.status] ?? x.status}
          {x.score_pct !== null &&
            ["passed", "failed", "under_review"].includes(x.status) &&
            ` · ${Number(x.score_pct)} %`}
        </span>
      </button>
    </li>
  );
}

function Detail({
  c,
  x,
  windowId,
}: {
  c: RunnerCopy;
  x: Candidate;
  windowId: string;
}) {
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const events = useQuery({
    queryKey: ["exam-attempt-events", x.attempt_id],
    enabled: !!x.attempt_id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("exam_attempt_events", {
        _attempt: x.attempt_id!,
      });
      if (error) throw error;
      return (data ?? []) as unknown as Ev[];
    },
    refetchInterval: x.status === "in_progress" ? 10_000 : false,
  });
  const review = useMutation({
    mutationFn: async (validate: boolean) => {
      const { error } = await supabase.rpc("exam_review", {
        _attempt: x.attempt_id!,
        _validate: validate,
        _note: validate ? undefined : reason.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(c.room.done);
      void qc.invalidateQueries({ queryKey: ["exam-room", windowId] });
      void qc.invalidateQueries({ queryKey: ["inbox"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const fmt = (iso: string) =>
    new Date(iso).toLocaleTimeString(c.lang === "ar" ? "ar-MA" : c.lang, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

  return (
    <div className="space-y-6">
      <SheetHeader>
        <SheetTitle className="text-start">{x.name ?? x.email}</SheetTitle>
        <p className="text-start text-sm text-muted-foreground">{x.email}</p>
      </SheetHeader>

      <dl className="grid grid-cols-2 gap-3 text-sm">
        <Fact icon={<Globe className="h-4 w-4" />} label={c.room.network}>
          {x.ip ?? "—"} {x.country ? `· ${x.country}` : ""}
          {x.start_ip && x.start_ip !== x.ip && (
            <span className="block text-xs text-amber-700">↳ {x.start_ip}</span>
          )}
        </Fact>
        <Fact icon={<MonitorSmartphone className="h-4 w-4" />} label="Browser">
          <span className="line-clamp-2 text-xs">{x.user_agent ?? "—"}</span>
        </Fact>
      </dl>

      <div>
        <p className="mb-2 text-sm font-semibold">{c.room.signals}</p>
        {Object.keys(x.signals).length === 0 ? (
          <p className="text-sm text-muted-foreground">{c.room.noSignal}</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(x.signals).map(([k, n]) => (
              <span key={k} className="rounded-full border px-2.5 py-1 text-xs">
                {c.room.kinds[k] ?? k} · {n}
              </span>
            ))}
          </div>
        )}
      </div>

      {x.status === "under_review" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <p className="mb-1 inline-flex items-center gap-1.5 text-sm font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-700" />{" "}
            {c.room.reviewTitle}
          </p>
          <p className="mb-3 text-xs text-muted-foreground">
            {c.room.reviewLead}
          </p>
          <Button
            className="mb-3 w-full bg-emerald-700 hover:bg-emerald-800"
            disabled={review.isPending}
            onClick={() => review.mutate(true)}
          >
            {review.isPending ? (
              <Loader2 className="me-2 h-4 w-4 animate-spin" />
            ) : (
              <Check className="me-2 h-4 w-4" />
            )}
            {c.room.validate}
          </Button>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={c.room.voidReason}
            maxLength={1000}
            className="mb-2 bg-white"
          />
          <Button
            variant="outline"
            className="w-full border-rose-300 text-rose-800"
            disabled={review.isPending || reason.trim().length < 3}
            onClick={() => review.mutate(false)}
          >
            <X className="me-2 h-4 w-4" /> {c.room.void}
          </Button>
        </div>
      )}

      <div>
        <p className="mb-3 text-sm font-semibold">{c.room.timeline}</p>
        {events.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <ol className="relative space-y-3 border-s ps-4">
            {(events.data ?? []).map((e, i) => (
              <li key={i} className="relative text-sm">
                <span
                  className={cn(
                    "absolute -start-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white",
                    e.severity === "flag" ? "bg-amber-500" : "bg-slate-300",
                  )}
                />
                <p className={cn(e.severity === "flag" && "font-medium")}>
                  {c.room.kinds[e.kind] ?? e.kind}
                </p>
                <p className="text-xs text-muted-foreground">
                  {fmt(e.created_at)}
                  {e.client_at &&
                    Math.abs(
                      Date.parse(e.client_at) - Date.parse(e.created_at),
                    ) > 60_000 &&
                    ` (${fmt(e.client_at)})`}
                  {e.kind === "ip_change" && e.detail?.from
                    ? ` · ${String(e.detail.from)} → ${String(e.detail.to)}`
                    : ""}
                  {e.kind === "late_sync" && e.detail?.seconds_late
                    ? ` · +${Math.round(Number(e.detail.seconds_late) / 60)} min`
                    : ""}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function Fact({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border p-3">
      <dt className="mb-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon} {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}
