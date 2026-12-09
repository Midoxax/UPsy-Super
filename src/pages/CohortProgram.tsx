import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileText,
  Link2,
  Mail,
  MapPin,
  QrCode,
  Trash2,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import SEOHead from "@/components/SEOHead";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import {
  casablancaToIso,
  checkinOpen,
  checkinPath,
  cohortDb,
  joinUrl,
  rpc,
  sendAccessLink,
  type AttendanceRow,
  type CohortMode,
  type CohortProgram as Program,
  type CohortRole,
  type CohortSession,
  type Material,
  type MyProgram,
  type Note,
  type RosterRow,
  type SummaryRow,
} from "@/lib/cohorts";
import { formatDay, formatSlot, useCohortCopy } from "@/lib/cohortsCopy";
import { addLocalePrefix } from "@/lib/i18n/utils";
import { Link, useParams } from "@/lib/router-compat";
import { Field } from "@/pages/CohortPrograms";

type Viewer = CohortRole | "manager";

/**
 * /learn/programmes/$id: one group training. Participants see the schedule
 * with join links, sign in their attendance, read materials and notes.
 * Trainers also show the rotating QR, tick attendance by hand, add
 * materials and post notes. Coordinators (and admins / the League for its
 * own trainings) also schedule sessions and add people.
 */
export default function CohortProgram() {
  const { id } = useParams<{ id: string }>();
  const { t, locale } = useCohortCopy();
  const { user } = useAuth();

  const mine = useQuery({
    queryKey: ["cohort-my-programs", user?.id],
    enabled: !!user,
    queryFn: () => rpc<MyProgram[]>("cohort_my_programs"),
  });
  const viewer = mine.data?.find((p) => p.id === id)?.role as
    Viewer | undefined;
  const staff =
    viewer === "trainer" || viewer === "coordinator" || viewer === "manager";
  const manage = viewer === "coordinator" || viewer === "manager";

  const program = useQuery({
    queryKey: ["cohort-program", id],
    enabled: !!user && !!id,
    queryFn: async () => {
      const { data, error } = await cohortDb
        .from("cohort_programs")
        .select("*")
        .eq("id", id)
        .single();
      if (error) throw error;
      return data as Program;
    },
  });

  const sessions = useQuery({
    queryKey: ["cohort-sessions", id],
    enabled: !!program.data,
    queryFn: async () => {
      const { data, error } = await cohortDb
        .from("cohort_sessions")
        .select("*")
        .eq("program_id", id)
        .order("starts_at");
      if (error) throw error;
      return data as CohortSession[];
    },
  });

  const attendance = useQuery({
    queryKey: ["cohort-attendance", id],
    enabled: !!sessions.data,
    queryFn: async () => {
      const ids = sessions.data!.map((s) => s.id);
      if (!ids.length) return [] as AttendanceRow[];
      const { data, error } = await cohortDb
        .from("cohort_attendance")
        .select("session_id, user_id, method")
        .in("session_id", ids);
      if (error) throw error;
      return data as AttendanceRow[];
    },
  });

  const p = program.data;
  if (!user || program.isError)
    return (
      <section className="container-custom py-16">
        <BackLink />
        <p className="mt-6 text-muted-foreground">{t.signIn}</p>
      </section>
    );
  if (!p) return <section className="container-custom min-h-[50vh] py-16" />;

  const title = locale === "ar" && p.title_ar ? p.title_ar : p.title;
  return (
    <>
      <SEOHead path={`/learn/programmes/${p.id}`} title={`${title} | U.Psy`} />
      <section className="bg-[#0b1220] text-white">
        <div className="container-custom space-y-4 py-12 md:py-16">
          <BackLink light />
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-white/10 text-white hover:bg-white/10">
              {p.organizer === "lsspm" ? "LSSPM" : "U.Psy"}
              {p.partner ? ` · ${p.partner}` : ""}
            </Badge>
            {viewer && (
              <Badge className="bg-u-gold text-[#0b1220] hover:bg-u-gold">
                {t.roles[viewer]}
              </Badge>
            )}
          </div>
          <h1 className="max-w-3xl font-display text-3xl leading-tight md:text-5xl">
            {title}
          </h1>
          {p.description && (
            <p className="max-w-2xl whitespace-pre-line text-white/70">
              {p.description}
            </p>
          )}
          {p.location && (
            <p className="flex items-center gap-2 text-sm text-white/70">
              <MapPin className="h-4 w-4" />
              {p.location}
            </p>
          )}
        </div>
      </section>

      <section className="container-custom py-8">
        <Tabs defaultValue="schedule">
          <TabsList className="flex h-auto flex-wrap justify-start">
            <TabsTrigger value="schedule">{t.tabs.schedule}</TabsTrigger>
            <TabsTrigger value="materials">{t.tabs.materials}</TabsTrigger>
            <TabsTrigger value="notes">{t.tabs.notes}</TabsTrigger>
            {staff && <TabsTrigger value="people">{t.tabs.people}</TabsTrigger>}
            <TabsTrigger value="attendance">{t.tabs.attendance}</TabsTrigger>
          </TabsList>

          <TabsContent value="schedule" className="pt-6">
            <Schedule
              program={p}
              sessions={sessions.data ?? []}
              attendance={attendance.data ?? []}
              staff={staff}
              manage={manage}
              participant={viewer === "participant"}
            />
          </TabsContent>
          <TabsContent value="materials" className="pt-6">
            <Materials
              program={p}
              sessions={sessions.data ?? []}
              staff={staff}
            />
          </TabsContent>
          <TabsContent value="notes" className="pt-6">
            <Notes program={p} staff={staff} />
          </TabsContent>
          {staff && (
            <TabsContent value="people" className="pt-6">
              <People program={p} manage={manage} />
            </TabsContent>
          )}
          <TabsContent value="attendance" className="pt-6">
            <Attendance
              program={p}
              sessions={sessions.data ?? []}
              attendance={attendance.data ?? []}
              staff={staff}
            />
          </TabsContent>
        </Tabs>
      </section>
    </>
  );
}

