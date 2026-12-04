// Inbox copy in fr / en / ar (Berber falls back to French).
import { useLocale } from "@/contexts/LocaleContext";
import type { InboxGroup, Owner } from "./inbox";

const fr = {
  dateLocale: "fr-FR",
  title: "Boîte de réception",
  subtitle: "Tout ce qui attend une décision, au même endroit.",
  leagueSubtitle: "Les dossiers de la Ligue qui attendent une décision.",
  waiting: (n: number) =>
    n === 0
      ? "Rien en attente"
      : n === 1
        ? "1 élément en attente"
        : `${n} éléments en attente`,
  owner: { all: "Tout", mine: "À moi", unassigned: "Non attribué" } as Record<
    Owner,
    string
  >,
  allGroups: "Tous",
  groups: {
    applications: "Candidatures",
    payments: "Paiements",
    messages: "Messages",
    compliance: "Conformité",
    league: "Ligue",
  } as Record<InboxGroup, string>,
  kinds: {
    psy_application: "Candidature psychologue",
    org_application: "Demande d'organisation",
    recruitment_file: "Dossier de recrutement",
    proposal_request: "Demande de proposition",
    contact_message: "Message de contact",
    support_ticket: "Ticket support",
    payment_proof: "Preuve de paiement",
    webinar_payment: "Virement webinaire",
    exam_payment: "Inscription examen",
    publication_order: "Commande de publication",
    data_request: "Demande loi 09-08 / RGPD",
    league_membership: "Adhésion Ligue",
    league_payment: "Paiement Ligue",
    league_commitment: "Document légalisé",
    league_contribution: "Contribution",
    passport_entry: "Entrée passeport",
  } as Record<string, string>,
  age: (d: number) =>
    d === 0 ? "aujourd'hui" : d === 1 ? "hier" : `il y a ${d} j`,
  stale: "En attente depuis longtemps",
  due: { overdue: "Échéance dépassée", soon: "Échéance proche" },
  dueOn: (d: string) => `Échéance ${d}`,
  verify: "Valider",
  reject: "Refuser",
  open: "Ouvrir",
  reply: "Répondre",
  more: "Plus",
  assignMe: "Me l'attribuer",
  assignTo: (n: string) => `Attribuer à ${n}`,
  unassign: "Retirer l'attribution",
  assignedTo: (n: string) => `Attribué à ${n}`,
  addNote: "Ajouter une note",
  editNote: "Modifier la note",
  done: "Terminé",
  doneToast: "Marqué comme terminé",
  undo: "Annuler",
  verifiedToast: "Validé",
  rejectedToast: "Refusé",
  error: "L'action n'a pas abouti. Réessayez.",
  rejectTitle: "Motif du refus",
  rejectHelp: "Ce motif est communiqué à la personne concernée.",
  noteTitle: "Note interne",
  noteHelp: "Visible seulement par l'équipe.",
  save: "Enregistrer",
  cancel: "Annuler",
  confirmReject: "Refuser",
  empty: "Tout est à jour.",
  emptyHelp:
    "Les nouvelles candidatures, paiements et messages apparaîtront ici, avec une alerte par e-mail.",
  emptyFiltered: "Rien dans ce filtre.",
  forbidden:
    "Cette page est réservée à l'équipe U.Psy et aux évaluateurs de la Ligue.",
  refresh: "Actualiser",
  mad: (n: number) => `${n.toLocaleString("fr-FR")} MAD`,
};

type Copy = typeof fr;

