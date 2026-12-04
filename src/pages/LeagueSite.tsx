// The League's public page: who it is, its four divisions, its exam
// sessions (live from the exam centre), training, texts, membership and a
// contact form whose messages land in the League reviewers' inbox.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  FileText,
  GraduationCap,
  Loader2,
  Scale,
  ShieldCheck,
  Users,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "@/lib/router-compat";
import { addLocalePrefix } from "@/lib/i18n/utils";
import { useLocale } from "@/contexts/LocaleContext";
import SEOHead from "@/components/SEOHead";
import LsspmLogo from "@/components/league/LsspmLogo";
import UpsyLogo from "@/components/UpsyLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useLeagueSiteCopy } from "@/lib/league/siteCopy";
import { bookable, pick, type Exam } from "@/lib/exams/exams";

const INK = "#2a1a44";
const VIOLET = "#5b3a8c";
const SOFT = "rgba(91,58,140,0.08)";
const PAPER = "#faf7f2";

type Division = {
  id: string;
  code: string;
  label_fr: string;
  label_en: string | null;
  label_ar: string | null;
  description_fr: string | null;
  evaluates: boolean;
};

const MISSION_ICONS = [Scale, Users, ShieldCheck];

const contactSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(40).optional(),
  message: z.string().trim().min(1).max(5000),
});

