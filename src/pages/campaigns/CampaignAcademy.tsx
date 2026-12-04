import { useLocale } from "@/contexts/LocaleContext";
import CampaignLanding, { CampaignConfig } from "./CampaignLanding";

// U.Psy Academy go-to-market: the four hybrid training tracks. Every visual,
// brochure QR code and message links here with utm_* tags, which the lead
// form stores, so the admin CRM shows which post or channel brought each
// application. Campaign sources live in marketing/academy/.
const shared = {
  slug: "academy",
  source: "campaign_academy",
  audience: "specialist" as const,
  askPhone: true,
  askOrg: true,
};

const fr: CampaignConfig = {
  ...shared,
  seoTitle:
    "U.Psy Academy — Formations hybrides en psychologie du sport, clinique et leadership",
  seoDescription:
    "Quatre parcours certifiants, en présentiel et en ligne : psychologie du sport et de la performance, préparation mentale, résilience et leadership, pratique clinique avancée.",
  eyebrow: "U.Psy Academy · Programme hybride 2026-2027",
  headline: "Former l'excellence.",
  headlineAccent: "Ouvrir l'accès.",
  subheadline:
    "Quatre parcours pour les psychologues, les sportifs, les entraîneurs et les organisations : des journées en présentiel, des modules en ligne et une pratique supervisée sur la plateforme U.Psy.",
  offerLabel: "Première promotion · places limitées",
  bullets: [
    "01 · Certification en psychologie du sport et de la performance",
    "02 · Préparation mentale à la compétition",
    "03 · Résilience et leadership pour les organisations",
    "04 · Pratique clinique avancée, en lien avec la LSSPM",
    "Programme Ambassadeurs pour les psychologues certifiés",
  ],
  proof: [
    { number: "4", label: "Parcours certifiants" },
    { number: "3", label: "Formats : présentiel, en ligne, supervision" },
    { number: "4", label: "Langues de pratique" },
  ],
  primaryCta: { label: "Je candidate", href: "#" },
  formTitle: "Candidater à la première promotion",
  formSubtitle:
    "Laissez vos coordonnées et le parcours qui vous intéresse ; nous vous rappelons pour un court entretien.",
  successTitle: "Candidature reçue",
  successBody:
    "Nous vous contactons pour un court entretien. En attendant, téléchargez la brochure complète des quatre parcours.",
  successCta: {
    label: "Télécharger la brochure",
    href: "/campaign/academy/U.Psy-Academy-Brochure-FR.pdf",
  },
  labels: {
    name: "Nom complet",
    email: "Email",
    phone: "Téléphone / WhatsApp",
    org: "Parcours souhaité ou structure (facultatif)",
    whatsapp:
      "Recevoir aussi les nouvelles sur WhatsApp (facultatif, désinscription à tout moment).",
    consentBefore: "J'accepte de recevoir des messages de U.Psy et j'ai lu la",
    privacy: "politique de confidentialité",
    consentAfter: ". Données protégées par la loi 09-08 (CNDP).",
    noSpam: "Pas de spam. Désinscription en un clic dans chaque message.",
    errName: "Indiquez votre nom complet.",
    errEmail: "Saisissez une adresse e-mail valide.",
    errPhone: "Saisissez un numéro de téléphone valide.",
    errConsent: "Votre accord est nécessaire pour continuer (loi 09-08).",
    errTitle: "Une erreur est survenue",
    errRetry: "Veuillez réessayer dans un instant.",
  },
};