function BackLink({ light }: { light?: boolean }) {
  const { t, locale } = useCohortCopy();
  return (
    <Link
      to={addLocalePrefix("/learn/programmes", locale)}
      className={`inline-flex items-center gap-1.5 text-sm ${light ? "text-white/70 hover:text-white" : "text-muted-foreground"}`}
    >
      <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
      {t.back}
    </Link>
  );
}

/* ------------------------------ Schedule ------------------------------ */

function Schedule({
  program,
  sessions,
  attendance,
  staff,
  manage,
  participant,
}: {
  program: Program;
  sessions: CohortSession[];
  attendance: AttendanceRow[];
  staff: boolean;
  manage: boolean;
  participant: boolean;
}) {
  const { t, dateLocale } = useCohortCopy();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [qrFor, setQrFor] = useState<CohortSession | null>(null);
  const [checkinFor, setCheckinFor] = useState<CohortSession | null>(null);
  const now = useNow();

  const remove = useMutation({
    mutationFn: async (sid: string) => {
      const { error } = await cohortDb
        .from("cohort_sessions")
        .delete()
        .eq("id", sid);
      if (error) throw error;
    },
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ["cohort-sessions", program.id] }),
    onError: (e: Error) => toast.error(t.error, { description: e.message }),
  });

  return (
    <div className="space-y-4">
      {sessions.length === 0 && (
        <p className="text-muted-foreground">{t.noSessions}</p>
      )}
      {sessions.map((s) => {
        const link = joinUrl(s, program);
        const open = checkinOpen(s, now);
        const here = attendance.some(
          (a) => a.session_id === s.id && a.user_id === user?.id,
        );
        const past = Date.parse(s.ends_at) < now;
        return (
          <article
            key={s.id}
            className={`flex flex-col gap-3 rounded-2xl border p-5 md:flex-row md:items-center md:justify-between ${past ? "opacity-70" : ""}`}
          >
            <div className="space-y-1">
              <p className="text-sm font-medium text-primary">
                {formatSlot(s.starts_at, s.ends_at, dateLocale)}
              </p>
              {s.module && (
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  {s.module}
                </p>
              )}
              <p className="font-display text-xl">{s.title}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span>{t.modes[s.mode]}</span>
                {s.trainer_names && <span>{s.trainer_names}</span>}
                {s.mode !== "distanciel" &&
                  (s.location ?? program.location) && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {s.location ?? program.location}
                    </span>
                  )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {link && (open || staff) && (
                <a href={link} target="_blank" rel="noopener noreferrer">
                  <Button>
                    <Video className="me-2 h-4 w-4" />
                    {t.join}
                  </Button>
                </a>
              )}
              {link && !open && !staff && !past && (
                <span className="text-xs text-muted-foreground">
                  {t.joinSoon}
                </span>
              )}
              {participant && here && (
                <Badge className="gap-1 bg-emerald-600 hover:bg-emerald-600">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t.present}
                </Badge>
              )}
              {participant && !here && open && (
                <Button variant="outline" onClick={() => setCheckinFor(s)}>
                  <CheckCircle2 className="me-2 h-4 w-4" />
                  {t.checkIn}
                </Button>
              )}
              {staff && open && (
                <Button variant="outline" onClick={() => setQrFor(s)}>
                  <QrCode className="me-2 h-4 w-4" />
                  {t.showQr}
                </Button>
              )}
              {manage && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t.deleteSession}
                  onClick={() =>
                    confirm(`${t.deleteSession} ?`) && remove.mutate(s.id)
                  }
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </article>
        );
      })}

      {manage && <AddSession program={program} />}

      <Dialog open={!!qrFor} onOpenChange={(o) => !o && setQrFor(null)}>
        <DialogContent className="max-w-lg">
          {qrFor && <QrShow program={program} session={qrFor} />}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!checkinFor}
        onOpenChange={(o) => !o && setCheckinFor(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.checkinTitle}</DialogTitle>
          </DialogHeader>
          {checkinFor && (
            <CheckinForm
              programId={program.id}
              sessionId={checkinFor.id}
              onDone={() => setCheckinFor(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Re-renders every 30 s so check-in buttons open and close on time. */
function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const h = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(h);
  }, []);
  return now;
}

function AddSession({ program }: { program: Program }) {
  const { t } = useCohortCopy();
  const qc = useQueryClient();
  const empty = {
    title: "",
    module: "",
    trainer_names: "",
    day: "",
    from: "",
    to: "",
    mode: "presentiel" as CohortMode,
    location: "",
    meeting_url: "",
  };
  const [f, setF] = useState(empty);
  const set =
    (k: keyof typeof f) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setF({ ...f, [k]: e.target.value });

  const add = useMutation({
    mutationFn: async () => {
      const at = (hm: string) => casablancaToIso(f.day, hm);
      const blank = (v: string) => v.trim() || null;
      const { error } = await cohortDb.from("cohort_sessions").insert({
        program_id: program.id,
        title: f.title.trim(),
        module: blank(f.module),
        trainer_names: blank(f.trainer_names),
        starts_at: at(f.from),
        ends_at: at(f.to),
        mode: f.mode,
        location: blank(f.location),
        meeting_url: blank(f.meeting_url),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t.saved);
      setF({
        ...empty,
        mode: f.mode,
        module: f.module,
        trainer_names: f.trainer_names,
      });
      qc.invalidateQueries({ queryKey: ["cohort-sessions", program.id] });
    },
    onError: (e: Error) => toast.error(t.error, { description: e.message }),
  });

  return (
    <form
      className="grid gap-4 rounded-2xl border border-dashed p-5 md:grid-cols-3"
      onSubmit={(e) => {
        e.preventDefault();
        add.mutate();
      }}
    >
      <p className="font-display text-xl md:col-span-3">{t.addSession}</p>
      <Field label={t.sessionTitle} className="md:col-span-2">
        <Input required minLength={2} value={f.title} onChange={set("title")} />
      </Field>
      <Field label={t.module}>
        <Input value={f.module} onChange={set("module")} />
      </Field>
      <Field label={t.startsOn}>
        <Input required type="date" value={f.day} onChange={set("day")} />
      </Field>
      <Field label={t.startsAt}>
        <Input required type="time" value={f.from} onChange={set("from")} />
      </Field>
      <Field label={t.endsAt}>
        <Input required type="time" value={f.to} onChange={set("to")} />
      </Field>
      <Field label={t.mode}>
        <select
          className="h-10 w-full rounded-md border bg-background px-3"
          value={f.mode}
          onChange={set("mode")}
        >
          {(["presentiel", "distanciel", "hybride"] as const).map((m) => (
            <option key={m} value={m}>
              {t.modes[m]}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t.trainers}>
        <Input value={f.trainer_names} onChange={set("trainer_names")} />
      </Field>
      <Field label={t.location}>
        <Input value={f.location} onChange={set("location")} />
      </Field>
      <Field label={t.sessionLink} className="md:col-span-3">
        <Input
          type="url"
          pattern="https://.*"
          value={f.meeting_url}
          onChange={set("meeting_url")}
        />
      </Field>
      <div className="md:col-span-3">
        <Button type="submit" disabled={add.isPending}>
          {t.addSession}
        </Button>
      </div>
    </form>
  );
}

/* ------------------------------ QR show ------------------------------ */

export function QrShow({
  program,
  session,
}: {
  program: Program;
  session: CohortSession;
}) {
  const { t, locale } = useCohortCopy();
  const code = useQuery({
    queryKey: ["cohort-code", session.id],
    queryFn: async () =>
      (
        await rpc<{ code: string; changes_at: string }[]>(
          "cohort_checkin_code",
          {
            _session: session.id,
          },
        )
      )[0],
    // Ask again just after the code turns over.
    refetchInterval: (q) => {
      const at = q.state.data?.changes_at;
      return at ? Math.max(1000, Date.parse(at) - Date.now() + 500) : 5000;
    },
  });
  const [img, setImg] = useState<string | null>(null);
  const c = code.data?.code;

  useEffect(() => {
    if (!c) return;
    const url =
      window.location.origin +
      addLocalePrefix(checkinPath(program.id, session.id, c), locale);
    import("qrcode").then(({ toDataURL }) =>
      toDataURL(url, { margin: 1, width: 420 }).then(setImg),
    );
  }, [c, program.id, session.id, locale]);

  return (
    <div className="space-y-4 text-center">
      <DialogHeader>
        <DialogTitle className="text-center">{t.qrTitle}</DialogTitle>
      </DialogHeader>
      <p className="text-sm text-muted-foreground">{session.title}</p>
      {img ? (
        <img
          src={img}
          alt="QR"
          className="mx-auto w-full max-w-sm rounded-xl"
        />
      ) : (
        <div className="mx-auto aspect-square w-full max-w-sm animate-pulse rounded-xl bg-muted" />
      )}
      <p className="font-mono text-5xl font-bold tracking-[0.3em]" dir="ltr">
        {c ?? "······"}
      </p>
      <p className="text-sm text-muted-foreground">{t.qrHint}</p>
    </div>
  );
}

/* ------------------------------ Check-in ------------------------------ */

export function CheckinForm({
  programId,
  sessionId,
  initialCode = "",
  onDone,
}: {
  programId: string;
  sessionId: string;
  initialCode?: string;
  onDone?: () => void;
}) {
  const { t } = useCohortCopy();
  const qc = useQueryClient();
  const [code, setCode] = useState(initialCode);
  const [result, setResult] = useState<"ok" | "already" | null>(null);

  const go = useMutation({
    mutationFn: (c: string) =>
      rpc<string>("cohort_check_in", {
        _session: sessionId,
        _code: c.trim().toUpperCase(),
      }),
    onSuccess: (r) => {
      setResult(r === "already" ? "already" : "ok");
      qc.invalidateQueries({ queryKey: ["cohort-attendance", programId] });
      qc.invalidateQueries({ queryKey: ["cohort-summary", programId] });
      onDone?.();
      toast.success(r === "already" ? t.already : t.ok);
    },
    onError: (e: Error) =>
      toast.error(t.failed, {
        description:
          Object.entries(t.errors).find(([k]) => e.message.includes(k))?.[1] ??
          e.message,
      }),
  });

  // Coming from a scanned QR: sign in straight away.
  useEffect(() => {
    if (initialCode) go.mutate(initialCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

  if (result)
    return (
      <p className="flex items-center gap-2 text-lg font-medium text-emerald-700">
        <CheckCircle2 className="h-6 w-6" />
        {result === "already" ? t.already : t.ok}
      </p>
    );

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        go.mutate(code);
      }}
    >
      <Field label={t.codeLabel}>
        <Input
          dir="ltr"
          autoFocus
          required
          maxLength={6}
          className="font-mono text-2xl uppercase tracking-[0.3em]"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      </Field>
      <Button type="submit" disabled={go.isPending || code.trim().length < 6}>
        {t.confirm}
      </Button>
    </form>
  );
}

/* ------------------------------ Materials ------------------------------ */

function Materials({
  program,
  sessions,
  staff,
}: {
  program: Program;
  sessions: CohortSession[];
  staff: boolean;
}) {
  const { t } = useCohortCopy();
  const { user } = useAuth();
  const qc = useQueryClient();
  const key = ["cohort-materials", program.id];
  const list = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await cohortDb
        .from("cohort_materials")
        .select("id, session_id, title, file_path, url, created_at")
        .eq("program_id", program.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Material[];
    },
  });
  const [f, setF] = useState({ title: "", url: "", session: "" });
  const [file, setFile] = useState<File | null>(null);

  const open = async (m: Material) => {
    if (m.url) return window.open(m.url, "_blank", "noopener");
    const { data, error } = await cohortDb.storage
      .from("cohort-materials")
      .createSignedUrl(m.file_path!, 300);
    if (error) return toast.error(t.error, { description: error.message });
    window.open(data.signedUrl, "_blank", "noopener");
  };

  const add = useMutation({
    mutationFn: async () => {
      let file_path: string | null = null;
      if (file) {
        const safe = file.name.replace(/[^\w.-]+/g, "_").slice(-80);
        file_path = `${program.id}/${crypto.randomUUID()}-${safe}`;
        const up = await cohortDb.storage
          .from("cohort-materials")
          .upload(file_path, file, { contentType: file.type || undefined });
        if (up.error) throw up.error;
      }
      const { error } = await cohortDb.from("cohort_materials").insert({
        program_id: program.id,
        session_id: f.session || null,
        title: f.title.trim(),
        file_path,
        url: file_path ? null : f.url.trim(),
        created_by: user!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setF({ title: "", url: "", session: "" });
      setFile(null);
      qc.invalidateQueries({ queryKey: key });
    },
    onError: (e: Error) => toast.error(t.error, { description: e.message }),
  });

  const remove = useMutation({
    mutationFn: async (m: Material) => {
      if (m.file_path)
        await cohortDb.storage.from("cohort-materials").remove([m.file_path]);
      const { error } = await cohortDb
        .from("cohort_materials")
        .delete()
        .eq("id", m.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    onError: (e: Error) => toast.error(t.error, { description: e.message }),
  });

  const sessionTitle = (sid: string | null) =>
    sessions.find((s) => s.id === sid)?.title;

  return (
    <div className="space-y-4">
      {list.data?.length === 0 && (
        <p className="text-muted-foreground">{t.noMaterials}</p>
      )}
      <ul className="divide-y rounded-2xl border">
        {list.data?.map((m) => (
          <li
            key={m.id}
            className="flex items-center justify-between gap-3 p-4"
          >
            <button
              type="button"
              onClick={() => open(m)}
              className="flex items-center gap-3 text-start hover:text-primary"
            >
              {m.url ? (
                <Link2 className="h-5 w-5" />
              ) : (
                <FileText className="h-5 w-5" />
              )}
              <span>
                <span className="block font-medium">{m.title}</span>
                {sessionTitle(m.session_id) && (
                  <span className="text-xs text-muted-foreground">
                    {sessionTitle(m.session_id)}
                  </span>
                )}
              </span>
              <ExternalLink className="h-3.5 w-3.5 opacity-50" />
            </button>
            {staff && (
              <Button
                variant="ghost"
                size="icon"
                aria-label={t.remove}
                onClick={() => remove.mutate(m)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </li>
        ))}
      </ul>

      {staff && (
        <form
          className="grid gap-4 rounded-2xl border border-dashed p-5 md:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!file && !f.url.trim()) return;
            add.mutate();
          }}
        >
          <Field label={t.materialTitle}>
            <Input
              required
              minLength={2}
              value={f.title}
              onChange={(e) => setF({ ...f, title: e.target.value })}
            />
          </Field>
          <Field label={t.forSession}>
            <select
              className="h-10 w-full rounded-md border bg-background px-3"
              value={f.session}
              onChange={(e) => setF({ ...f, session: e.target.value })}
            >
              <option value="">{t.wholeProgram}</option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t.materialUrl}>
            <Input
              type="url"
              pattern="https://.*"
              disabled={!!file}
              value={f.url}
              onChange={(e) => setF({ ...f, url: e.target.value })}
            />
          </Field>
          <Field label={t.orFile}>
            <Input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </Field>
          <div className="md:col-span-2">
            <Button type="submit" disabled={add.isPending}>
              {t.addMaterial}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

/* ------------------------------ Notes ------------------------------ */

function Notes({ program, staff }: { program: Program; staff: boolean }) {
  const { t, dateLocale } = useCohortCopy();
  const qc = useQueryClient();
  const key = ["cohort-notes", program.id];
  const list = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await cohortDb
        .from("cohort_notes")
        .select("id, body, created_at")
        .eq("program_id", program.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Note[];
    },
  });
  const [body, setBody] = useState("");
  const post = useMutation({
    mutationFn: () =>
      rpc("cohort_post_note", { _program: program.id, _body: body }),
    onSuccess: () => {
      setBody("");
      qc.invalidateQueries({ queryKey: key });
    },
    onError: (e: Error) => toast.error(t.error, { description: e.message }),
  });

  return (
    <div className="space-y-4">
      {staff && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            post.mutate();
          }}
        >
          <Textarea
            rows={3}
            required
            maxLength={4000}
            placeholder={t.noteBody}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <Button type="submit" disabled={post.isPending || !body.trim()}>
            {t.post}
          </Button>
        </form>
      )}
      {list.data?.length === 0 && (
        <p className="text-muted-foreground">{t.noNotes}</p>
      )}
      {list.data?.map((n) => (
        <article key={n.id} className="rounded-2xl border p-5">
          <p className="mb-2 text-xs text-muted-foreground">
            {formatDay(n.created_at, dateLocale)}
          </p>
          <p className="whitespace-pre-line">{n.body}</p>
        </article>
      ))}
    </div>
  );
}

/* ------------------------------ People ------------------------------ */

function People({ program, manage }: { program: Program; manage: boolean }) {
  const { t, locale } = useCohortCopy();
  const qc = useQueryClient();
  const key = ["cohort-roster", program.id];
  const roster = useQuery({
    queryKey: key,
    queryFn: () => rpc<RosterRow[]>("cohort_roster", { _program: program.id }),
  });
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<CohortRole>("participant");

  // Adding someone also emails them a one-click sign-in link; the same
  // call resends it to someone already on the list.
  const send = useMutation({
    mutationFn: (v: { email: string; role: CohortRole }) =>
      sendAccessLink({ programId: program.id, ...v, locale }),
    onSuccess: (_r, v) => {
      toast.success(t.linkSent, { description: v.email });
      if (v.email === email.trim()) setEmail("");
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ["cohort-summary", program.id] });
    },
    onError: (e: Error) => {
      toast.error(t.error, { description: e.message });
      qc.invalidateQueries({ queryKey: key });
    },
  });
  const remove = useMutation({
    mutationFn: (r: RosterRow) =>
      r.pending
        ? rpc("cohort_remove_invite", { _program: program.id, _email: r.email })
        : rpc("cohort_remove_member", {
            _program: program.id,
            _user: r.user_id,
          }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    onError: (e: Error) => toast.error(t.error, { description: e.message }),
  });

  const order: CohortRole[] = ["coordinator", "trainer", "participant"];
  const rows = [...(roster.data ?? [])].sort(
    (a, b) => order.indexOf(a.role) - order.indexOf(b.role),
  );

  return (
    <div className="space-y-4">
      {manage && (
        <form
          className="flex flex-col gap-3 rounded-2xl border border-dashed p-5 md:flex-row md:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            send.mutate({ email: email.trim(), role });
          }}
        >
          <Field label={t.email} className="flex-1">
            <Input
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field label={t.role}>
            <select
              className="h-10 w-full rounded-md border bg-background px-3"
              value={role}
              onChange={(e) => setRole(e.target.value as CohortRole)}
            >
              {order.map((r) => (
                <option key={r} value={r}>
                  {t.roles[r]}
                </option>
              ))}
            </select>
          </Field>
          <Button type="submit" disabled={send.isPending}>
            <Mail className="me-2 h-4 w-4" />
            {t.addAndSend}
          </Button>
        </form>
      )}
      <ul className="divide-y rounded-2xl border">
        {rows.map((r) => (
          <li
            key={r.email}
            className="flex items-center justify-between gap-3 p-4"
          >
            <div>
              <p className="font-medium">{r.full_name || r.email}</p>
              <p className="text-xs text-muted-foreground" dir="ltr">
                {r.email}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {r.pending && <Badge variant="outline">{t.pending}</Badge>}
              <Badge variant="secondary">{t.roles[r.role]}</Badge>
              {manage && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t.sendLink}
                  title={t.sendLink}
                  disabled={send.isPending}
                  onClick={() => send.mutate({ email: r.email, role: r.role })}
                >
                  <Mail className="h-4 w-4" />
                </Button>
              )}
              {manage && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t.remove}
                  onClick={() =>
                    confirm(`${t.remove} ${r.email} ?`) && remove.mutate(r)
                  }
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------ Attendance ------------------------------ */

function Attendance({
  program,
  sessions,
  attendance,
  staff,
}: {
  program: Program;
  sessions: CohortSession[];
  attendance: AttendanceRow[];
  staff: boolean;
}) {
  const { t, dateLocale } = useCohortCopy();
  const qc = useQueryClient();
  const summary = useQuery({
    queryKey: ["cohort-summary", program.id],
    queryFn: () =>
      rpc<SummaryRow[]>("cohort_attendance_summary", { _program: program.id }),
  });
  // Sessions that have started count; later ones are not shown in the grid.
  const held = useMemo(
    () =>
      sessions.filter(
        (s) => Date.now() + 30 * 60_000 >= Date.parse(s.starts_at),
      ),
    [sessions],
  );
  const mark = useMutation({
    mutationFn: (v: { session: string; user: string; present: boolean }) =>
      rpc("cohort_mark_attendance", {
        _session: v.session,
        _user: v.user,
        _present: v.present,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cohort-attendance", program.id] });
      qc.invalidateQueries({ queryKey: ["cohort-summary", program.id] });
    },
    onError: (e: Error) => toast.error(t.error, { description: e.message }),
  });

  const rows = summary.data ?? [];
  if (!staff) {
    const me = rows[0];
    if (!me) return null;
    return (
      <div className="max-w-md rounded-2xl border p-6">
        <p className="text-sm text-muted-foreground">{t.you}</p>
        <p className="font-display text-5xl">{me.pct}%</p>
        <p className="text-sm">
          {t.attended}: {me.attended} / {me.held}
        </p>
        <Badge
          className="mt-3"
          variant={me.attestation ? "default" : "outline"}
        >
          {me.attestation
            ? t.attestationOk
            : `${t.attestationNo} (${program.attestation_pct}%)`}
        </Badge>
      </div>
    );
  }

  const present = (s: string, u: string) =>
    attendance.some((a) => a.session_id === s && a.user_id === u);

  return (
    <div className="overflow-x-auto rounded-2xl border">
      <table className="w-full min-w-max text-sm">
        <thead className="bg-muted/50">
          <tr>
            <th className="p-3 text-start font-medium">
              {t.roles.participant}
            </th>
            {held.map((s) => (
              <th
                key={s.id}
                className="p-3 text-center font-medium"
                title={s.title}
              >
                {formatDay(s.starts_at, dateLocale).split(",")[0]}
              </th>
            ))}
            <th className="p-3 text-center font-medium">%</th>
            <th className="p-3 text-center font-medium">{t.attestationOk}</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.user_id}>
              <td className="p-3">
                <p className="font-medium">{r.full_name || r.email}</p>
              </td>
              {held.map((s) => {
                const on = present(s.id, r.user_id);
                return (
                  <td key={s.id} className="p-3 text-center">
                    <Checkbox
                      checked={on}
                      aria-label={`${r.full_name ?? r.email} · ${s.title}`}
                      onCheckedChange={(v) =>
                        mark.mutate({
                          session: s.id,
                          user: r.user_id,
                          present: v === true,
                        })
                      }
                    />
                  </td>
                );
              })}
              <td className="p-3 text-center font-medium">{r.pct}%</td>
              <td className="p-3 text-center">
                {r.attestation ? (
                  <CheckCircle2 className="mx-auto h-5 w-5 text-emerald-600" />
                ) : (
                  "—"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
