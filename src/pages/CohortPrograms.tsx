import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  GraduationCap,
  LayoutDashboard,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import SEOHead from "@/components/SEOHead";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { cohortDb, rpc, type MyProgram } from "@/lib/cohorts";
import { formatDay, useCohortCopy } from "@/lib/cohortsCopy";
import { addLocalePrefix } from "@/lib/i18n/utils";
import { Link, useNavigate } from "@/lib/router-compat";

/** /learn/programmes: the group trainings the viewer takes part in. */
export default function CohortPrograms() {
  const { t, locale, dateLocale } = useCohortCopy();
  const { user, loading } = useAuth();
  const { isAdmin, isLeague } = useUserRole();
  const to = (p: string) => addLocalePrefix(p, locale);

  const programs = useQuery({
    queryKey: ["cohort-my-programs", user?.id],
    enabled: !!user,
    queryFn: () => rpc<MyProgram[]>("cohort_my_programs"),
  });

  return (
    <>
      <SEOHead
        path="/learn/programmes"
        title={t.seoTitle}
        description={t.seoDescription}
      />
      <section className="container-custom space-y-8 py-12 md:py-16">
        <header className="space-y-2">
          <h1 className="font-display text-4xl tracking-tight md:text-5xl">
            {t.myTitle}
          </h1>
          <p className="max-w-2xl text-muted-foreground">{t.mySub}</p>
          {programs.data?.some((p) => p.role !== "participant") && (
            <Link to={to("/learn/formateur")} className="inline-block pt-2">
              <Button variant="outline">
                <LayoutDashboard className="me-2 h-4 w-4" />
                {t.dash.link}
              </Button>
            </Link>
          )}
        </header>

        {!loading && !user && (
          <div className="rounded-2xl border p-6">
            <p className="mb-4">{t.signIn}</p>
            <Link to={to("/auth?redirect=/learn/programmes")}>
              <Button>{t.signInCta}</Button>
            </Link>
          </div>
        )}

        {user && programs.data?.length === 0 && (
          <p className="rounded-2xl border border-dashed p-6 text-muted-foreground">
            {t.empty}
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {programs.data?.map((p) => (
            <Link
              key={p.id}
              to={to(`/learn/programmes/${p.id}`)}
              className="group flex flex-col gap-3 rounded-2xl border p-5 transition hover:border-primary hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <GraduationCap className="h-5 w-5" />
                </span>
                <Badge variant="secondary">{t.roles[p.role]}</Badge>
              </div>
              <p className="font-display text-xl leading-tight">
                {locale === "ar" && p.title_ar ? p.title_ar : p.title}
              </p>
              {(p.partner || p.organizer === "lsspm") && (
                <p className="text-sm text-muted-foreground">
                  {[p.organizer === "lsspm" ? "LSSPM" : "U.Psy", p.partner]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
              {p.next_session_at && (
                <p className="mt-auto flex items-center gap-2 text-sm">
                  <CalendarDays className="h-4 w-4 text-primary" />
                  <span className="font-medium">{t.next}:</span>
                  <span>
                    {formatDay(p.next_session_at, dateLocale)}
                    {p.next_session_title ? ` · ${p.next_session_title}` : ""}
                  </span>
                </p>
              )}
            </Link>
          ))}
        </div>

        {(isAdmin || isLeague) && <NewProgram isAdmin={isAdmin} />}
      </section>
    </>
  );
}

function NewProgram({ isAdmin }: { isAdmin: boolean }) {
  const { t, locale } = useCohortCopy();
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({
    title: "",
    title_ar: "",
    organizer: isAdmin ? "upsy" : "lsspm",
    partner: "",
    description: "",
    location: "",
    meeting_url: "",
    starts_on: "",
    ends_on: "",
    attestation_pct: 75,
  });
  const set =
    (k: keyof typeof f) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) =>
      setF({ ...f, [k]: e.target.value });

  const create = useMutation({
    mutationFn: async () => {
      const blank = (v: string) => v.trim() || null;
      const { data, error } = await cohortDb
        .from("cohort_programs")
        .insert({
          title: f.title.trim(),
          title_ar: blank(f.title_ar),
          organizer: f.organizer,
          partner: blank(f.partner),
          description: blank(f.description),
          location: blank(f.location),
          meeting_url: blank(f.meeting_url),
          starts_on: f.starts_on || null,
          ends_on: f.ends_on || null,
          attestation_pct: Number(f.attestation_pct) || 75,
          created_by: user!.id,
        })
        .select("id")
        .single();
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: (id) => {
      toast.success(t.created);
      qc.invalidateQueries({ queryKey: ["cohort-my-programs"] });
      navigate(addLocalePrefix(`/learn/programmes/${id}`, locale));
    },
    onError: (e: Error) => toast.error(t.error, { description: e.message }),
  });

  if (!open)
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Plus className="me-2 h-4 w-4" />
        {t.newProgram}
      </Button>
    );

  return (
    <form
      className="grid gap-4 rounded-2xl border p-5 md:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate();
      }}
    >
      <p className="font-display text-2xl md:col-span-2">{t.newProgram}</p>
      <Field label={t.title} className="md:col-span-2">
        <Input required minLength={3} value={f.title} onChange={set("title")} />
      </Field>
      <Field label={t.titleAr}>
        <Input dir="rtl" value={f.title_ar} onChange={set("title_ar")} />
      </Field>
      <Field label={t.organizer}>
        <select
          className="h-10 w-full rounded-md border bg-background px-3"
          value={f.organizer}
          onChange={set("organizer")}
          disabled={!isAdmin}
        >
          <option value="upsy">U.Psy</option>
          <option value="lsspm">LSSPM</option>
        </select>
      </Field>
      <Field label={t.partner}>
        <Input value={f.partner} onChange={set("partner")} />
      </Field>
      <Field label={t.location}>
        <Input value={f.location} onChange={set("location")} />
      </Field>
      <Field label={t.meetingUrl} className="md:col-span-2">
        <Input
          type="url"
          pattern="https://.*"
          value={f.meeting_url}
          onChange={set("meeting_url")}
        />
      </Field>
      <Field label={t.startsOn}>
        <Input type="date" value={f.starts_on} onChange={set("starts_on")} />
      </Field>
      <Field label={t.endsOn}>
        <Input type="date" value={f.ends_on} onChange={set("ends_on")} />
      </Field>
      <Field label={t.attestationPct}>
        <Input
          type="number"
          min={10}
          max={100}
          value={f.attestation_pct}
          onChange={set("attestation_pct")}
        />
      </Field>
      <Field label={t.description} className="md:col-span-2">
        <Textarea
          rows={3}
          value={f.description}
          onChange={set("description")}
        />
      </Field>
      <div className="md:col-span-2">
        <Button type="submit" disabled={create.isPending}>
          {t.create}
        </Button>
      </div>
    </form>
  );
}

export function Field({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label>{label}</Label>
      {children}
    </div>
  );
}
