/**
 * Access to a training cohort: a one-click sign-in link for a trainer,
 * coordinator or participant, sent by cohort-invite. FR / EN / AR.
 */
import {
  button,
  callout,
  details,
  escapeHtml,
  fallbackLink,
  type Locale,
  normaliseLocale,
  p,
  renderEmail,
  toText,
} from "./layout.ts";

export type CohortRole = "coordinator" | "trainer" | "participant";

const T = {
  fr: {
    roles: {
      coordinator: "Coordinateur·rice",
      trainer: "Formateur·rice",
      participant: "Participant·e",
    },
    subject: (staff: boolean, t: string) =>
      staff
        ? `Votre accès formateur : ${t}`
        : `Votre accès à la formation : ${t}`,
    eyebrow: (staff: boolean) => (staff ? "Accès formateur" : "Formation"),
    title: (staff: boolean) =>
      staff
        ? "Votre espace formateur est ouvert"
        : "Votre espace de formation est ouvert",
    intro: (staff: boolean, t: string) =>
      staff
        ? `Vous avez accès à « ${t} ». Votre espace réunit le planning des séances, le QR code de présence à afficher en salle, la feuille de présence, les supports et les notes aux participants.`
        : `Vous êtes inscrit·e à « ${t} ». Votre espace réunit le planning, les liens de connexion, les supports et votre présence (code donné par le formateur à chaque séance).`,
    cta: "Ouvrir mon espace",
    rows: ["Formation", "Organisée par", "Votre rôle"],
    note: "Ce lien vous connecte directement : il est personnel et ne sert qu'une fois. Une fois connecté·e, choisissez un mot de passe depuis votre espace.",
    expired:
      "Lien expiré ? Connectez-vous avec cette adresse (« Mot de passe oublié » si besoin) :",
  },
  en: {
    roles: {
      coordinator: "Coordinator",
      trainer: "Trainer",
      participant: "Participant",
    },
    subject: (staff: boolean, t: string) =>
      staff ? `Your trainer access: ${t}` : `Your training access: ${t}`,
    eyebrow: (staff: boolean) => (staff ? "Trainer access" : "Training"),
    title: (staff: boolean) =>
      staff ? "Your trainer space is open" : "Your training space is open",
    intro: (staff: boolean, t: string) =>
      staff
        ? `You have access to “${t}”. Your space holds the session schedule, the attendance QR code to show in the room, the attendance sheet, materials and notes to participants.`
        : `You are enrolled in “${t}”. Your space holds the schedule, join links, materials and your attendance (code given by the trainer at each session).`,
    cta: "Open my space",
    rows: ["Training", "Organised by", "Your role"],
    note: "This link signs you in directly: it is personal and works once. Once signed in, choose a password from your space.",
    expired:
      "Link expired? Sign in with this address (use “Forgot password” if needed):",
  },
  ar: {
    roles: {
      coordinator: "منسق(ة)",
      trainer: "مكوّن(ة)",
      participant: "مشارك(ة)",
    },
    subject: (staff: boolean, t: string) =>
      staff ? `ولوجك كمكوّن: ${t}` : `ولوجك إلى التكوين: ${t}`,
    eyebrow: (staff: boolean) => (staff ? "ولوج المكوّن" : "التكوين"),
    title: (staff: boolean) =>
      staff ? "فضاء المكوّن مفتوح" : "فضاء التكوين مفتوح",
    intro: (staff: boolean, t: string) =>
      staff
        ? `لديك ولوج إلى «${t}». يضم فضاؤك جدول الحصص، ورمز QR للحضور لعرضه في القاعة، وورقة الحضور، والمراجع، والملاحظات للمشاركين.`
        : `أنت مسجل(ة) في «${t}». يضم فضاؤك الجدول، وروابط الاتصال، والمراجع، وحضورك (رمز يعطيه المكوّن في كل حصة).`,
    cta: "افتح فضائي",
    rows: ["التكوين", "تنظيم", "دورك"],
    note: "هذا الرابط يُدخلك مباشرة: إنه شخصي ويُستعمل مرة واحدة. بعد الدخول، اختر كلمة مرور من فضائك.",
    expired:
      "انتهت صلاحية الرابط؟ سجّل الدخول بهذا العنوان (استعمل «نسيت كلمة المرور» عند الحاجة):",
  },
} as const;

const ORGANIZERS: Record<string, string> = {
  lsspm: "LSSPM",
  upsy: "U.Psy",
};

export function buildCohortAccessEmail(o: {
  locale: unknown;
  role: CohortRole;
  programTitle: string;
  organizer: string;
  partner?: string | null;
  actionUrl: string;
  signInUrl: string;
}): { subject: string; html: string; text: string } {
  const locale: Locale = normaliseLocale(o.locale);
  const c = T[locale];
  const staff = o.role !== "participant";
  const org = ORGANIZERS[o.organizer] ?? o.organizer;
  const html = renderEmail({
    locale,
    partner: o.organizer === "lsspm" ? "lsspm" : undefined,
    preheader: c.intro(staff, o.programTitle),
    eyebrow: c.eyebrow(staff),
    title: c.title(staff),
    body:
      p(c.intro(staff, o.programTitle), locale) +
      details(
        [
          [c.rows[0], o.programTitle],
          [c.rows[1], o.partner ? `${org} · ${o.partner}` : org],
          [c.rows[2], c.roles[o.role]],
        ],
        locale,
      ) +
      button(c.cta, o.actionUrl, locale) +
      callout(escapeHtml(c.note), locale) +
      fallbackLink(c.expired, o.signInUrl, locale),
  });
  return {
    subject: c.subject(staff, o.programTitle),
    html,
    text: toText(html),
  };
}