// The brochure exists in French only, so the English and Arabic pages say so.
const en: CampaignConfig = {
  ...shared,
  seoTitle: "U.Psy Academy: hybrid certified programmes",
  seoDescription:
    "Four certified tracks, in person and online: sport and performance psychology, mental preparation, resilience and leadership, advanced clinical practice.",
  eyebrow: "U.Psy Academy · Hybrid programme 2026-2027",
  headline: "Train for excellence.",
  headlineAccent: "Open the door.",
  subheadline:
    "Four tracks for psychologists, athletes, coaches and organisations: in-person days, online modules and supervised practice on the U.Psy platform.",
  offerLabel: "First cohort · limited places",
  bullets: [
    "01 · Certificate in sport and performance psychology",
    "02 · Mental preparation for competition",
    "03 · Resilience and leadership for organisations",
    "04 · Advanced clinical practice, with the LSSPM",
    "Ambassador programme for certified psychologists",
  ],
  proof: [
    { number: "4", label: "Certified tracks" },
    { number: "3", label: "Formats: in person, online, supervision" },
    { number: "4", label: "Languages of practice" },
  ],
  primaryCta: { label: "Apply now", href: "#" },
  formTitle: "Apply for the first cohort",
  formSubtitle:
    "Leave your details and the track you are interested in; we will call you back for a short interview.",
  successTitle: "Application received",
  successBody:
    "We will contact you for a short interview. Meanwhile, download the full brochure for the four tracks.",
  successCta: {
    label: "Download the brochure (French)",
    href: "/campaign/academy/U.Psy-Academy-Brochure-FR.pdf",
  },
  labels: {
    name: "Full name",
    email: "Email",
    phone: "Phone / WhatsApp",
    org: "Track of interest or organisation (optional)",
    whatsapp: "Also get news on WhatsApp (optional, unsubscribe at any time).",
    consentBefore: "I agree to receive messages from U.Psy and have read the",
    privacy: "privacy policy",
    consentAfter: ". Data protected under Law 09-08 (CNDP).",
    noSpam: "No spam. One-click unsubscribe in every message.",
    errName: "Enter your full name.",
    errEmail: "Enter a valid email address.",
    errPhone: "Enter a valid phone number.",
    errConsent: "Your consent is needed to continue (Law 09-08).",
    errTitle: "Something went wrong",
    errRetry: "Please try again in a moment.",
  },
};

const ar: CampaignConfig = {
  ...shared,
  seoTitle: "أكاديمية U.Psy: تكوينات هجينة بشهادة",
  seoDescription:
    "أربعة مسارات بشهادة، حضورياً وعن بعد: علم نفس الرياضة والأداء، التحضير الذهني، المرونة والقيادة، الممارسة الإكلينيكية المتقدمة.",
  eyebrow: "أكاديمية U.Psy · برنامج هجين 2026-2027",
  headline: "نكوّن للتميّز.",
  headlineAccent: "ونفتح الأبواب.",
  subheadline:
    "أربعة مسارات للأخصائيين النفسيين والرياضيين والمدربين والمؤسسات: أيام حضورية، ووحدات عبر الإنترنت، وممارسة تحت الإشراف على منصة U.Psy.",
  offerLabel: "الفوج الأول · المقاعد محدودة",
  bullets: [
    "01 · شهادة في علم نفس الرياضة والأداء",
    "02 · التحضير الذهني للمنافسة",
    "03 · المرونة والقيادة للمؤسسات",
    "04 · الممارسة الإكلينيكية المتقدمة، بشراكة مع LSSPM",
    "برنامج السفراء للأخصائيين الحاصلين على الشهادة",
  ],
  proof: [
    { number: "4", label: "مسارات بشهادة" },
    { number: "3", label: "صيغ: حضورياً، عن بعد، إشراف" },
    { number: "4", label: "لغات للممارسة" },
  ],
  primaryCta: { label: "أقدّم ترشيحي", href: "#" },
  formTitle: "الترشح للفوج الأول",
  formSubtitle:
    "اترك معلوماتك والمسار الذي يهمك، وسنعاود الاتصال بك لمقابلة قصيرة.",
  successTitle: "تم استلام ترشيحك",
  successBody:
    "سنتصل بك لمقابلة قصيرة. في الأثناء، حمّل الكتيّب الكامل للمسارات الأربعة.",
  successCta: {
    label: "تحميل الكتيّب (بالفرنسية)",
    href: "/campaign/academy/U.Psy-Academy-Brochure-FR.pdf",
  },
  labels: {
    name: "الاسم الكامل",
    email: "البريد الإلكتروني",
    phone: "الهاتف / واتساب",
    org: "المسار المرغوب أو المؤسسة (اختياري)",
    whatsapp:
      "توصّل بالمستجدات على واتساب أيضًا (اختياري، يمكن الإلغاء في أي وقت).",
    consentBefore: "أوافق على تلقي رسائل من U.Psy وقرأت",
    privacy: "سياسة الخصوصية",
    consentAfter: ". بيانات محمية بموجب القانون 09-08 (CNDP).",
    noSpam: "بدون رسائل مزعجة. إلغاء الاشتراك بنقرة في كل رسالة.",
    errName: "أدخل اسمك الكامل.",
    errEmail: "أدخل بريدا إلكترونيا صحيحا.",
    errPhone: "أدخل رقم هاتف صحيحا.",
    errConsent: "موافقتك ضرورية للمتابعة (القانون 09-08).",
    errTitle: "حدث خطأ",
    errRetry: "يرجى المحاولة بعد لحظات.",
  },
};

export default function CampaignAcademy() {
  const { locale } = useLocale();
  const config = locale === "en" ? en : locale === "ar" ? ar : fr;
  return <CampaignLanding config={config} />;
}
