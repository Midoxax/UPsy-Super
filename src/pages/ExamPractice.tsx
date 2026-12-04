// Practice mode for one exam: short sets from the practice pool, each answer
// marked at once, XP, a daily goal, a streak and levels.
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Flame,
  Loader2,
  Sparkles,
  Target,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Link, useParams } from "@/lib/router-compat";
import { cn } from "@/lib/utils";
import { pick } from "@/lib/exams/exams";
import {
  choose,
  localPrompt,
  type Answers,
  type Question,
} from "@/lib/exams/runner";
import {
  advance,
  goalPct,
  levelOf,
  masteryPct,
  summary,
  type Checked,
  type Item,
  type PracticeStats,
  type Result,
} from "@/lib/exams/practice";
import { usePracticeCopy, type PracticeCopy } from "@/lib/exams/practice-copy";

const MAROON = "#7a1f2b";
const GOLD = "#e3a008";
const FLAME = "#ea580c";
const GREEN = "#0f6b4f";
const RED = "#b42318";
const LETTERS = "ABCDEFGH";

type Exam = {
  id: string;
  title: string;
  title_ar: string | null;
  title_en: string | null;
  organizer: string;
};

export default function ExamPractice() {
  const c = usePracticeCopy();
  const qc = useQueryClient();
  const { examId = "" } = useParams<{ examId: string }>();

  const exam = useQuery({
    queryKey: ["practice-exam", examId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select("id, title, title_ar, title_en, organizer")
        .eq("id", examId)
        .maybeSingle();
      if (error) throw error;
      return data as Exam | null;
    },
  });
  const stats = useQuery({
    queryKey: ["practice-stats"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("practice_stats");
      if (error) throw error;
      return data as unknown as PracticeStats;
    },
  });

  const [queue, setQueue] = useState<Item[] | null>(null);
  const [total, setTotal] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [checked, setChecked] = useState<Checked | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [startXp, setStartXp] = useState(0);

  const title = exam.data
    ? (pick(exam.data as unknown as Record<string, unknown>, "title", c.lang) ??
      exam.data.title)
    : "";

  const begin = async () => {
    setBusy(true);
    setError(null);
    const { data, error: e } = await supabase.rpc("practice_next", {
      _exam: examId,
      _n: 10,
    });
    setBusy(false);
    if (e) return setError(c.error);
    const qs = (data ?? []) as unknown as Question[];
    setQueue(qs.map((q) => ({ q, retry: false })));
    setTotal(qs.length);
    setResults([]);
    setAnswers({});
    setChecked(null);
    setDone(false);
    setStartXp(stats.data?.today_xp ?? 0);
  };

  const current = queue?.[0];
  const chosen = current ? (answers[current.q.id] ?? []) : [];

  const check = async () => {
    if (!current || chosen.length === 0) return;
    setBusy(true);
    const { data, error: e } = await supabase.rpc("practice_answer", {
      _question: current.q.id,
      _choice: chosen,
    });
    setBusy(false);
    if (e) return setError(e.message.includes("slow down") ? c.slow : c.error);
    const r = data as unknown as Checked;
    setChecked(r);
    setResults((xs) => [
      ...xs,
      { id: current.q.id, correct: r.correct, xp: r.xp, retry: current.retry },
    ]);
  };

  const next = () => {
    if (!queue || !checked) return;
    const q = advance(queue, !checked.correct);
    setAnswers((a) => ({ ...a, [queue[0].q.id]: [] }));
    setChecked(null);
    setQueue(q);
    if (q.length === 0) {
      setDone(true);
      void qc.invalidateQueries({ queryKey: ["practice-stats"] });
    }
  };

  const firstTries = results.filter((r) => !r.retry).length;
  const progress = total ? Math.round((firstTries / total) * 100) : 0;
  const sessionXp = results.reduce((s, r) => s + r.xp, 0);
  const praise = useMemo(
    () => c.right[Math.floor(Math.random() * c.right.length)],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new word per answer
    [checked, c.right],
  );

  return (
    <div
      className="min-h-screen bg-[#f7f5f2]"
      dir={c.lang === "ar" ? "rtl" : "ltr"}
    >
      <SEOHead
        title={`${c.eyebrow} · ${title || "U.Psy"} | U.Psy`}
        path={`/exams/practice/${examId}`}
      />

      {/* Top bar: leave, progress, streak and XP */}
      <header className="sticky top-0 z-20 border-b bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <Link
            to="/exams"
            aria-label={c.close}
            className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground hover:bg-[#f1ece6]"
          >
            <X className="h-5 w-5" />
          </Link>
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-[#eee8e1]">
            <div
              className="h-3 rounded-full transition-all duration-500"
              style={{
                width: `${queue ? (done ? 100 : progress) : 0}%`,
                background: `linear-gradient(90deg, ${MAROON}, #a8323f)`,
              }}
            />
          </div>
          <span
            className="inline-flex items-center gap-1 text-sm font-bold tabular-nums"
            style={{ color: FLAME }}
          >
            <Flame
              className={cn(
                "h-5 w-5",
                stats.data?.played_today && "fill-current",
              )}
            />
            {stats.data?.streak ?? 0}
          </span>
          <span
            className="inline-flex items-center gap-1 text-sm font-bold tabular-nums"
            style={{ color: GOLD }}
          >
            <Zap className="h-5 w-5 fill-current" />
            {(stats.data?.xp ?? 0) + (done ? 0 : sessionXp)}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-40 pt-6">
        {error && (
          <p className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
            {error}
          </p>
        )}

        {!queue && (
          <Home
            c={c}
            title={title}
            stats={stats.data}
            examId={examId}
            busy={busy}
            onStart={() => void begin()}
            loading={stats.isLoading || exam.isLoading}
          />
        )}

        {queue && total === 0 && (
          <div className="rounded-3xl border bg-white p-8 text-center">
            <p className="mb-5 text-muted-foreground">{c.empty}</p>
            <Button variant="outline" asChild>
              <Link to="/exams">{c.backToExams}</Link>
            </Button>
          </div>
        )}

        {queue && current && !done && (
          <section>
            {current.retry && (
              <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                {c.again2}
              </p>
            )}
            {current.q.section && (
              <p
                className="mb-2 text-xs font-semibold uppercase tracking-wide"
                style={{ color: MAROON }}
              >
                {current.q.section}
              </p>
            )}
            <h1 className="mb-2 font-sans text-xl font-semibold leading-relaxed sm:text-2xl">
              {localPrompt(current.q, c.lang)}
            </h1>
            {current.q.kind === "multiple" && (
              <p className="mb-4 text-sm text-muted-foreground">{c.multiple}</p>
            )}
            <div className="mt-6 grid gap-3">
              {current.q.options.map((o, i) => {
                const on = chosen.includes(o.id);
                const isKey = checked?.correct_ids.includes(o.id);
                const tone = checked
                  ? isKey
                    ? GREEN
                    : on
                      ? RED
                      : null
                  : on
                    ? MAROON
                    : null;
                return (
                  <button
                    key={o.id}
                    type="button"
                    disabled={!!checked}
                    role={current.q.kind === "multiple" ? "checkbox" : "radio"}
                    aria-checked={on}
                    onClick={() =>
                      setAnswers((a) => choose(a, current.q, o.id))
                    }
                    className={cn(
                      "flex items-center gap-3 rounded-2xl border-2 border-b-4 bg-white p-4 text-start text-[15px] font-medium transition-all active:translate-y-0.5 active:border-b-2",
                      !tone && "border-[#e2dbd2] hover:bg-[#faf8f5]",
                      checked && !tone && "opacity-60",
                    )}
                    style={
                      tone
                        ? {
                            borderColor: tone,
                            background: `${tone}10`,
                            color: tone,
                          }
                        : undefined
                    }
                  >
                    <span
                      className={cn(
                        "grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 text-sm font-bold",
                        !tone && "border-[#e2dbd2] text-[#6b625a]",
                      )}
                      style={tone ? { borderColor: tone } : undefined}
                    >
                      {checked && isKey ? (
                        <Check className="h-4 w-4" />
                      ) : checked && on ? (
                        <X className="h-4 w-4" />
                      ) : (
                        LETTERS[i]
                      )}
                    </span>
                    <span
                      className="text-[#2b2622]"
                      style={tone ? { color: tone } : undefined}
                    >
                      {o.text}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {done && (
          <Done
            c={c}
            res={summary(results)}
            stats={stats.data}
            startXp={startXp}
            onAgain={() => void begin()}
            busy={busy}
          />
        )}
      </main>

      {/* Bottom bar: check, then feedback */}
      {queue && current && !done && (
        <footer
          className={cn(
            "fixed inset-x-0 bottom-0 z-20 border-t-2 transition-colors",
            !checked && "bg-white",
          )}
          style={
            checked
              ? {
                  background: checked.correct ? "#e8f5ee" : "#fdecea",
                  borderColor: checked.correct ? "#bfe3cf" : "#f6c9c4",
                }
              : undefined
          }
        >
          <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center">
            {checked && (
              <div className="flex-1" aria-live="polite">
                <p
                  className="inline-flex items-center gap-2 text-lg font-bold"
                  style={{ color: checked.correct ? GREEN : RED }}
                >
                  {checked.correct ? (
                    <Sparkles className="h-5 w-5" />
                  ) : (
                    <X className="h-5 w-5" />
                  )}
                  {checked.correct ? praise : c.wrong}
                  {checked.xp > 0 && (
                    <span className="text-sm" style={{ color: GOLD }}>
                      +{checked.xp} XP
                    </span>
                  )}
                </p>
                {!checked.correct && (
                  <p className="text-sm" style={{ color: RED }}>
                    {c.answerWas}{" "}
                    {current.q.options
                      .filter((o) => checked.correct_ids.includes(o.id))
                      .map((o) => o.text)
                      .join(" · ")}
                    {!current.retry && (
                      <span className="block text-xs opacity-80">
                        {c.retry}
                      </span>
                    )}
                  </p>
                )}
                {checked.explanation && (
                  <p className="mt-1 text-sm text-[#3b3530]">
                    {checked.explanation}
                  </p>
                )}
              </div>
            )}
            {!checked && <div className="flex-1" />}
            <Button
              size="lg"
              disabled={busy || (!checked && chosen.length === 0)}
              onClick={() => (checked ? next() : void check())}
              className="min-w-40 rounded-2xl border-b-4 text-base font-bold"
              style={{
                color: "#fff",
                background: checked ? (checked.correct ? GREEN : RED) : MAROON,
                borderColor: "rgba(0,0,0,0.2)",
              }}
            >
              {busy && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
              {checked ? c.continue : c.check}
            </Button>
          </div>
        </footer>
      )}
    </div>
  );
}

function Ring({
  pct,
  color,
  children,
}: {
  pct: number;
  color: string;
  children: React.ReactNode;
}) {
  const r = 34;
  const len = 2 * Math.PI * r;
  return (
    <div className="relative h-24 w-24">
      <svg viewBox="0 0 80 80" className="h-24 w-24 -rotate-90">
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke="#eee8e1"
          strokeWidth="7"
        />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={len}
          strokeDashoffset={len * (1 - pct / 100)}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        {children}
      </div>
    </div>
  );
}

function Home({
  c,
  title,
  stats,
  examId,
  busy,
  onStart,
  loading,
}: {
  c: PracticeCopy;
  title: string;
  stats?: PracticeStats;
  examId: string;
  busy: boolean;
  onStart: () => void;
  loading: boolean;
}) {
  const lv = levelOf(stats?.xp ?? 0);
  const m = stats?.exams[examId];
  const goal = goalPct(stats?.today_xp ?? 0, stats?.goal ?? 50);
  return (
    <section>
      <p
        className="text-xs font-semibold uppercase tracking-[0.18em]"
        style={{ color: MAROON }}
      >
        {c.eyebrow}
      </p>
      <h1 className="mb-2 font-serif text-2xl font-semibold sm:text-3xl">
        {title || "…"}
      </h1>
      <p className="mb-6 text-[15px] leading-relaxed text-muted-foreground">
        {c.lead}
      </p>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-4 rounded-3xl border bg-white p-4">
          <Ring pct={lv.pct} color={MAROON}>
            <span>
              <span
                className="block text-2xl font-bold leading-none"
                style={{ color: MAROON }}
              >
                {lv.level}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {c.levelNames[Math.min(lv.level, c.levelNames.length) - 1]}
              </span>
            </span>
          </Ring>
          <div className="text-sm">
            <p className="font-semibold">{c.level(lv.level)}</p>
            <p className="text-muted-foreground">
              {c.toNext(lv.span - lv.into)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-3xl border bg-white p-4">
          <Ring pct={goal} color={GOLD}>
            <Target className="h-7 w-7" style={{ color: GOLD }} />
          </Ring>
          <div className="text-sm">
            <p className="font-semibold">{c.goal}</p>
            <p className="tabular-nums text-muted-foreground">
              {c.goalOf(stats?.today_xp ?? 0, stats?.goal ?? 50)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-3xl border bg-white p-4">
          <div
            className="grid h-24 w-24 place-items-center rounded-full"
            style={{ background: "#fff1e6" }}
          >
            <span className="text-center">
              <Flame
                className={cn(
                  "mx-auto h-8 w-8",
                  stats?.played_today && "fill-current",
                )}
                style={{ color: FLAME }}
              />
              <span className="text-sm font-bold" style={{ color: FLAME }}>
                {stats?.streak ?? 0}
              </span>
            </span>
          </div>
          <div className="text-sm">
            <p className="font-semibold">
              {c.streakLabel} · {c.streak(stats?.streak ?? 0)}
            </p>
            <p className="text-muted-foreground">
              {c.streakHint(!!stats?.played_today)}
            </p>
          </div>
        </div>
      </div>

      {m && m.pool > 0 && (
        <div className="mb-6 rounded-3xl border bg-white p-5">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-semibold">{c.mastery}</span>
            <span className="tabular-nums text-muted-foreground">
              {c.masteryOf(m.mastered, m.pool)}
            </span>
          </div>
          <div className="h-3 rounded-full bg-[#eee8e1]">
            <div
              className="h-3 rounded-full transition-all"
              style={{ width: `${masteryPct(m)}%`, background: GREEN }}
            />
          </div>
        </div>
      )}

      <Button
        size="lg"
        disabled={busy || loading}
        onClick={onStart}
        className="h-14 w-full rounded-2xl border-b-4 text-base font-bold sm:w-auto sm:px-10"
        style={{
          color: "#fff",
          background: MAROON,
          borderColor: "rgba(0,0,0,0.25)",
        }}
      >
        {busy && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
        {c.start}
      </Button>
    </section>
  );
}

function Done({
  c,
  res,
  stats,
  startXp,
  onAgain,
  busy,
}: {
  c: PracticeCopy;
  res: ReturnType<typeof summary>;
  stats?: PracticeStats;
  startXp: number;
  onAgain: () => void;
  busy: boolean;
}) {
  const goal = stats?.goal ?? 50;
  const reached = startXp < goal && startXp + res.xp >= goal;
  return (
    <section className="py-6 text-center">
      <div
        className="mx-auto mb-5 grid h-24 w-24 animate-in zoom-in place-items-center rounded-full"
        style={{ background: res.perfect ? "#fff6dc" : "#f3ebe3" }}
      >
        <Trophy
          className="h-12 w-12"
          style={{ color: res.perfect ? GOLD : MAROON }}
        />
      </div>
      <h1 className="mb-6 font-serif text-3xl font-semibold">
        {c.doneTitle(res.perfect)}
      </h1>
      <div className="mx-auto mb-6 grid max-w-md grid-cols-2 gap-3">
        <div className="rounded-2xl border-2 p-4" style={{ borderColor: GOLD }}>
          <p className="text-xs font-bold uppercase" style={{ color: GOLD }}>
            XP
          </p>
          <p
            className="text-2xl font-bold tabular-nums"
            style={{ color: GOLD }}
          >
            {c.doneXp(res.xp)}
          </p>
        </div>
        <div
          className="rounded-2xl border-2 p-4"
          style={{ borderColor: GREEN }}
        >
          <p className="text-xs font-bold uppercase" style={{ color: GREEN }}>
            %
          </p>
          <p
            className="text-2xl font-bold tabular-nums"
            style={{ color: GREEN }}
          >
            {res.accuracy} %
          </p>
        </div>
      </div>
      <p className="mb-2 text-sm text-muted-foreground">
        {c.accuracy(res.accuracy)}
      </p>
      {reached && (
        <p className="mb-2 font-semibold" style={{ color: GOLD }}>
          {c.goalReached}
        </p>
      )}
      {stats && (
        <p
          className="mb-8 inline-flex items-center gap-1.5 font-semibold"
          style={{ color: FLAME }}
        >
          <Flame className="h-4 w-4 fill-current" /> {c.streak(stats.streak)}
        </p>
      )}
      <div className="flex flex-col justify-center gap-2 sm:flex-row">
        <Button variant="outline" size="lg" asChild className="rounded-2xl">
          <Link to="/exams">{c.backToExams}</Link>
        </Button>
        <Button
          size="lg"
          onClick={onAgain}
          disabled={busy}
          className="rounded-2xl border-b-4 font-bold"
          style={{
            color: "#fff",
            background: MAROON,
            borderColor: "rgba(0,0,0,0.25)",
          }}
        >
          {c.again}
        </Button>
      </div>
    </section>
  );
}
