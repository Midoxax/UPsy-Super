import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  GraduationCap,
  ListChecks,
  Loader2,
  Lock,
  Play,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Target,
  XCircle,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "@/lib/router-compat";
import { cn } from "@/lib/utils";
import {
  bookable,
  canStart,
  checklist,
  countdown,
  currentRegistration,
  isPaid,
  journey,
  pick,
  STEPS,
  windowState,
  type Exam,
  type ExamWindow,
  type Registration,
  type StepState,
} from "@/lib/exams/exams";
import { useExamCopy, type ExamCopy } from "@/lib/exams/copy";
import { usePracticeCopy } from "@/lib/exams/practice-copy";

const ACCENT = {
  upsy: { fg: "#7a1f2b", soft: "rgba(122,31,43,0.08)" },
  lsspm: { fg: "#5b3a8c", soft: "rgba(91,58,140,0.09)" },
} as const;
const GREEN = "#0f6b4f";

const KEY = ["exam-catalog"] as const;

export default function ExamCentre() {
  const c = useExamCopy();
  const { user } = useAuth();
  const { data, isLoading, error } = useQuery({
    queryKey: [...KEY, user?.id ?? "anon"],
    queryFn: async (): Promise<Exam[]> => {
      const { data, error } = await supabase.rpc("exam_catalog");
      if (error) throw error;
      return (data ?? []) as unknown as Exam[];
    },
    refetchOnWindowFocus: true,
  });
  const exams = useMemo(() => data ?? [], [data]);

  const stats = useMemo(() => {
    const now = Date.now();
    const certs = exams.filter((e) => e.eligibility.certificate).length;
    const regs = exams
      .map(currentRegistration)
      .filter((r): r is Registration => !!r);
    const active = regs.filter(
      (r) =>
        !r.attempt ||
        ["in_progress", "under_review"].includes(r.attempt.status),
    ).length;
    const next = regs
      .map((r) => r.opens_at)
      .filter((d) => Date.parse(d) > now)
      .sort()[0];
    return { certs, active, next };
  }, [exams]);

  return (
    <>
      <SEOHead
        title={`${c.title} | U.Psy`}
        description={c.subtitle}
        path="/exams"
      />
      <section
        className="text-white"
        style={{
          background:
            "radial-gradient(1200px 400px at 85% -10%, rgba(255,255,255,0.10), transparent 60%), linear-gradient(135deg, #4a0f19 0%, #7a1f2b 55%, #8f2a35 100%)",
        }}
      >
        <div className="container-custom max-w-5xl py-10 md:py-14">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-white/75">
            <ShieldCheck className="h-4 w-4" aria-hidden />
            {c.eyebrow}
          </p>
          <h1 className="mt-3 text-3xl md:text-5xl font-bold font-[Outfit] leading-tight">
            {c.title}
          </h1>
          <p className="mt-3 max-w-2xl text-white/80">{c.subtitle}</p>
          {user && (
            <dl className="mt-8 grid grid-cols-3 gap-3 max-w-xl">
              <Stat
                icon={Award}
                label={c.statCerts}
                value={String(stats.certs)}
              />
              <Stat
                icon={Target}
                label={c.statActive}
                value={String(stats.active)}
              />
              <Stat
                icon={CalendarClock}
                label={c.statNext}
                value={stats.next ? fmtDay(stats.next, c) : c.none}
              />
            </dl>
          )}
        </div>
      </section>

      <section className="section-spacing">
        <div className="container-custom max-w-5xl space-y-6">
          {!user && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border bg-card p-4">
              <p className="text-sm">{c.signIn}</p>
              <Button asChild size="sm">
                <Link to="/auth">{c.signInCta}</Link>
              </Button>
            </div>
          )}

          <details className="group rounded-2xl border bg-card p-4 md:p-5">
            <summary className="cursor-pointer list-none flex items-center justify-between gap-3 font-semibold">
              <span className="inline-flex items-center gap-2">
                <ListChecks
                  className="h-5 w-5"
                  style={{ color: ACCENT.upsy.fg }}
                  aria-hidden
                />
                {c.rulesTitle}
              </span>
              <span
                className="text-muted-foreground transition-transform group-open:rotate-45"
                aria-hidden
              >
                +
              </span>
            </summary>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {c.rules.map((r) => (
                <li key={r} className="flex gap-2">
                  <Check
                    className="h-4 w-4 mt-0.5 shrink-0"
                    style={{ color: GREEN }}
                    aria-hidden
                  />
                  {r}
                </li>
              ))}
            </ul>
          </details>

          {isLoading ? (
            <div className="space-y-4">
              {[0, 1].map((i) => (
                <Skeleton key={i} className="h-72 w-full rounded-3xl" />
              ))}
            </div>
          ) : error ? (
            <p className="rounded-2xl border p-6 text-sm">{c.loadError}</p>
          ) : exams.length === 0 ? (
            <div className="rounded-3xl border border-dashed p-10 text-center">
              <GraduationCap
                className="h-9 w-9 mx-auto mb-3 text-muted-foreground"
                aria-hidden
              />
              <p className="font-semibold">{c.empty}</p>
              <p className="text-sm text-muted-foreground mt-1">
                {c.emptyHelp}
              </p>
            </div>
          ) : (
            <ul className="space-y-6">
              {exams.map((e) => (
                <ExamCard key={e.id} exam={e} c={c} signedIn={!!user} />
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}

function Stat(props: { icon: typeof Award; label: string; value: string }) {
  const Icon = props.icon;
  return (
    <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-sm ring-1 ring-white/15">
      <dt className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-white/70">
        <Icon className="h-3.5 w-3.5" aria-hidden />
        {props.label}
      </dt>
      <dd className="mt-1 text-xl md:text-2xl font-bold tabular-nums">
        {props.value}
      </dd>
    </div>
  );
}

const fmtDay = (iso: string, c: ExamCopy) =>
  new Date(iso).toLocaleDateString(c.dateLocale, {
    day: "numeric",
    month: "short",
  });
const fmtWhen = (iso: string, c: ExamCopy) =>
  new Date(iso).toLocaleString(c.dateLocale, {
    weekday: "short",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
const mad = (n: number, c: ExamCopy) =>
  `${n.toLocaleString(c.dateLocale)} ${c.lang === "ar" ? "درهم" : "MAD"}`;

function ExamCard({
  exam: e,
  c,
  signedIn,
}: {
  exam: Exam;
  c: ExamCopy;
  signedIn: boolean;
}) {
  const accent = ACCENT[e.organizer] ?? ACCENT.upsy;
  const practiceCopy = usePracticeCopy();
  const steps = journey(e);
  const reg = currentRegistration(e);
  const checks = checklist(e);
  const title = pick(e, "title", c.lang) ?? e.title;
  const description = pick(e, "description", c.lang);
  const criteria = pick(e, "criteria", c.lang);
  const trainingTitle = e.training
    ? ((c.lang === "ar"
        ? e.training.title_ar
        : c.lang === "fr"
          ? e.training.title_fr
          : null) ?? e.training.title)
    : "";
  const blocking = e.eligibility.reasons.filter((r) => r !== "certified");

  const facts = [
    { icon: ListChecks, text: c.facts.questions(e.question_count) },
    { icon: Clock, text: c.facts.minutes(e.duration_minutes) },
    { icon: Target, text: c.facts.pass(Number(e.pass_mark_pct)) },
    { icon: RotateCcw, text: c.facts.attempts(e.max_attempts) },
    e.validity_months
      ? { icon: CalendarClock, text: c.facts.validity(e.validity_months) }
      : null,
    e.cpd_hours
      ? { icon: GraduationCap, text: c.facts.cpd(Number(e.cpd_hours)) }
      : null,
  ].filter(Boolean) as { icon: typeof Clock; text: string }[];

  return (
    <li className="overflow-hidden rounded-3xl border bg-card shadow-sm">
      <div
        className="p-5 md:p-7"
        style={{
          background: `linear-gradient(180deg, ${accent.soft}, transparent)`,
        }}
      >
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span
            className="rounded-full px-2.5 py-1 text-white"
            style={{ background: accent.fg }}
          >
            {c.organizer[e.organizer]}
          </span>
          <span className="rounded-full border px-2.5 py-1">
            {c.level[e.level]}
          </span>
          <Link
            to={`/exams/practice/${e.id}`}
            className="ms-auto inline-flex items-center gap-1.5 rounded-full border-2 border-b-4 bg-background px-3 py-1 font-bold transition active:translate-y-0.5 active:border-b-2"
            style={{ borderColor: accent.fg, color: accent.fg }}
          >
            <Zap className="h-3.5 w-3.5 fill-current" aria-hidden />
            {practiceCopy.practice}
          </Link>
        </div>
        <h2 className="mt-3 text-xl md:text-2xl font-bold font-[Outfit] leading-snug">
          {title}
        </h2>
        {description && (
          <p className="mt-2 text-sm text-muted-foreground max-w-3xl">
            {description}
          </p>
        )}

        <Journey steps={steps} c={c} color={accent.fg} />

        <ul className="mt-5 flex flex-wrap gap-2">
          {facts.map((f) => (
            <li
              key={f.text}
              className="inline-flex items-center gap-1.5 rounded-full bg-background border px-3 py-1 text-xs"
            >
              <f.icon
                className="h-3.5 w-3.5"
                style={{ color: accent.fg }}
                aria-hidden
              />
              {f.text}
            </li>
          ))}
        </ul>

        {criteria && (
          <details className="mt-4 rounded-2xl border bg-background p-3 text-sm">
            <summary className="cursor-pointer font-medium">
              {c.criteria}
            </summary>
            <p className="mt-2 whitespace-pre-line text-muted-foreground">
              {criteria}
            </p>
          </details>
        )}
      </div>

      <div className="grid md:grid-cols-[1fr_1.15fr] gap-0 border-t">
        {/* Eligibility */}
        <div className="p-5 md:p-7 md:border-e space-y-3">
          <ul className="space-y-2.5">
            {checks.map((k) => (
              <li key={k.key} className="text-sm">
                <div className="flex items-start gap-2">
                  {k.ok ? (
                    <CheckCircle2
                      className="h-5 w-5 shrink-0"
                      style={{ color: GREEN }}
                      aria-hidden
                    />
                  ) : (
                    <Circle
                      className="h-5 w-5 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                  )}
                  <span className={cn(!k.ok && "text-muted-foreground")}>
                    {k.key === "profile"
                      ? c.checks.profile(
                          e.profiles_allowed
                            .map((p) => c.profiles[p] ?? p)
                            .join(" / "),
                        )
                      : k.key === "membership"
                        ? c.checks.membership
                        : k.key === "training"
                          ? c.checks.training(trainingTitle)
                          : c.checks.attempts(
                              e.eligibility.attempts_used,
                              e.eligibility.attempts_max,
                            )}
                  </span>
                </div>
                {k.key === "training" && signedIn && (
                  <div className="ms-7 mt-1.5">
                    <div
                      className="h-2 rounded-full bg-muted overflow-hidden"
                      role="progressbar"
                      aria-valuenow={k.progress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${k.progress}%`,
                          background: k.ok ? GREEN : accent.fg,
                        }}
                      />
                    </div>
                    {!k.ok && e.training && (
                      <Link
                        to={`/learn/trainings/${e.training.slug}`}
                        className="mt-1.5 inline-block text-xs font-medium underline underline-offset-2"
                      >
                        {c.openTraining}
                      </Link>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
          {signedIn && blocking.length > 0 && !reg && (
            <ul className="rounded-xl bg-muted/60 p-3 text-xs space-y-1">
              {blocking.map((r) => (
                <li key={r}>{c.reasons[r]}</li>
              ))}
            </ul>
          )}
          <div className="pt-2 text-sm">
            <p className="text-muted-foreground">{c.price}</p>
            <p className="text-lg font-bold tabular-nums">
              {Number(e.eligibility.price_mad) > 0
                ? mad(Number(e.eligibility.price_mad), c)
                : c.free}
            </p>
            {e.member_price_mad != null &&
              !e.eligibility.member &&
              Number(e.price_mad) > 0 && (
                <p className="text-xs text-muted-foreground">
                  {c.memberPrice(mad(Number(e.member_price_mad), c))}
                </p>
              )}
          </div>
        </div>

        {/* Action */}
        <div className="p-5 md:p-7">
          {e.eligibility.certificate ? (
            <CertificateCard exam={e} c={c} color={accent.fg} />
          ) : reg ? (
            <RegistrationPanel reg={reg} c={c} color={accent.fg} />
          ) : (
            <Sessions
              exam={e}
              c={c}
              color={accent.fg}
              canRegister={e.eligibility.eligible}
            />
          )}
        </div>
      </div>
    </li>
  );
}

function Journey({
  steps,
  c,
  color,
}: {
  steps: Record<string, StepState>;
  c: ExamCopy;
  color: string;
}) {
  return (
    <ol className="mt-6 grid grid-cols-5 gap-1" aria-label={c.title}>
      {STEPS.map((s, i) => {
        const st = steps[s];
        return (
          <li
            key={s}
            className="relative flex flex-col items-center text-center"
          >
            {i > 0 && (
              <span
                aria-hidden
                className="absolute top-4 h-1 rounded-full"
                style={{
                  insetInlineEnd: "50%",
                  width: "100%",
                  background:
                    st === "done" || st === "current"
                      ? GREEN
                      : "rgba(0,0,0,0.08)",
                  opacity: st === "current" ? 0.45 : 1,
                }}
              />
            )}
            <span
              className={cn(
                "relative z-10 grid h-9 w-9 place-items-center rounded-full text-sm font-bold transition-all",
                st === "current" && "ring-4 scale-110",
              )}
              style={
                st === "done"
                  ? {
                      background: GREEN,
                      color: "white",
                      boxShadow: "0 3px 0 #0a4d39",
                    }
                  : st === "current"
                    ? {
                        background: color,
                        color: "white",
                        boxShadow: `0 3px 0 rgba(0,0,0,0.25)`,
                        ["--tw-ring-color" as string]: `${color}33`,
                      }
                    : {
                        background: "hsl(var(--muted))",
                        color: "hsl(var(--muted-foreground))",
                      }
              }
              aria-current={st === "current" ? "step" : undefined}
            >
              {st === "done" ? (
                <Check className="h-4 w-4" aria-hidden />
              ) : s === "certificate" ? (
                <Award className="h-4 w-4" aria-hidden />
              ) : (
                i + 1
              )}
            </span>
            <span
              className={cn(
                "mt-1.5 text-[11px] sm:text-xs leading-tight",
                st === "todo" ? "text-muted-foreground" : "font-semibold",
              )}
            >
              {c.steps[s]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: KEY });
}

function Sessions({
  exam,
  c,
  color,
  canRegister,
}: {
  exam: Exam;
  c: ExamCopy;
  color: string;
  canRegister: boolean;
}) {
  const invalidate = useInvalidate();
  const register = useMutation({
    mutationFn: async (w: ExamWindow) => {
      const { data, error } = await supabase.rpc("register_exam", {
        _window: w.id,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: (r) => {
      const ok = r === "registered" || r === "payment_required";
      (ok ? toast.success : toast.error)(c.results[r] ?? c.error);
      invalidate();
    },
    onError: () => toast.error(c.error),
  });
  const open = bookable(exam.windows);
  return (
    <div className="space-y-3">
      <h3 className="font-semibold">{c.sessions}</h3>
      {exam.windows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{c.noSession}</p>
      ) : (
        <ul className="space-y-2">
          {exam.windows.map((w) => {
            const state = windowState(w);
            const can = canRegister && open.includes(w);
            const full = w.seats_left === 0;
            return (
              <li
                key={w.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3"
              >
                <div className="min-w-0 text-sm">
                  <p className="font-semibold">
                    {w.label ?? fmtWhen(w.opens_at, c)}
                  </p>
                  {w.label && (
                    <p className="text-muted-foreground">
                      {fmtWhen(w.opens_at, c)}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {state === "upcoming"
                      ? c.regCloses(fmtDay(w.registration_closes_at, c))
                      : c.windowState[state]}
                    {w.seats_left != null &&
                      ` · ${full ? c.full : c.seats(w.seats_left)}`}
                  </p>
                </div>
                <Button
                  size="sm"
                  className="min-h-9"
                  style={can ? { background: color } : undefined}
                  disabled={!can || register.isPending}
                  onClick={() => register.mutate(w)}
                >
                  {!can && <Lock className="h-3.5 w-3.5 me-1" aria-hidden />}
                  {c.register}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function RegistrationPanel({
  reg,
  c,
  color,
}: {
  reg: Registration;
  c: ExamCopy;
  color: string;
}) {
  const invalidate = useInvalidate();
  const state = windowState(reg);
  const left = countdown(reg.opens_at);
  const cancel = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("cancel_exam_registration", {
        _registration: reg.id,
      });
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: () => toast.error(c.error),
  });
  const a = reg.attempt;
  const start = canStart(reg);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-semibold">{c.yourSession}</h3>
        <p className="text-sm mt-1">{reg.label ?? fmtWhen(reg.opens_at, c)}</p>
        <p className="text-xs text-muted-foreground">
          {state === "open"
            ? c.windowState.open
            : left
              ? c.opensIn(left.d, left.h, left.m)
              : c.windowState[state]}
        </p>
      </div>

      {!isPaid(reg) && <PaymentBox reg={reg} c={c} />}

      {reg.payment_status === "verified" && (
        <p
          className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium"
          style={{ background: "rgba(15,107,79,0.10)", color: GREEN }}
        >
          <Receipt className="h-3.5 w-3.5" aria-hidden />
          {c.pay.confirmed} · {c.pay.receipt(reg.receipt_number ?? "")}
        </p>
      )}

      {a && a.status !== "in_progress" && (
        <p
          className="flex items-start gap-2 rounded-xl p-3 text-sm"
          style={{
            background:
              a.status === "passed"
                ? "rgba(15,107,79,0.10)"
                : "rgba(0,0,0,0.04)",
          }}
        >
          {a.status === "passed" ? (
            <CheckCircle2
              className="h-5 w-5 shrink-0"
              style={{ color: GREEN }}
              aria-hidden
            />
          ) : a.status === "failed" || a.status === "voided" ? (
            <XCircle
              className="h-5 w-5 shrink-0 text-muted-foreground"
              aria-hidden
            />
          ) : (
            <Clock
              className="h-5 w-5 shrink-0 text-muted-foreground"
              aria-hidden
            />
          )}
          {a.status === "passed"
            ? c.attempt.passed(Number(a.score_pct))
            : a.status === "failed"
              ? c.attempt.failed(Number(a.score_pct))
              : c.attempt[a.status]}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {start && (
          <Button
            asChild
            className="min-h-11 px-6 font-semibold"
            style={{ background: color, boxShadow: "0 4px 0 rgba(0,0,0,0.25)" }}
          >
            <Link to={`/exams/${reg.id}`}>
              <Play className="h-4 w-4 me-2" aria-hidden />
              {a ? c.resume : c.start}
            </Link>
          </Button>
        )}
        {state === "upcoming" && reg.payment_status !== "verified" && !a && (
          <Button
            variant="ghost"
            size="sm"
            disabled={cancel.isPending}
            onClick={() => window.confirm(c.cancelConfirm) && cancel.mutate()}
          >
            {c.cancel}
          </Button>
        )}
      </div>
    </div>
  );
}

function PaymentBox({ reg, c }: { reg: Registration; c: ExamCopy }) {
  const invalidate = useInvalidate();
  const [ref, setRef] = useState("");
  const { data: info } = useQuery({
    queryKey: ["exam-payment", reg.id],
    queryFn: async () =>
      ((await supabase.rpc("exam_payment_info", { _registration: reg.id }))
        .data ?? null) as Record<string, string | number | null> | null,
  });
  const send = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("submit_exam_payment", {
        _registration: reg.id,
        _reference: ref,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(c.pay.sent);
      setRef("");
      invalidate();
    },
    onError: () => toast.error(c.error),
  });
  if (reg.payment_status === "submitted") {
    return <p className="rounded-xl border p-3 text-sm">{c.pay.sent}</p>;
  }
  if (!info) return <Loader2 className="h-4 w-4 animate-spin" aria-hidden />;
  const rows: [string, unknown][] = [
    [c.pay.amount, mad(Number(info.amount_mad), c)],
    [c.pay.holder, info.account_holder],
    [c.pay.bank, info.bank_name],
    [c.pay.rib, info.rib],
    [c.pay.ref, info.reference],
  ];
  return (
    <div
      className="space-y-3 rounded-2xl border p-4 text-sm"
      style={{ background: "rgba(122,31,43,0.04)" }}
    >
      <p className="font-semibold">{c.pay.title}</p>
      {reg.payment_status === "rejected" && (
        <p className="text-destructive">{c.pay.rejected(reg.payment_note)}</p>
      )}
      <p className="text-muted-foreground">{c.pay.text}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {rows
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="font-medium break-all">{String(v)}</dd>
            </div>
          ))}
      </dl>
      <div className="flex gap-2">
        <Input
          aria-label={c.pay.yourRef}
          placeholder={c.pay.yourRef}
          value={ref}
          maxLength={200}
          onChange={(ev) => setRef(ev.target.value)}
        />
        <Button
          size="sm"
          className="min-h-9"
          onClick={() => send.mutate()}
          disabled={send.isPending || ref.trim().length < 3}
        >
          {c.pay.send}
        </Button>
      </div>
    </div>
  );
}

function CertificateCard({
  exam,
  c,
  color,
}: {
  exam: Exam;
  c: ExamCopy;
  color: string;
}) {
  const cert = exam.eligibility.certificate!;
  return (
    <div
      className="relative overflow-hidden rounded-2xl p-5 text-white"
      style={{ background: `linear-gradient(135deg, ${color}, #2b0a10)` }}
    >
      <Award
        className="absolute -end-4 -top-4 h-28 w-28 opacity-15"
        aria-hidden
      />
      <p className="text-xs uppercase tracking-widest text-white/75">
        {c.certificate}
      </p>
      <p className="mt-1 text-lg font-bold font-[Outfit]">
        {pick(exam, "title", c.lang) ?? exam.title}
      </p>
      <p className="mt-3 text-sm text-white/85">{c.certNumber(cert.number)}</p>
      {cert.expires_at && (
        <p className="text-xs text-white/70">
          {c.certExpires(fmtDay(cert.expires_at, c))}
        </p>
      )}
      <Button asChild size="sm" variant="secondary" className="mt-4">
        <Link to="/my-space">{c.viewCerts}</Link>
      </Button>
    </div>
  );
}
