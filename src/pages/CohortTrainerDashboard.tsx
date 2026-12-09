import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  ExternalLink,
  GraduationCap,
  KeyRound,
  QrCode,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import SEOHead from "@/components/SEOHead";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  checkinOpen,
  cohortDb,
  joinUrl,
  rpc,
  type CohortProgram as Program,
  type CohortSession,
  type StaffOverview,
} from "@/lib/cohorts";
import { formatSlot, useCohortCopy } from "@/lib/cohortsCopy";
import { addLocalePrefix } from "@/lib/i18n/utils";
import { Link } from "@/lib/router-compat";
import { Field } from "@/pages/CohortPrograms";
import { QrShow } from "@/pages/CohortProgram";

const DAY = 86_400_000;

/**
 * /learn/formateur: the trainer's dashboard. Every session of the next two
 * weeks across the trainings they teach or coordinate (QR and join link one
 * click away), each training's figures, and a password for people who
 * arrived through an emailed sign-in link.
 */
export default function CohortTrainerDashboard() {
  const { t, locale, dateLocale } = useCohortCopy();
  const d = t.dash;
  const { user, loading } = useAuth();
  const to = (p: string) => addLocalePrefix(p, locale);
  const [qrFor, setQrFor] = useState<{
    program: Program;
    session: CohortSession;
  } | null>(null);

  const overview = useQuery({
    queryKey: ["cohort-staff-overview", user?.id],
    enabled: !!user,
    queryFn: () => rpc<StaffOverview[]>("cohort_staff_overview"),
  });
  const ids = (overview.data ?? []).map((o) => o.id);

  const upcoming = useQuery({
    queryKey: ["cohort-staff-upcoming", ids.join(",")],
    enabled: ids.length > 0,
    queryFn: async () => {
      const now = Date.now();
      const [progs, sess] = await Promise.all([
        cohortDb.from("cohort_programs").select("*").in("id", ids),
        cohortDb
          .from("cohort_sessions")
          .select("*")
          .in("program_id", ids)
          .gte("ends_at", new Date(now).toISOString())
          .lte("starts_at", new Date(now + 14 * DAY).toISOString())
          .order("starts_at"),
      ]);
      if (progs.error) throw progs.error;
      if (sess.error) throw sess.error;
      const byId = new Map(
        (progs.data as Program[]).map((p) => [p.id, p] as const),
      );
      return (sess.data as CohortSession[])
        .filter((s) => byId.has(s.program_id))
        .map((s) => ({ session: s, program: byId.get(s.program_id)! }));
    },
  });

  const name = (o: { title: string; title_ar: string | null }) =>
    locale === "ar" && o.title_ar ? o.title_ar : o.title;

  return (
    <>
      <SEOHead path="/learn/formateur" title={d.seoTitle} />
      <section className="bg-[#0b1220] text-white">
        <div className="container-custom space-y-3 py-12 md:py-16">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-u-gold">
            {d.eyebrow}
          </p>
          <h1 className="max-w-3xl font-display text-3xl leading-tight md:text-5xl">
            {d.title}
          </h1>
          <p className="max-w-2xl text-white/70">{d.sub}</p>
          <Link
            to={to("/learn/programmes")}
            className="inline-block text-sm text-white/70 underline-offset-4 hover:text-white hover:underline"
          >
            {t.back}
          </Link>
        </div>
      </section>

      <section className="container-custom space-y-10 py-10">
        {!loading && !user && (
          <div className="rounded-2xl border p-6">
            <p className="mb-4">{t.signIn}</p>
            <Link to={to("/auth?redirect=/learn/formateur")}>
              <Button>{t.signInCta}</Button>
            </Link>
          </div>
        )}

        {user && overview.data?.length === 0 && (
          <p className="rounded-2xl border border-dashed p-6 text-muted-foreground">
            {d.none}
          </p>
        )}

        {ids.length > 0 && (
          <div className="space-y-4">
            <h2 className="font-display text-2xl">{d.upcoming}</h2>
            {upcoming.data?.length === 0 && (
              <p className="text-muted-foreground">{d.noUpcoming}</p>
            )}
            {upcoming.data?.map(({ session: s, program: p }) => {
              const link = joinUrl(s, p);
              const live =
                Date.parse(s.starts_at) <= Date.now() &&
                Date.now() <= Date.parse(s.ends_at);
              return (
                <article
                  key={s.id}
                  className="flex flex-col gap-3 rounded-2xl border p-5 md:flex-row md:items-center md:justify-between"
                >
                  <div className="space-y-1">
                    <p className="flex items-center gap-2 text-sm font-medium text-primary">
                      <CalendarDays className="h-4 w-4" />
                      {formatSlot(s.starts_at, s.ends_at, dateLocale)}
                      {live && <Badge>{d.now}</Badge>}
                    </p>
                    <p className="font-display text-xl">{s.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {name(p)} · {t.modes[s.mode]}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {/* Online sessions too: the code is shown on screen. */}
                    {checkinOpen(s, Date.now()) && (
                      <Button
                        variant="outline"
                        onClick={() => setQrFor({ program: p, session: s })}
                      >
                        <QrCode className="me-2 h-4 w-4" />
                        {d.showQr}
                      </Button>
                    )}
                    {link && (
                      <a href={link} target="_blank" rel="noreferrer">
                        <Button variant="outline">
                          <Video className="me-2 h-4 w-4" />
                          {d.join}
                        </Button>
                      </a>
                    )}
                    <Link to={to(`/learn/programmes/${p.id}`)}>
                      <Button variant="ghost">
                        <ExternalLink className="me-2 h-4 w-4" />
                        {d.open}
                      </Button>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {ids.length > 0 && (
          <div className="space-y-4">
            <h2 className="font-display text-2xl">{d.programmes}</h2>
            <div className="grid gap-4 lg:grid-cols-2">
              {overview.data!.map((o) => (
                <Link
                  key={o.id}
                  to={to(`/learn/programmes/${o.id}`)}
                  className="flex flex-col gap-4 rounded-2xl border p-5 transition hover:border-primary hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <GraduationCap className="h-5 w-5" />
                    </span>
                    <Badge variant="secondary">{t.roles[o.role]}</Badge>
                  </div>
                  <div>
                    <p className="font-display text-xl leading-tight">
                      {name(o)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {[o.organizer === "lsspm" ? "LSSPM" : "U.Psy", o.partner]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <Stat label={d.participants} value={o.participants} />
                    <Stat label={d.invites} value={o.pending_invites} />
                    <Stat label={d.held} value={o.held} />
                    <Stat label={d.upcomingCount} value={o.upcoming} />
                    <Stat
                      label={d.avg}
                      value={o.avg_pct == null ? "–" : `${o.avg_pct} %`}
                    />
                    <Stat
                      label={`${d.below} (${o.attestation_pct} %)`}
                      value={o.below}
                      warn={o.below > 0}
                    />
                  </dl>
                  {o.next_session_at && (
                    <p className="flex items-center gap-2 text-sm">
                      <CalendarDays className="h-4 w-4 text-primary" />
                      <span className="font-medium">{t.next}:</span>
                      <span>{o.next_session_title}</span>
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </div>
        )}

        {user && <PasswordCard />}
      </section>

      <Dialog open={!!qrFor} onOpenChange={(v) => !v && setQrFor(null)}>
        <DialogContent className="max-w-lg">
          {qrFor && <QrShow program={qrFor.program} session={qrFor.session} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Stat({
  label,
  value,
  warn,
}: {
  label: string;
  value: string | number;
  warn?: boolean;
}) {
  return (
    <div className="rounded-xl bg-muted/50 p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`font-display text-2xl ${warn ? "text-destructive" : ""}`}>
        {value}
      </dd>
    </div>
  );
}

/** People who came in through an emailed link have no password yet. */
function PasswordCard() {
  const { t } = useCohortCopy();
  const d = t.dash;
  const [pwd, setPwd] = useState("");
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.updateUser({ password: pwd });
      if (error) throw error;
    },
    onSuccess: () => {
      setPwd("");
      toast.success(d.pwdDone);
    },
    onError: (e: Error) => toast.error(t.error, { description: e.message }),
  });
  return (
    <form
      className="max-w-xl space-y-3 rounded-2xl border border-dashed p-5"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <p className="flex items-center gap-2 font-medium">
        <KeyRound className="h-4 w-4 text-primary" />
        {d.pwdTitle}
      </p>
      <p className="text-sm text-muted-foreground">{d.pwdHint}</p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field label={d.pwdLabel} className="flex-1">
          <Input
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={pwd}
            onChange={(e) => setPwd(e.target.value)}
          />
        </Field>
        <Button type="submit" disabled={save.isPending || pwd.length < 8}>
          {d.pwdSave}
        </Button>
      </div>
    </form>
  );
}