const en: Copy = {
  ...fr,
  dateLocale: "en-GB",
  title: "Inbox",
  subtitle: "Everything waiting on a decision, in one place.",
  leagueSubtitle: "League files waiting on a decision.",
  waiting: (n) =>
    n === 0
      ? "Nothing waiting"
      : n === 1
        ? "1 item waiting"
        : `${n} items waiting`,
  owner: { all: "All", mine: "Mine", unassigned: "Unassigned" },
  allGroups: "All",
  groups: {
    applications: "Applications",
    payments: "Payments",
    messages: "Messages",
    compliance: "Compliance",
    league: "League",
  },
  kinds: {
    psy_application: "Psychologist application",
    org_application: "Organisation request",
    recruitment_file: "Recruitment file",
    proposal_request: "Proposal request",
    contact_message: "Contact message",
    support_ticket: "Support ticket",
    payment_proof: "Payment proof",
    webinar_payment: "Webinar transfer",
    exam_payment: "Exam registration",
    publication_order: "Publication order",
    data_request: "Data-protection request",
    league_membership: "League membership",
    league_payment: "League payment",
    league_commitment: "Legalized document",
    league_contribution: "Contribution",
    passport_entry: "Passport entry",
  },
  age: (d) => (d === 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`),
  stale: "Waiting a long time",
  due: { overdue: "Overdue", soon: "Due soon" },
  dueOn: (d) => `Due ${d}`,
  verify: "Approve",
  reject: "Reject",
  open: "Open",
  reply: "Reply",
  more: "More",
  assignMe: "Assign to me",
  assignTo: (n) => `Assign to ${n}`,
  unassign: "Unassign",
  assignedTo: (n) => `Assigned to ${n}`,
  addNote: "Add a note",
  editNote: "Edit note",
  done: "Done",
  doneToast: "Marked as done",
  undo: "Undo",
  verifiedToast: "Approved",
  rejectedToast: "Rejected",
  error: "That didn't work. Please try again.",
  rejectTitle: "Reason for rejecting",
  rejectHelp: "This reason is sent to the person.",
  noteTitle: "Internal note",
  noteHelp: "Only the team can see it.",
  save: "Save",
  cancel: "Cancel",
  confirmReject: "Reject",
  empty: "You're all caught up.",
  emptyHelp:
    "New applications, payments and messages will appear here, with an email alert.",
  emptyFiltered: "Nothing in this filter.",
  forbidden: "This page is for the U.Psy team and League reviewers.",
  refresh: "Refresh",
  mad: (n) => `${n.toLocaleString("en-GB")} MAD`,
};

const ar: Copy = {
  ...fr,
  dateLocale: "ar-MA",
  title: "صندوق الوارد",
  subtitle: "كل ما ينتظر قراراً، في مكان واحد.",
  leagueSubtitle: "ملفات العصبة التي تنتظر قراراً.",
  waiting: (n) =>
    n === 0
      ? "لا شيء في الانتظار"
      : n === 1
        ? "عنصر واحد في الانتظار"
        : `${n} عناصر في الانتظار`,
  owner: { all: "الكل", mine: "المسندة إليّ", unassigned: "غير مسندة" },
  allGroups: "الكل",
  groups: {
    applications: "الترشيحات",
    payments: "المدفوعات",
    messages: "الرسائل",
    compliance: "المطابقة",
    league: "العصبة",
  },
  kinds: {
    psy_application: "ترشيح أخصائي نفسي",
    org_application: "طلب مؤسسة",
    recruitment_file: "ملف توظيف",
    proposal_request: "طلب عرض",
    contact_message: "رسالة تواصل",
    support_ticket: "طلب دعم",
    payment_proof: "إثبات دفع",
    webinar_payment: "تحويل ندوة",
    exam_payment: "تسجيل في امتحان",
    publication_order: "طلب منشور",
    data_request: "طلب حماية المعطيات (09-08)",
    league_membership: "انخراط في العصبة",
    league_payment: "دفعة العصبة",
    league_commitment: "وثيقة مصادق عليها",
    league_contribution: "مساهمة",
    passport_entry: "مدخل جواز المسار",
  },
  age: (d) => (d === 0 ? "اليوم" : d === 1 ? "أمس" : `منذ ${d} أيام`),
  stale: "في الانتظار منذ مدة",
  due: { overdue: "تجاوز الأجل", soon: "الأجل قريب" },
  dueOn: (d) => `الأجل ${d}`,
  verify: "قبول",
  reject: "رفض",
  open: "فتح",
  reply: "رد",
  more: "المزيد",
  assignMe: "إسناده إليّ",
  assignTo: (n) => `إسناده إلى ${n}`,
  unassign: "إلغاء الإسناد",
  assignedTo: (n) => `مسند إلى ${n}`,
  addNote: "إضافة ملاحظة",
  editNote: "تعديل الملاحظة",
  done: "تم",
  doneToast: "عُلِّم كمنجز",
  undo: "تراجع",
  verifiedToast: "تم القبول",
  rejectedToast: "تم الرفض",
  error: "لم ينجح الإجراء. حاول مجدداً.",
  rejectTitle: "سبب الرفض",
  rejectHelp: "يُبلَّغ هذا السبب إلى المعني بالأمر.",
  noteTitle: "ملاحظة داخلية",
  noteHelp: "يراها الفريق فقط.",
  save: "حفظ",
  cancel: "إلغاء",
  confirmReject: "رفض",
  empty: "كل شيء محيَّن.",
  emptyHelp:
    "ستظهر هنا الترشيحات والمدفوعات والرسائل الجديدة، مع تنبيه بالبريد الإلكتروني.",
  emptyFiltered: "لا شيء في هذا التصفية.",
  forbidden: "هذه الصفحة مخصصة لفريق U.Psy ومقيّمي العصبة.",
  refresh: "تحديث",
  mad: (n) => `${n.toLocaleString("ar-MA")} درهم`,
};

export type InboxCopy = Copy;

export function useInboxCopy(): Copy {
  const { locale } = useLocale();
  return locale === "ar" ? ar : locale === "en" ? en : fr;
}
