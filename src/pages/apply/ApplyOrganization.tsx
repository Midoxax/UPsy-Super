import { useState } from "react";
import { useNavigate } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Building2, Loader2, CheckCircle2, ShieldCheck } from "lucide-react";
import PrivacyNotice from "@/components/legal/PrivacyNotice";
import { useLocale } from "@/contexts/LocaleContext";

const COPY = {
  fr: {
    requiredTitle: "Champs requis",
    requiredBody: "Nom de l'organisation, contact et email sont obligatoires.",
    sendError: "Erreur d'envoi",
    doneTitle: "Demande reçue",
    doneBody:
      "Notre équipe revient vers vous sous 48h ouvrées avec une proposition adaptée à votre organisation.",
    home: "Retour à l'accueil",
    badge: "Programme B2B U.Psy",
    title: "Postuler comme organisation",
    sub: "Activez l'écosystème de santé mentale U.Psy pour vos collaborateurs : séances, pulse anonyme, rapports agrégés.",
    cardTitle: "Votre organisation",
    cardSub:
      "Un dossier complet accélère la revue. Tous les champs * sont obligatoires.",
    org: "Nom de l'organisation *",
    industry: "Secteur",
    industryPh: "Tech, Banque, Sport…",
    size: "Taille",
    city: "Ville",
    web: "Site web",
    contact: "Nom du contact *",
    email: "Email *",
    phone: "Téléphone",
    seats: "Sièges souhaités",
    useCase: "Cas d'usage principal",
    useCasePh:
      "Burn-out, accompagnement des managers, athlètes de haut niveau…",
    message: "Message",
    messagePh: "Contexte, objectifs, échéance…",
    law: "Conformément à la loi 09-08 sur la protection des données personnelles, vos informations sont traitées de manière confidentielle.",
    sending: "Envoi…",
    submit: "Envoyer ma demande",
  },
  en: {
    requiredTitle: "Required fields",
    requiredBody: "Organisation name, contact and email are required.",
    sendError: "Could not send",
    doneTitle: "Application received",
    doneBody:
      "Our team will get back to you within 48 working hours with a proposal suited to your organisation.",
    home: "Back to home",
    badge: "U.Psy B2B programme",
    title: "Apply as an organisation",
    sub: "Bring the U.Psy mental health ecosystem to your people: sessions, anonymous pulse surveys, aggregated reports.",
    cardTitle: "Your organisation",
    cardSub:
      "A complete application speeds up the review. All fields marked * are required.",
    org: "Organisation name *",
    industry: "Sector",
    industryPh: "Tech, banking, sport…",
    size: "Size",
    city: "City",
    web: "Website",
    contact: "Contact name *",
    email: "Email *",
    phone: "Phone",
    seats: "Seats wanted",
    useCase: "Main use case",
    useCasePh: "Burnout, support for managers, elite athletes…",
    message: "Message",
    messagePh: "Context, goals, timeline…",
    law: "Under Law 09-08 on the protection of personal data, your information is treated confidentially.",
    sending: "Sending…",
    submit: "Send my application",
  },
  ar: {
    requiredTitle: "حقول إلزامية",
    requiredBody: "اسم المؤسسة وجهة الاتصال والبريد الإلكتروني إلزامية.",
    sendError: "تعذّر الإرسال",
    doneTitle: "تم استلام طلبك",
    doneBody: "سيعود إليك فريقنا خلال 48 ساعة عمل بعرض يناسب مؤسستك.",
    home: "العودة إلى الرئيسية",
    badge: "برنامج U.Psy للمؤسسات",
    title: "التقديم كمؤسسة",
    sub: "فعّلوا منظومة U.Psy للصحة النفسية لفائدة فرقكم: جلسات، استطلاعات نبض مجهولة الهوية، وتقارير مجمّعة.",
    cardTitle: "مؤسستكم",
    cardSub: "الملف الكامل يسرّع الدراسة. كل الحقول المعلَّمة بـ * إلزامية.",
    org: "اسم المؤسسة *",
    industry: "القطاع",
    industryPh: "التكنولوجيا، البنوك، الرياضة…",
    size: "الحجم",
    city: "المدينة",
    web: "الموقع الإلكتروني",
    contact: "اسم جهة الاتصال *",
    email: "البريد الإلكتروني *",
    phone: "الهاتف",
    seats: "عدد المقاعد المطلوبة",
    useCase: "حالة الاستعمال الرئيسية",
    useCasePh: "الاحتراق المهني، مرافقة المدراء، رياضيو المستوى العالي…",
    message: "رسالة",
    messagePh: "السياق، الأهداف، الآجال…",
    law: "طبقاً للقانون 09-08 المتعلق بحماية المعطيات الشخصية، تُعالَج معلوماتكم بسرية.",
    sending: "جارٍ الإرسال…",
    submit: "إرسال طلبي",
  },
};

/**
 * /apply/organization
 * B2B "Apply as Organization" — simple form → admin review.
 * No login required (but if logged in, we link the user_id).
 */
