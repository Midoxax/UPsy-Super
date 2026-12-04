import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Radio,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";
import { Link } from "@/lib/router-compat";
import { cn } from "@/lib/utils";
import {
  formatQuestion,
  fromLocalInput,
  parseQuestions,
  publishBlockers,
  slugify,
} from "@/lib/exams/admin";

type ExamRow = Tables<"exams">;
type WindowRow = Tables<"exam_windows">;
type QuestionRow = Tables<"exam_questions">;

const PROFILES = [
  "psychologist",
  "coach",
  "athlete",
  "organization",
  "user",
  "league",
] as const;
const fail = (e: unknown) =>
  toast.error(e instanceof Error ? e.message : "That didn't work.");

export default function AdminExams() {
  const qc = useQueryClient();
  const exams = useQuery({
    queryKey: ["admin-exams"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exams")
        .select("*")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    if (!selected && exams.data?.length) setSelected(exams.data[0].id);
  }, [exams.data, selected]);

  const create = useMutation({
    mutationFn: async () => {
      const n = (exams.data?.length ?? 0) + 1;
      const { data, error } = await supabase
        .from("exams")
        .insert({
          slug: `nouvel-examen-${Date.now().toString(36)}`,
          title: `Nouvel examen ${n}`,
        })
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ["admin-exams"] });
      setSelected(id);
    },
    onError: fail,
  });

  const exam = exams.data?.find((e) => e.id === selected) ?? null;

  return (
    <section className="section-spacing">
      <div className="container-custom max-w-6xl">
        <header className="flex flex-wrap items-end justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold font-[Outfit]">
              Exams
            </h1>
            <p className="text-sm text-muted-foreground">
              Certification exams, sessions, question bank and candidates.
              Payments to verify also appear in the Inbox.
            </p>
          </div>
          <Button onClick={() => create.mutate()} disabled={create.isPending}>
            <Plus className="h-4 w-4 me-1" /> New exam
          </Button>
        </header>

        {exams.isLoading ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <div className="grid md:grid-cols-[240px_1fr] gap-6">
            <nav aria-label="Exams" className="space-y-1">
              {exams.data?.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No exam yet. Create the first one.
                </p>
              )}
              {exams.data?.map((e) => (
                <button
                  key={e.id}
                  onClick={() => setSelected(e.id)}
                  className={cn(
                    "w-full text-start rounded-xl border px-3 py-2 text-sm transition-colors",
                    e.id === selected
                      ? "border-foreground bg-muted"
                      : "hover:bg-muted/60",
                  )}
                >
                  <span className="font-medium line-clamp-2">{e.title}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    {e.is_published ? (
                      <Eye className="h-3 w-3" />
                    ) : (
                      <EyeOff className="h-3 w-3" />
                    )}
                    {e.is_published ? "Published" : "Draft"} ·{" "}
                    {e.organizer === "lsspm" ? "LSSPM" : "U.Psy"}
                  </span>
                </button>
              ))}
            </nav>
            {exam && (
              <Tabs defaultValue="settings" key={exam.id}>
                <TabsList>
                  <TabsTrigger value="settings">Settings</TabsTrigger>
                  <TabsTrigger value="sessions">Sessions</TabsTrigger>
                  <TabsTrigger value="questions">Questions</TabsTrigger>
                </TabsList>
                <TabsContent value="settings">
                  <ExamSettings exam={exam} />
                </TabsContent>
                <TabsContent value="sessions">
                  <ExamSessions exam={exam} />
                </TabsContent>
                <TabsContent value="questions">
                  <QuestionBank exam={exam} />
                </TabsContent>
              </Tabs>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function Field(props: {
  label: string;
  children: React.ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", props.className)}>
      <Label className="text-xs">{props.label}</Label>
      {props.children}
      {props.hint && (
        <p className="text-xs text-muted-foreground">{props.hint}</p>
      )}
    </div>
  );
}

const num = (v: string) => (v === "" ? null : Number(v));

function ExamSettings({ exam }: { exam: ExamRow }) {
  const qc = useQueryClient();
  const [f, setF] = useState<ExamRow>(exam);
  useEffect(() => setF(exam), [exam]);
  const set = <K extends keyof ExamRow>(k: K, v: ExamRow[K]) =>
    setF((x) => ({ ...x, [k]: v }));

  const trainings = useQuery({
    queryKey: ["admin-trainings-min"],
    queryFn: async () =>
      (
        await supabase
          .from("trainings")
          .select("id, title, slug")
          .order("title")
      ).data ?? [],
  });
  const bank = useQuery({
    queryKey: ["exam-bank", exam.id],
    queryFn: async () =>
      (await supabase.rpc("exam_bank_size", { _exam: exam.id })).data ?? 0,
  });
  const windows = useQuery({
    queryKey: ["exam-windows", exam.id],
    queryFn: async () =>
      (
        await supabase
          .from("exam_windows")
          .select("*")
          .eq("exam_id", exam.id)
          .order("opens_at")
      ).data ?? [],
  });
  const blockers = publishBlockers({
    title: f.title,
    question_count: f.question_count,
    bankSize: Number(bank.data ?? 0),
    windows: windows.data?.length ?? 0,
  });

  const save = useMutation({
    mutationFn: async (patch?: Partial<ExamRow>) => {
      const row = { ...f, ...patch };
      const { id, created_at: _c, updated_at: _u, ...rest } = row;
      const { error } = await supabase
        .from("exams")
        .update(rest as TablesInsert<"exams">)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Saved");
      qc.invalidateQueries({ queryKey: ["admin-exams"] });
    },
    onError: fail,
  });

  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("exams").delete().eq("id", exam.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-exams"] }),
    onError: fail,
  });

  const toggleProfile = (p: string) =>
    set(
      "profiles_allowed",
      f.profiles_allowed.includes(p)
        ? f.profiles_allowed.filter((x) => x !== p)
        : [...f.profiles_allowed, p],
    );

  return (
    <form
      className="space-y-6 pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(undefined);
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4">
        <div className="text-sm">
          <p className="font-semibold">
            {f.is_published ? "Published" : "Draft"}
          </p>
          <p className="text-muted-foreground">
            {blockers.length === 0
              ? "Ready: candidates can see and register."
              : `Before publishing: ${blockers
                  .map((b) =>
                    b === "questions"
                      ? `${bank.data ?? 0}/${f.question_count} active questions`
                      : b === "window"
                        ? "add a session"
                        : "a title",
                  )
                  .join(" · ")}`}
          </p>
        </div>
        <Switch
          checked={f.is_published}
          disabled={!f.is_published && blockers.length > 0}
          onCheckedChange={(v) => {
            set("is_published", v);
            save.mutate({ is_published: v });
          }}
          aria-label="Published"
        />
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Title (FR)" className="sm:col-span-2">
          <Input
            value={f.title}
            onChange={(e) => set("title", e.target.value)}
            onBlur={() =>
              f.slug.startsWith("nouvel-examen-") &&
              set("slug", slugify(f.title))
            }
            required
          />
        </Field>
        <Field label="Title (AR)">
          <Input
            dir="rtl"
            value={f.title_ar ?? ""}
            onChange={(e) => set("title_ar", e.target.value || null)}
          />
        </Field>
        <Field label="Title (EN)">
          <Input
            value={f.title_en ?? ""}
            onChange={(e) => set("title_en", e.target.value || null)}
          />
        </Field>
        <Field label="Address (slug)">
          <Input
            value={f.slug}
            onChange={(e) => set("slug", slugify(e.target.value))}
            required
          />
        </Field>
        <Field label="Organiser">
          <select
            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
            value={f.organizer}
            onChange={(e) => set("organizer", e.target.value)}
          >
            <option value="upsy">U.Psy</option>
            <option value="lsspm">LSSPM × U.Psy</option>
          </select>
        </Field>
        <Field label="Description (FR)" className="sm:col-span-2">
          <Textarea
            rows={3}
            value={f.description ?? ""}
            onChange={(e) => set("description", e.target.value || null)}
          />
        </Field>
        <Field
          label="Assessment criteria (FR)"
          className="sm:col-span-2"
          hint="Shown to candidates before they register: what is assessed, how, and what passing means."
        >
          <Textarea
            rows={4}
            value={f.criteria ?? ""}
            onChange={(e) => set("criteria", e.target.value || null)}
          />
        </Field>
        <Field label="Criteria (AR)">
          <Textarea
            dir="rtl"
            rows={3}
            value={f.criteria_ar ?? ""}
            onChange={(e) => set("criteria_ar", e.target.value || null)}
          />
        </Field>
        <Field label="Criteria (EN)">
          <Textarea
            rows={3}
            value={f.criteria_en ?? ""}
            onChange={(e) => set("criteria_en", e.target.value || null)}
          />
        </Field>
      </div>

      <fieldset className="space-y-3 rounded-2xl border p-4">
        <legend className="px-1 text-sm font-semibold">Who may sit it</legend>
        <div className="flex flex-wrap gap-2">
          {PROFILES.map((p) => (
            <button
              type="button"
              key={p}
              onClick={() => toggleProfile(p)}
              aria-pressed={f.profiles_allowed.includes(p)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm",
                f.profiles_allowed.includes(p) &&
                  "border-foreground bg-foreground text-background",
              )}
            >
              {p}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          {f.profiles_allowed.length === 0
            ? "Any signed-in account."
            : "Only accounts with one of these roles."}
        </p>
        <label className="flex items-center gap-2 text-sm">
          <Switch
            checked={f.league_members_only}
            onCheckedChange={(v) => set("league_members_only", v)}
          />
          Active League members only
        </label>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Linked training">
            <select
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={f.training_id ?? ""}
              onChange={(e) => {
                set("training_id", e.target.value || null);
                if (!e.target.value) set("training_rule", "none");
              }}
            >
              <option value="">None</option>
              {trainings.data?.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Training rule">
            <select
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={f.training_rule}
              disabled={!f.training_id}
              onChange={(e) => set("training_rule", e.target.value)}
            >
              <option value="none">Not required</option>
              <option value="enrolled">Must be enrolled</option>
              <option value="completed">Must have completed it</option>
            </select>
          </Field>
        </div>
      </fieldset>

      <fieldset className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-2xl border p-4">
        <legend className="px-1 text-sm font-semibold">Format and fees</legend>
        <Field label="Questions drawn">
          <Input
            type="number"
            min={1}
            max={300}
            value={f.question_count}
            onChange={(e) => set("question_count", Number(e.target.value))}
          />
        </Field>
        <Field label="Duration (min)">
          <Input
            type="number"
            min={5}
            max={480}
            value={f.duration_minutes}
            onChange={(e) => set("duration_minutes", Number(e.target.value))}
          />
        </Field>
        <Field label="Pass mark (%)">
          <Input
            type="number"
            min={1}
            max={100}
            step="0.5"
            value={f.pass_mark_pct}
            onChange={(e) => set("pass_mark_pct", Number(e.target.value))}
          />
        </Field>
        <Field label="Attempts">
          <Input
            type="number"
            min={1}
            max={10}
            value={f.max_attempts}
            onChange={(e) => set("max_attempts", Number(e.target.value))}
          />
        </Field>
        <Field label="Fee (MAD)">
          <Input
            type="number"
            min={0}
            value={f.price_mad}
            onChange={(e) => set("price_mad", Number(e.target.value))}
          />
        </Field>
        <Field label="Member fee (MAD)">
          <Input
            type="number"
            min={0}
            value={f.member_price_mad ?? ""}
            onChange={(e) => set("member_price_mad", num(e.target.value))}
          />
        </Field>
        <Field label="Valid (months)">
          <Input
            type="number"
            min={1}
            max={120}
            value={f.validity_months ?? ""}
            onChange={(e) => set("validity_months", num(e.target.value))}
          />
        </Field>
        <Field label="CPD hours">
          <Input
            type="number"
            min={0.5}
            step="0.5"
            value={f.cpd_hours ?? ""}
            onChange={(e) => set("cpd_hours", num(e.target.value))}
          />
        </Field>
        <Field label="Level">
          <select
            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
            value={f.level}
            onChange={(e) => set("level", e.target.value)}
          >
            <option value="foundation">Foundation</option>
            <option value="professional">Professional</option>
            <option value="expert">Expert</option>
          </select>
        </Field>
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Loader2 className="h-4 w-4 me-1 animate-spin" />}{" "}
          Save
        </Button>
        {!exam.is_published && (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive"
            onClick={() =>
              window.confirm(
                "Delete this draft exam, its sessions and questions?",
              ) && remove.mutate()
            }
          >
            <Trash2 className="h-4 w-4 me-1" /> Delete draft
          </Button>
        )}
      </div>
    </form>
  );
}

function ExamSessions({ exam }: { exam: ExamRow }) {
  const qc = useQueryClient();
  const key = ["exam-windows", exam.id];
  const windows = useQuery({
    queryKey: key,
    queryFn: async () =>
      (
        await supabase
          .from("exam_windows")
          .select("*")
          .eq("exam_id", exam.id)
          .order("opens_at")
      ).data ?? [],
  });
  const [draft, setDraft] = useState({
    label: "",
    opens: "",
    closes: "",
    regCloses: "",
    capacity: "",
  });
  const [roster, setRoster] = useState<string | null>(null);

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("exam_windows").insert({
        exam_id: exam.id,
        label: draft.label || null,
        opens_at: fromLocalInput(draft.opens)!,
        closes_at: fromLocalInput(draft.closes)!,
        registration_closes_at: fromLocalInput(draft.regCloses),
        capacity: draft.capacity ? Number(draft.capacity) : null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setDraft({
        label: "",
        opens: "",
        closes: "",
        regCloses: "",
        capacity: "",
      });
      qc.invalidateQueries({ queryKey: key });
    },
    onError: fail,
  });
  const toggle = useMutation({
    mutationFn: async (w: WindowRow) => {
      const { error } = await supabase
        .from("exam_windows")
        .update({ is_published: !w.is_published })
        .eq("id", w.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    onError: fail,
  });
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString("fr-FR", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  const valid = draft.opens && draft.closes && draft.closes > draft.opens;

  return (
    <div className="space-y-6 pt-4">
      <ul className="space-y-2">
        {windows.data?.length === 0 && (
          <p className="text-sm text-muted-foreground">No session yet.</p>
        )}
        {windows.data?.map((w) => (
          <li key={w.id} className="rounded-2xl border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm">
                <p className="font-semibold">{w.label ?? fmt(w.opens_at)}</p>
                <p className="text-muted-foreground">
                  {fmt(w.opens_at)} → {fmt(w.closes_at)}
                  {w.capacity ? ` · ${w.capacity} seats` : ""}
                  {!w.is_published && " · hidden"}
                </p>
              </div>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setRoster(roster === w.id ? null : w.id)}
                >
                  <Users className="h-4 w-4 me-1" /> Candidates
                </Button>
                <Button size="sm" variant="outline" asChild>
                  <Link to={`/admin/exams/room/${w.id}`}>
                    <Radio className="h-4 w-4 me-1" /> Live room
                  </Link>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => toggle.mutate(w)}
                  aria-label={w.is_published ? "Hide" : "Show"}
                >
                  {w.is_published ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
            {roster === w.id && <Roster windowId={w.id} />}
          </li>
        ))}
      </ul>

      <form
        className="grid sm:grid-cols-2 gap-3 rounded-2xl border p-4"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate();
        }}
      >
        <p className="sm:col-span-2 text-sm font-semibold">Add a session</p>
        <Field label="Label (optional)" className="sm:col-span-2">
          <Input
            value={draft.label}
            placeholder="Session de printemps"
            onChange={(e) => setDraft({ ...draft, label: e.target.value })}
          />
        </Field>
        <Field label="Opens">
          <Input
            type="datetime-local"
            value={draft.opens}
            onChange={(e) => setDraft({ ...draft, opens: e.target.value })}
            required
          />
        </Field>
        <Field label="Closes">
          <Input
            type="datetime-local"
            value={draft.closes}
            onChange={(e) => setDraft({ ...draft, closes: e.target.value })}
            required
          />
        </Field>
        <Field
          label="Registration closes"
          hint="Default: when the session opens."
        >
          <Input
            type="datetime-local"
            value={draft.regCloses}
            onChange={(e) => setDraft({ ...draft, regCloses: e.target.value })}
          />
        </Field>
        <Field label="Seats (optional)">
          <Input
            type="number"
            min={1}
            value={draft.capacity}
            onChange={(e) => setDraft({ ...draft, capacity: e.target.value })}
          />
        </Field>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={!valid || add.isPending}>
            <Plus className="h-4 w-4 me-1" /> Add session
          </Button>
        </div>
      </form>
      <p className="text-xs text-muted-foreground">
        Times are in your browser's time zone (
        {Intl.DateTimeFormat().resolvedOptions().timeZone}).
      </p>
    </div>
  );
}

function Roster({ windowId }: { windowId: string }) {
  const qc = useQueryClient();
  const key = ["exam-roster", windowId];
  const roster = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("exam_window_roster", {
        _window: windowId,
      });
      if (error) throw error;
      return data ?? [];
    },
  });
  const verify = useMutation({
    mutationFn: async (v: { id: string; ok: boolean }) => {
      const note = v.ok
        ? undefined
        : (window.prompt("Reason sent to the candidate") ?? "");
      if (!v.ok && (note ?? "").trim().length < 3)
        throw new Error("A reason is required.");
      const { error } = await supabase.rpc("verify_exam_payment", {
        _registration: v.id,
        _ok: v.ok,
        _note: note,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ["inbox"] });
    },
    onError: fail,
  });
  if (roster.isLoading)
    return <Loader2 className="mt-3 h-4 w-4 animate-spin" />;
  if (!roster.data?.length)
    return (
      <p className="mt-3 text-sm text-muted-foreground">No candidate yet.</p>
    );
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr className="text-start">
            <th className="py-1 text-start font-medium">Candidate</th>
            <th className="py-1 text-start font-medium">Payment</th>
            <th className="py-1 text-start font-medium">Attempt</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {roster.data.map((r) => (
            <tr key={r.registration_id} className="border-t">
              <td className="py-2">
                <p className="font-medium">{r.full_name ?? "—"}</p>
                <p className="text-xs text-muted-foreground">{r.email}</p>
              </td>
              <td className="py-2">
                {r.payment_status}
                {r.amount_mad > 0 && ` · ${r.amount_mad} MAD`}
                {r.payer_reference && (
                  <span className="block text-xs text-muted-foreground">
                    {r.payer_reference}
                  </span>
                )}
                {r.receipt_number && (
                  <span className="block text-xs text-muted-foreground">
                    {r.receipt_number}
                  </span>
                )}
              </td>
              <td className="py-2">
                {r.attempt_status ?? "—"}
                {r.score_pct != null && ` · ${r.score_pct}%`}
              </td>
              <td className="py-2 text-end whitespace-nowrap">
                {(r.payment_status === "submitted" ||
                  r.payment_status === "pending") && (
                  <>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        verify.mutate({ id: r.registration_id, ok: true })
                      }
                      aria-label="Confirm payment"
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        verify.mutate({ id: r.registration_id, ok: false })
                      }
                      aria-label="Reject payment"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function QuestionBank({ exam }: { exam: ExamRow }) {
  const qc = useQueryClient();
  const key = ["exam-questions", exam.id];
  const questions = useQuery({
    queryKey: key,
    queryFn: async () =>
      (
        await supabase
          .from("exam_questions")
          .select("*")
          .eq("exam_id", exam.id)
          .order("created_at")
      ).data ?? [],
  });
  const [text, setText] = useState("");
  // Exam questions are drawn for the certification; practice questions are
  // served in practice mode only. The two never mix.
  const [pool, setPool] = useState<"exam" | "practice">("exam");
  const parsed = useMemo(() => parseQuestions(text), [text]);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(
    null,
  );
  const refresh = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ["exam-bank", exam.id] });
  };

  const add = useMutation({
    mutationFn: async () => {
      const rows = parsed.questions.map((q) => ({
        ...q,
        exam_id: exam.id,
        pool,
      }));
      const { error } = await supabase.from("exam_questions").insert(rows);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(`${parsed.questions.length} question(s) added`);
      setText("");
      refresh();
    },
    onError: fail,
  });
  const update = useMutation({
    mutationFn: async (v: { id: string; patch: Partial<QuestionRow> }) => {
      const { error } = await supabase
        .from("exam_questions")
        .update(v.patch)
        .eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: () => {
      setEditing(null);
      refresh();
    },
    onError: fail,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("exam_questions")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: fail,
  });

  const active =
    questions.data?.filter((q) => q.is_active && q.pool === "exam").length ?? 0;
  const practice =
    questions.data?.filter((q) => q.is_active && q.pool === "practice")
      .length ?? 0;
  const saveEdit = () => {
    if (!editing) return;
    const { questions: qs, errors } = parseQuestions(editing.text);
    if (errors.length || qs.length !== 1)
      return toast.error(errors[0] ?? "One question per edit.");
    update.mutate({ id: editing.id, patch: qs[0] });
  };

  return (
    <div className="space-y-6 pt-4">
      <p className="text-sm">
        <span className="font-semibold">{active}</span> active question(s); each
        attempt draws{" "}
        <span className="font-semibold">{exam.question_count}</span> at random.{" "}
        <span className="font-semibold">{practice}</span> practice question(s).
        {active < exam.question_count && (
          <span className="text-destructive">
            {" "}
            Add {exam.question_count - active} more before publishing.
          </span>
        )}
      </p>

      <div className="space-y-2 rounded-2xl border p-4">
        <Label htmlFor="bulk-questions" className="font-semibold">
          Add questions
        </Label>
        <div className="flex gap-1" role="radiogroup" aria-label="Pool">
          {(["exam", "practice"] as const).map((p) => (
            <Button
              key={p}
              type="button"
              size="sm"
              variant={pool === p ? "default" : "outline"}
              role="radio"
              aria-checked={pool === p}
              onClick={() => setPool(p)}
            >
              {p === "exam" ? "Exam bank" : "Practice (shown with answers)"}
            </Button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          One question per block, a blank line between blocks. Start with{" "}
          <code>[Section]</code> if you like, mark right options with{" "}
          <code>*</code>, wrong ones with <code>-</code>, and add an explanation
          with <code>&gt;</code>.
        </p>
        <Textarea
          id="bulk-questions"
          rows={10}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="font-mono text-sm"
          placeholder={
            "[Éthique] Le secret professionnel s'applique :\n- seulement en cabinet\n* à toute information confiée\n> Code de déontologie, art. 7."
          }
        />
        {text.trim() && (
          <div className="text-xs space-y-1">
            <p>{parsed.questions.length} question(s) ready.</p>
            {parsed.errors.map((e) => (
              <p key={e} className="text-destructive">
                {e}
              </p>
            ))}
          </div>
        )}
        <Button
          onClick={() => add.mutate()}
          disabled={
            !parsed.questions.length ||
            parsed.errors.length > 0 ||
            add.isPending
          }
        >
          <Plus className="h-4 w-4 me-1" /> Add {parsed.questions.length || ""}{" "}
          question(s)
        </Button>
      </div>

      <ol className="space-y-2">
        {questions.data?.map((q, i) => {
          const opts = (q.options as { id: string; text: string }[]) ?? [];
          return (
            <li
              key={q.id}
              className={cn(
                "rounded-2xl border p-3 text-sm",
                !q.is_active && "opacity-60",
              )}
            >
              {editing?.id === q.id ? (
                <div className="space-y-2">
                  <Textarea
                    rows={6}
                    className="font-mono text-sm"
                    value={editing.text}
                    onChange={(e) =>
                      setEditing({ id: q.id, text: e.target.value })
                    }
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={saveEdit}
                      disabled={update.isPending}
                    >
                      Save
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditing(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <p>
                      <span className="text-muted-foreground me-1">
                        {i + 1}.
                      </span>
                      {q.pool === "practice" && (
                        <span className="me-1 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">
                          practice
                        </span>
                      )}
                      {q.section && (
                        <span className="me-1 rounded bg-muted px-1.5 py-0.5 text-xs">
                          {q.section}
                        </span>
                      )}
                      {q.prompt}
                      <span className="ms-1 text-xs text-muted-foreground">
                        ({q.kind})
                      </span>
                    </p>
                    <div className="flex shrink-0 items-center gap-1">
                      <Switch
                        checked={q.is_active}
                        onCheckedChange={(v) =>
                          update.mutate({ id: q.id, patch: { is_active: v } })
                        }
                        aria-label="Active"
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setEditing({
                            id: q.id,
                            text: formatQuestion({ ...q, options: opts }),
                          })
                        }
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label="Delete"
                        onClick={() =>
                          window.confirm("Delete this question?") &&
                          remove.mutate(q.id)
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <ul className="mt-1.5 space-y-0.5 ps-5">
                    {opts.map((o) => (
                      <li
                        key={o.id}
                        className={cn(
                          q.correct.includes(o.id) &&
                            "font-medium text-emerald-700 dark:text-emerald-400",
                        )}
                      >
                        {q.correct.includes(o.id) ? "✓ " : "· "}
                        {o.text}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