export default function LeagueSite() {
  const t = useLeagueSiteCopy();
  const { locale } = useLocale();
  const to = (p: string) => addLocalePrefix(p, locale);

  const divisions = useQuery({
    queryKey: ["league-divisions"],
    queryFn: async (): Promise<Division[]> => {
      const { data, error } = await supabase
        .from("league_divisions")
        .select(
          "id, code, label_fr, label_en, label_ar, description_fr, evaluates",
        )
        .order("position");
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 10 * 60_000,
  });

  const exams = useQuery({
    queryKey: ["exam-catalog"],
    queryFn: async (): Promise<Exam[]> => {
      const { data, error } = await supabase.rpc("exam_catalog");
      if (error) throw error;
      return (data ?? []) as unknown as Exam[];
    },
    staleTime: 60_000,
  });
  const leagueExams = (exams.data ?? []).filter((e) => e.organizer === "lsspm");

  const label = (d: Division) =>
    (t.lang === "ar" ? d.label_ar : t.lang === "en" ? d.label_en : null) ??
    d.label_fr;
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(
      t.lang === "ar" ? "ar-MA" : t.lang === "en" ? "en-GB" : "fr-FR",
      { day: "numeric", month: "long", year: "numeric" },
    );

  const sections = [
    ["mission", t.nav.mission],
    ["divisions", t.nav.divisions],
    ["exams", t.nav.exams],
    ["training", t.nav.training],
    ["contact", t.nav.contact],
  ] as const;

  return (
    <main
      className="flex-1 min-h-screen"
      style={{ background: PAPER, color: INK }}
      dir={t.lang === "ar" ? "rtl" : "ltr"}
    >
      <SEOHead path="/ligue" />

      {/* Hero */}
      <section className="relative overflow-hidden" style={{ background: INK }}>
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-30"
          style={{
            background:
              "radial-gradient(60% 80% at 85% 10%, rgba(176,140,230,0.55), transparent 70%), radial-gradient(50% 60% at 0% 100%, rgba(91,58,140,0.7), transparent 70%)",
          }}
        />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-14 md:pt-24 md:pb-20">
          <div className="flex items-center gap-3 mb-8">
            <LsspmLogo className="h-14 w-14 rounded-full bg-white p-1" />
            <span
              className="text-xs font-semibold tracking-widest uppercase"
              style={{ color: "#d9c8f2" }}
            >
              {t.eyebrow}
            </span>
          </div>
          <h1
            className="font-serif text-3xl sm:text-4xl md:text-6xl leading-tight max-w-4xl"
            style={{ color: "#fff" }}
          >
            {t.title}
          </h1>
          <p
            className="mt-6 max-w-2xl text-base md:text-lg leading-relaxed"
            style={{ color: "#e7ddf6" }}
          >
            {t.lead}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button
              asChild
              size="lg"
              style={{ background: "#fff", color: INK }}
            >
              <Link to={to("/campaigns/lsspm")}>
                {t.join}
                <ArrowRight className="ms-2 h-4 w-4 rtl:rotate-180" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="bg-transparent"
              style={{ color: "#fff", borderColor: "rgba(255,255,255,0.4)" }}
            >
              <a href="#contact">{t.contact}</a>
            </Button>
          </div>
          <div
            className="mt-10 flex items-center gap-2 text-xs"
            style={{ color: "#bfaee0" }}
          >
            <span>{t.partner}</span>
            <UpsyLogo className="h-4 w-auto opacity-80" />
          </div>
        </div>
      </section>

      {/* Section nav */}
      <nav
        className="border-b"
        style={{ background: "rgba(250,247,242,0.92)", borderColor: SOFT }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex gap-5 overflow-x-auto text-sm font-medium">
          {sections.map(([id, name]) => (
            <a
              key={id}
              href={`#${id}`}
              className="py-3 whitespace-nowrap hover:underline"
            >
              {name}
            </a>
          ))}
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Mission */}
        <section id="mission" className="py-16 md:py-20 scroll-mt-24">
          <Kicker>{t.missionKicker}</Kicker>
          <h2 className="font-serif text-2xl md:text-4xl max-w-2xl">
            {t.missionTitle}
          </h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {t.mission.map((m, i) => {
              const Icon = MISSION_ICONS[i] ?? Check;
              return (
                <div
                  key={m.title}
                  className="rounded-2xl bg-white p-6 border"
                  style={{ borderColor: SOFT }}
                >
                  <span
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full"
                    style={{ background: SOFT, color: VIOLET }}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-lg font-semibold">{m.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed opacity-80">
                    {m.text}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Divisions */}
        {(divisions.data?.length ?? 0) > 0 && (
          <section
            id="divisions"
            className="py-16 md:py-20 border-t scroll-mt-24"
            style={{ borderColor: SOFT }}
          >
            <Kicker>{t.divisionsKicker}</Kicker>
            <h2 className="font-serif text-2xl md:text-4xl">
              {t.divisionsTitle}
            </h2>
            <p className="mt-3 max-w-2xl opacity-80">{t.divisionsLead}</p>
            <ol className="mt-10 grid gap-4 sm:grid-cols-2">
              {divisions.data!.map((d, i) => (
                <li
                  key={d.id}
                  className="flex gap-4 rounded-2xl bg-white p-6 border"
                  style={{ borderColor: SOFT }}
                >
                  <span
                    className="font-serif text-3xl leading-none"
                    style={{ color: VIOLET }}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="font-semibold">{label(d)}</h3>
                    {t.lang === "fr" && d.description_fr && (
                      <p className="mt-1 text-sm opacity-80">
                        {d.description_fr}
                      </p>
                    )}
                    {d.evaluates && (
                      <span
                        className="mt-3 inline-block rounded-full px-2 py-0.5 text-xs font-medium"
                        style={{ background: SOFT, color: VIOLET }}
                      >
                        {t.evaluates}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Exams */}
        <section
          id="exams"
          className="py-16 md:py-20 border-t scroll-mt-24"
          style={{ borderColor: SOFT }}
        >
          <Kicker>{t.examsKicker}</Kicker>
          <h2 className="font-serif text-2xl md:text-4xl">{t.examsTitle}</h2>
          <p className="mt-3 max-w-2xl opacity-80">{t.examsLead}</p>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {exams.isLoading && (
              <Loader2 className="h-5 w-5 animate-spin opacity-60" />
            )}
            {!exams.isLoading && leagueExams.length === 0 && (
              <p
                className="rounded-2xl bg-white p-6 border text-sm opacity-80"
                style={{ borderColor: SOFT }}
              >
                {t.noExams}
              </p>
            )}
            {leagueExams.map((e) => {
              const next = bookable(e.windows ?? [])
                .slice()
                .sort((a, b) => a.opens_at.localeCompare(b.opens_at))[0];
              return (
                <div
                  key={e.id}
                  className="rounded-2xl bg-white p-6 border"
                  style={{ borderColor: SOFT }}
                >
                  <div
                    className="flex items-center gap-2 text-xs font-medium"
                    style={{ color: VIOLET }}
                  >
                    <GraduationCap className="h-4 w-4" />
                    {t.level[e.level] ?? e.level}
                    <span className="opacity-60">
                      · {t.minutes(e.duration_minutes)}
                    </span>
                  </div>
                  <h3 className="mt-2 text-lg font-semibold">
                    {pick(e, "title", t.lang) ?? e.title}
                  </h3>
                  <p className="mt-3 flex items-center gap-2 text-sm opacity-80">
                    <CalendarDays className="h-4 w-4" />
                    {next
                      ? `${t.nextSession}${t.lang === "fr" ? " : " : ": "}${date(next.opens_at)}`
                      : t.noSession}
                  </p>
                  {e.league_members_only && (
                    <p className="mt-1 text-xs opacity-70">{t.membersOnly}</p>
                  )}
                </div>
              );
            })}
          </div>
          <Button asChild variant="outline" className="mt-6">
            <Link to={to("/exams")}>
              {t.seeExams}
              <ArrowRight className="ms-2 h-4 w-4 rtl:rotate-180" />
            </Link>
          </Button>
        </section>

        {/* Training + documents */}
        <section
          id="training"
          className="py-16 md:py-20 border-t scroll-mt-24 grid gap-5 md:grid-cols-2"
          style={{ borderColor: SOFT }}
        >
          <Card
            icon={<BookOpen className="h-5 w-5" />}
            kicker={t.trainingKicker}
            title={t.trainingTitle}
            text={t.trainingText}
            cta={t.trainingCta}
            href={to("/learn/lsspm")}
          />
          <Card
            icon={<FileText className="h-5 w-5" />}
            kicker={t.documentsKicker}
            title={t.documentsTitle}
            text={t.documentsText}
            cta={t.documentsCta}
            href={to("/lsspm")}
          />
        </section>

        {/* Join */}
        <section
          className="my-4 rounded-3xl p-8 md:p-12 flex flex-col md:flex-row md:items-center gap-6 justify-between"
          style={{ background: VIOLET, color: "#fff" }}
        >
          <div>
            <p
              className="text-xs font-semibold tracking-widest uppercase"
              style={{ color: "#e2d4f7" }}
            >
              {t.joinKicker}
            </p>
            <h2 className="mt-2 font-serif text-2xl md:text-3xl">
              {t.joinTitle}
            </h2>
            <p className="mt-2 max-w-xl" style={{ color: "#efe7fb" }}>
              {t.joinText}
            </p>
          </div>
          <Button asChild size="lg" style={{ background: "#fff", color: INK }}>
            <Link to={to("/campaigns/lsspm")}>{t.joinCta}</Link>
          </Button>
        </section>

        {/* Contact */}
        <section
          id="contact"
          className="py-16 md:py-20 scroll-mt-24 grid gap-8 md:grid-cols-5"
        >
          <div className="md:col-span-2">
            <Kicker>{t.contactKicker}</Kicker>
            <h2 className="font-serif text-2xl md:text-4xl">
              {t.contactTitle}
            </h2>
            <p className="mt-3 opacity-80">{t.contactLead}</p>
          </div>
          <div className="md:col-span-3">
            <ContactForm />
          </div>
        </section>
      </div>
    </main>
  );
}

function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="mb-3 text-xs font-semibold tracking-widest uppercase"
      style={{ color: VIOLET }}
    >
      {children}
    </p>
  );
}

function Card(p: {
  icon: React.ReactNode;
  kicker: string;
  title: string;
  text: string;
  cta: string;
  href: string;
}) {
  return (
    <div
      className="rounded-2xl bg-white p-6 md:p-8 border flex flex-col"
      style={{ borderColor: SOFT }}
    >
      <span
        className="inline-flex h-10 w-10 items-center justify-center rounded-full"
        style={{ background: SOFT, color: VIOLET }}
      >
        {p.icon}
      </span>
      <p
        className="mt-4 text-xs font-semibold tracking-widest uppercase"
        style={{ color: VIOLET }}
      >
        {p.kicker}
      </p>
      <h3 className="mt-1 text-xl font-semibold">{p.title}</h3>
      <p className="mt-2 text-sm leading-relaxed opacity-80 flex-1">{p.text}</p>
      <Link
        to={p.href}
        className="mt-5 inline-flex items-center text-sm font-semibold"
        style={{ color: VIOLET }}
      >
        {p.cta}
        <ArrowRight className="ms-1 h-4 w-4 rtl:rotate-180" />
      </Link>
    </div>
  );
}

function ContactForm() {
  const t = useLeagueSiteCopy();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
  });
  const [state, setState] = useState<
    "idle" | "sending" | "sent" | "error" | "invalid"
  >("idle");

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const parsed = contactSchema.safeParse(form);
    if (!parsed.success) return setState("invalid");
    setState("sending");
    const { error } = await supabase.from("contact_submissions").insert({
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone || null,
      message: parsed.data.message,
      topic: "league",
    });
    if (error) return setState("error");
    setForm({ name: "", email: "", phone: "", message: "" });
    setState("sent");
  };

  const set =
    (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <form
      onSubmit={submit}
      className="rounded-2xl bg-white p-6 md:p-8 border space-y-4"
      style={{ borderColor: SOFT }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="lg-name">{t.name}</Label>
          <Input
            id="lg-name"
            value={form.name}
            onChange={set("name")}
            required
            maxLength={200}
            autoComplete="name"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="lg-email">{t.email}</Label>
          <Input
            id="lg-email"
            type="email"
            value={form.email}
            onChange={set("email")}
            required
            maxLength={255}
            autoComplete="email"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="lg-phone">{t.phone}</Label>
        <Input
          id="lg-phone"
          type="tel"
          value={form.phone}
          onChange={set("phone")}
          maxLength={40}
          autoComplete="tel"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="lg-message">{t.message}</Label>
        <Textarea
          id="lg-message"
          rows={6}
          value={form.message}
          onChange={set("message")}
          required
          maxLength={5000}
        />
      </div>
      <div aria-live="polite" className="text-sm">
        {state === "sent" && <p style={{ color: "#166534" }}>{t.sent}</p>}
        {state === "error" && <p className="text-destructive">{t.sendError}</p>}
        {state === "invalid" && <p className="text-destructive">{t.invalid}</p>}
      </div>
      <Button
        type="submit"
        disabled={state === "sending"}
        style={{ background: VIOLET, color: "#fff" }}
      >
        {state === "sending" ? (
          <>
            <Loader2 className="me-2 h-4 w-4 animate-spin" />
            {t.sending}
          </>
        ) : (
          t.send
        )}
      </Button>
    </form>
  );
}