const ApplyOrganization = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const { locale } = useLocale();
  const c = locale === "en" ? COPY.en : locale === "ar" ? COPY.ar : COPY.fr;
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [form, setForm] = useState({
    organization_name: "",
    contact_name: "",
    contact_email: user?.email ?? "",
    contact_phone: "",
    industry: "",
    size_range: "11-50",
    city: "",
    website: "",
    ice: "",
    rc_number: "",
    if_number: "",
    desired_seats: 10,
    use_case: "",
    message: "",
  });

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !form.organization_name.trim() ||
      !form.contact_email.trim() ||
      !form.contact_name.trim()
    ) {
      toast({
        title: c.requiredTitle,
        description: c.requiredBody,
        variant: "destructive",
      });
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("organization_applications").insert({
      ...form,
      user_id: user?.id ?? null,
      status: "pending",
    });
    setSubmitting(false);
    if (error) {
      toast({
        title: c.sendError,
        description: error.message,
        variant: "destructive",
      });
      return;
    }
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <main className="container mx-auto px-4 py-20 max-w-2xl">
        <Card className="text-center">
          <CardHeader>
            <div className="mx-auto h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center mb-3">
              <CheckCircle2 className="h-7 w-7 text-primary" />
            </div>
            <CardTitle className="text-2xl">{c.doneTitle}</CardTitle>
            <CardDescription>{c.doneBody}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => navigate("/")}>{c.home}</Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="container mx-auto px-4 py-12 max-w-3xl">
      <div className="mb-8 text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-foreground text-xs font-medium">
          <ShieldCheck className="h-3.5 w-3.5" /> {c.badge}
        </div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
          {c.title}
        </h1>
        <p className="text-muted-foreground max-w-xl mx-auto">{c.sub}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" /> {c.cardTitle}
          </CardTitle>
          <CardDescription>{c.cardSub}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-5">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="org">{c.org}</Label>
                <Input
                  id="org"
                  required
                  value={form.organization_name}
                  onChange={(e) => set("organization_name", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="industry">{c.industry}</Label>
                <Input
                  id="industry"
                  value={form.industry}
                  onChange={(e) => set("industry", e.target.value)}
                  placeholder={c.industryPh}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="size">{c.size}</Label>
                <Select
                  value={form.size_range}
                  onValueChange={(v) => set("size_range", v)}
                >
                  <SelectTrigger id="size">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1-10">1-10</SelectItem>
                    <SelectItem value="11-50">11-50</SelectItem>
                    <SelectItem value="51-200">51-200</SelectItem>
                    <SelectItem value="201-500">201-500</SelectItem>
                    <SelectItem value="500+">500+</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="city">{c.city}</Label>
                <Input
                  id="city"
                  value={form.city}
                  onChange={(e) => set("city", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="web">{c.web}</Label>
                <Input
                  id="web"
                  type="url"
                  value={form.website}
                  onChange={(e) => set("website", e.target.value)}
                  placeholder="https://…"
                />
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="ice">ICE</Label>
                <Input
                  id="ice"
                  value={form.ice}
                  onChange={(e) => set("ice", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rc">RC</Label>
                <Input
                  id="rc"
                  value={form.rc_number}
                  onChange={(e) => set("rc_number", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="if">IF</Label>
                <Input
                  id="if"
                  value={form.if_number}
                  onChange={(e) => set("if_number", e.target.value)}
                />
              </div>
            </div>

            <div className="border-t pt-5 grid md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="cn">{c.contact}</Label>
                <Input
                  id="cn"
                  required
                  value={form.contact_name}
                  onChange={(e) => set("contact_name", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ce">{c.email}</Label>
                <Input
                  id="ce"
                  type="email"
                  required
                  value={form.contact_email}
                  onChange={(e) => set("contact_email", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp">{c.phone}</Label>
                <Input
                  id="cp"
                  type="tel"
                  value={form.contact_phone}
                  onChange={(e) => set("contact_phone", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="seats">{c.seats}</Label>
                <Input
                  id="seats"
                  type="number"
                  min={1}
                  value={form.desired_seats}
                  onChange={(e) =>
                    set("desired_seats", parseInt(e.target.value || "10", 10))
                  }
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="uc">{c.useCase}</Label>
              <Input
                id="uc"
                value={form.use_case}
                onChange={(e) => set("use_case", e.target.value)}
                placeholder={c.useCasePh}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="msg">{c.message}</Label>
              <Textarea
                id="msg"
                rows={4}
                value={form.message}
                onChange={(e) => set("message", e.target.value)}
                placeholder={c.messagePh}
              />
            </div>

            <p className="text-xs text-muted-foreground">{c.law}</p>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 me-2 animate-spin" /> {c.sending}
                </>
              ) : (
                c.submit
              )}
            </Button>
            <PrivacyNotice />
          </form>
        </CardContent>
      </Card>
    </main>
  );
};

export default ApplyOrganization;
