// Exam centre copy in fr / en / ar (other locales fall back to French).
import { useLocale } from "@/contexts/LocaleContext";
import type { Lang, Reason, Step, WindowState } from "./exams";

const fr = {
  lang: "fr" as Lang,
  dateLocale: "fr-FR",
  eyebrow: "Certification U.Psy",
  title: "Centre d'examens",
  subtitle:
    "Vos examens de certification, leurs critères, vos sessions, vos paiements et vos certificats, au même endroit.",
  statCerts: "Certifications",
  statActive: "En cours",
  statNext: "Prochaine session",
  none: "—",
  signIn: "Connectez-vous pour voir votre éligibilité et vous inscrire.",
  signInCta: "Se connecter",
  empty: "Aucun examen n'est ouvert pour le moment.",
  emptyHelp:
    "Les prochaines sessions seront annoncées ici et dans la newsletter.",
  loadError: "Le centre d'examens n'a pas pu se charger. Réessayez.",
  organizer: { upsy: "U.Psy", lsspm: "LSSPM × U.Psy" } as Record<
    string,
    string
  >,
  level: {
    foundation: "Fondamental",
    professional: "Professionnel",
    expert: "Expert",
  } as Record<string, string>,
  facts: {
    questions: (n: number) => `${n} questions`,
    minutes: (n: number) => `${n} min`,
    pass: (n: number) => `Réussite à ${n} %`,
    attempts: (n: number) => (n === 1 ? "1 tentative" : `${n} tentatives`),
    validity: (n: number) =>
      n % 12 === 0
        ? `Valable ${n / 12} an${n > 12 ? "s" : ""}`
        : `Valable ${n} mois`,
    cpd: (n: number) => `${n} h de formation continue`,
  },
  criteria: "Critères d'évaluation",
  steps: {
    eligibility: "Éligibilité",
    registration: "Inscription",
    payment: "Paiement",
    exam: "Examen",
    certificate: "Certificat",
  } as Record<Step, string>,
  checks: {
    profile: (p: string) => `Profil : ${p}`,
    membership: "Membre actif de la Ligue",
    training: (t: string) => `Formation : ${t}`,
    attempts: (used: number, max: number) => `Tentatives : ${used} / ${max}`,
  },
  profiles: {
    psychologist: "psychologue",
    coach: "coach",
    athlete: "sportif",
    organization: "organisation",
    league: "Ligue",
    user: "membre U.Psy",
    admin: "équipe",
  } as Record<string, string>,
  reasons: {
    sign_in: "Connectez-vous pour vérifier votre éligibilité.",
    profile: "Cet examen est réservé à un autre profil.",
    members_only: "Réservé aux membres actifs de la Ligue.",
    training_enrolled: "Inscrivez-vous d'abord à la formation associée.",
    training_completed: "Terminez d'abord la formation associée.",
    attempts_used: "Vous avez utilisé toutes vos tentatives.",
    certified: "Vous êtes déjà certifié·e.",
  } as Record<Reason, string>,
  openTraining: "Continuer la formation",
  price: "Frais d'examen",
  memberPrice: (n: string) => `${n} pour les membres de la Ligue`,
  free: "Gratuit",
  sessions: "Sessions",
  noSession: "Aucune session ouverte aux inscriptions pour le moment.",
  seats: (n: number) => (n === 1 ? "1 place" : `${n} places`),
  full: "Complet",
  regCloses: (d: string) => `Inscriptions jusqu'au ${d}`,
  register: "S'inscrire",
  windowState: {
    upcoming: "À venir",
    registration_closed: "Inscriptions closes",
    open: "Session ouverte",
    closed: "Terminée",
  } as Record<WindowState, string>,
  yourSession: "Votre session",
  opensIn: (d: number, h: number, m: number) =>
    d > 0
      ? `Ouvre dans ${d} j ${h} h`
      : h > 0
        ? `Ouvre dans ${h} h ${m} min`
        : `Ouvre dans ${m} min`,
  start: "Commencer l'examen",
  resume: "Reprendre l'examen",
  cancel: "Annuler l'inscription",
  cancelConfirm: "Annuler cette inscription ? La place sera libérée.",
  pay: {
    title: "Paiement par virement",
    text: "Faites un virement du montant ci-dessous en indiquant la référence, puis saisissez la référence de votre virement.",
    amount: "Montant",
    holder: "Titulaire",
    bank: "Banque",
    rib: "RIB",
    ref: "Référence à indiquer",
    yourRef: "Référence de votre virement",
    send: "Envoyer",
    sent: "Référence reçue : nous vérifions votre virement (en général sous 48 h ouvrées).",
    rejected: (n: string | null) =>
      `Virement non confirmé${n ? ` : ${n}` : ""}. Vérifiez la référence et renvoyez-la.`,
    confirmed: "Paiement confirmé",
    receipt: (n: string) => `Reçu n° ${n}`,
  },
  attempt: {
    under_review:
      "Copie en relecture par l'équipe pédagogique. Le résultat vous sera communiqué.",
    passed: (s: number) => `Réussi · ${s} %`,
    failed: (s: number) => `Non validé · ${s} %`,
    voided: "Tentative annulée après relecture.",
    in_progress: "Examen en cours",
  },
  certificate: "Certificat",
  certNumber: (n: string) => `N° ${n}`,
  certExpires: (d: string) => `Valable jusqu'au ${d}`,
  viewCerts: "Voir mes certificats",
  results: {
    registered: "Inscription enregistrée.",
    payment_required: "Inscription enregistrée : il reste le paiement.",
    not_eligible: "Vous n'êtes pas encore éligible à cet examen.",
    already_registered: "Vous avez déjà une session en cours pour cet examen.",
    full: "Cette session est complète.",
    closed: "Les inscriptions à cette session sont closes.",
    unavailable: "Cette session n'est plus disponible.",
  } as Record<string, string>,
  error: "L'action n'a pas abouti. Réessayez.",
  rulesTitle: "Comment se passe l'examen",
  rules: [
    "En ligne, dans la fenêtre de la session, sur ordinateur ou téléphone.",
    "Le chronomètre est tenu par le serveur : il continue même si vous fermez la page.",
    "Vos réponses sont enregistrées sur l'appareil et envoyées dès que la connexion revient.",
    "Changer d'onglet, quitter le plein écran ou coller du texte est signalé à l'équipe, qui relit chaque signalement. Rien n'est sanctionné automatiquement.",
  ],
};

export type ExamCopy = typeof fr;

const en: ExamCopy = {
  ...fr,
  lang: "en",
  dateLocale: "en-GB",
  eyebrow: "U.Psy certification",
  title: "Exam centre",
  subtitle:
    "Your certification exams, their criteria, your sessions, payments and certificates, in one place.",
  statCerts: "Certifications",
  statActive: "In progress",
  statNext: "Next session",
  signIn: "Sign in to see your eligibility and register.",
  signInCta: "Sign in",
  empty: "No exam is open right now.",
  emptyHelp: "Upcoming sessions will be announced here and in the newsletter.",
  loadError: "The exam centre could not load. Please try again.",
  level: {
    foundation: "Foundation",
    professional: "Professional",
    expert: "Expert",
  },
  facts: {
    questions: (n) => `${n} questions`,
    minutes: (n) => `${n} min`,
    pass: (n) => `Pass mark ${n}%`,
    attempts: (n) => (n === 1 ? "1 attempt" : `${n} attempts`),
    validity: (n) =>
      n % 12 === 0
        ? `Valid ${n / 12} year${n > 12 ? "s" : ""}`
        : `Valid ${n} months`,
    cpd: (n) => `${n} CPD hours`,
  },
  criteria: "Assessment criteria",
  steps: {
    eligibility: "Eligibility",
    registration: "Registration",
    payment: "Payment",
    exam: "Exam",
    certificate: "Certificate",
  },
  checks: {
    profile: (p) => `Profile: ${p}`,
    membership: "Active League member",
    training: (t) => `Training: ${t}`,
    attempts: (used, max) => `Attempts: ${used} / ${max}`,
  },
  profiles: {
    psychologist: "psychologist",
    coach: "coach",
    athlete: "athlete",
    organization: "organisation",
    league: "League",
    user: "U.Psy member",
    admin: "team",
  },
  reasons: {
    sign_in: "Sign in to check your eligibility.",
    profile: "This exam is for another profile.",
    members_only: "For active League members only.",
    training_enrolled: "Enrol in the linked training first.",
    training_completed: "Complete the linked training first.",
    attempts_used: "You have used all your attempts.",
    certified: "You are already certified.",
  },
  openTraining: "Continue the training",
  price: "Exam fee",
  memberPrice: (n) => `${n} for League members`,
  free: "Free",
  sessions: "Sessions",
  noSession: "No session is open for registration right now.",
  seats: (n) => (n === 1 ? "1 seat" : `${n} seats`),
  full: "Full",
  regCloses: (d) => `Registration until ${d}`,
  register: "Register",
  windowState: {
    upcoming: "Upcoming",
    registration_closed: "Registration closed",
    open: "Session open",
    closed: "Ended",
  },
  yourSession: "Your session",
  opensIn: (d, h, m) =>
    d > 0
      ? `Opens in ${d}d ${h}h`
      : h > 0
        ? `Opens in ${h}h ${m}min`
        : `Opens in ${m} min`,
  start: "Start the exam",
  resume: "Resume the exam",
  cancel: "Cancel registration",
  cancelConfirm: "Cancel this registration? The seat will be released.",
  pay: {
    title: "Payment by bank transfer",
    text: "Transfer the amount below quoting the reference, then enter your transfer reference.",
    amount: "Amount",
    holder: "Account holder",
    bank: "Bank",
    rib: "RIB",
    ref: "Reference to quote",
    yourRef: "Your transfer reference",
    send: "Send",
    sent: "Reference received: we are checking your transfer (usually within 2 working days).",
    rejected: (n) =>
      `Transfer not confirmed${n ? `: ${n}` : ""}. Check the reference and send it again.`,
    confirmed: "Payment confirmed",
    receipt: (n) => `Receipt no. ${n}`,
  },
  attempt: {
    under_review:
      "Your paper is being reviewed by the academic team. You will be told the result.",
    passed: (s) => `Passed · ${s}%`,
    failed: (s) => `Not passed · ${s}%`,
    voided: "Attempt voided after review.",
    in_progress: "Exam in progress",
  },
  certificate: "Certificate",
  certNumber: (n) => `No. ${n}`,
  certExpires: (d) => `Valid until ${d}`,
  viewCerts: "See my certificates",
  results: {
    registered: "Registration saved.",
    payment_required: "Registration saved: payment is the last step.",
    not_eligible: "You are not eligible for this exam yet.",
    already_registered: "You already have a session in progress for this exam.",
    full: "This session is full.",
    closed: "Registration for this session is closed.",
    unavailable: "This session is no longer available.",
  },
  error: "That didn't work. Please try again.",
  rulesTitle: "How the exam works",
  rules: [
    "Online, within the session window, on a computer or phone.",
    "The timer is kept by the server: it keeps running if you close the page.",
    "Your answers are saved on your device and sent as soon as you are back online.",
    "Switching tabs, leaving full screen or pasting text is flagged to the team, who review every flag. Nothing is penalised automatically.",
  ],
};

const ar: ExamCopy = {
  ...fr,
  lang: "ar",
  dateLocale: "ar-MA",
  eyebrow: "شهادات U.Psy",
  title: "مركز الامتحانات",
  subtitle:
    "امتحانات الشهادة ومعاييرها ودوراتك ومدفوعاتك وشهاداتك، في مكان واحد.",
  statCerts: "الشهادات",
  statActive: "قيد الإنجاز",
  statNext: "الدورة المقبلة",
  signIn: "سجّل الدخول لمعرفة أهليتك والتسجيل.",
  signInCta: "تسجيل الدخول",
  empty: "لا يوجد امتحان مفتوح حالياً.",
  emptyHelp: "سيُعلن عن الدورات المقبلة هنا وفي النشرة الإخبارية.",
  loadError: "تعذّر تحميل مركز الامتحانات. حاول مجدداً.",
  level: { foundation: "أساسي", professional: "مهني", expert: "خبير" },
  facts: {
    questions: (n) => `${n} سؤالاً`,
    minutes: (n) => `${n} دقيقة`,
    pass: (n) => `النجاح بـ ${n}٪`,
    attempts: (n) => (n === 1 ? "محاولة واحدة" : `${n} محاولات`),
    validity: (n) =>
      n % 12 === 0 ? `صالحة ${n / 12} سنة` : `صالحة ${n} شهراً`,
    cpd: (n) => `${n} ساعة تكوين مستمر`,
  },
  criteria: "معايير التقييم",
  steps: {
    eligibility: "الأهلية",
    registration: "التسجيل",
    payment: "الأداء",
    exam: "الامتحان",
    certificate: "الشهادة",
  },
  checks: {
    profile: (p) => `الملف: ${p}`,
    membership: "عضو نشط في العصبة",
    training: (t) => `التكوين: ${t}`,
    attempts: (used, max) => `المحاولات: ${used} / ${max}`,
  },
  profiles: {
    psychologist: "أخصائي نفسي",
    coach: "مدرب",
    athlete: "رياضي",
    organization: "مؤسسة",
    league: "العصبة",
    user: "عضو U.Psy",
    admin: "الفريق",
  },
  reasons: {
    sign_in: "سجّل الدخول للتحقق من أهليتك.",
    profile: "هذا الامتحان مخصص لملف آخر.",
    members_only: "مخصص للأعضاء النشطين في العصبة.",
    training_enrolled: "سجّل أولاً في التكوين المرتبط.",
    training_completed: "أكمل أولاً التكوين المرتبط.",
    attempts_used: "استنفدت جميع محاولاتك.",
    certified: "أنت حاصل على الشهادة مسبقاً.",
  },
  openTraining: "متابعة التكوين",
  price: "رسوم الامتحان",
  memberPrice: (n) => `${n} لأعضاء العصبة`,
  free: "مجاني",
  sessions: "الدورات",
  noSession: "لا توجد دورة مفتوحة للتسجيل حالياً.",
  seats: (n) => `${n} مقاعد`,
  full: "مكتملة",
  regCloses: (d) => `التسجيل إلى غاية ${d}`,
  register: "التسجيل",
  windowState: {
    upcoming: "قادمة",
    registration_closed: "التسجيل مغلق",
    open: "الدورة مفتوحة",
    closed: "انتهت",
  },
  yourSession: "دورتك",
  opensIn: (d, h, m) =>
    d > 0
      ? `تفتح بعد ${d} يوم و${h} ساعة`
      : h > 0
        ? `تفتح بعد ${h} ساعة و${m} دقيقة`
        : `تفتح بعد ${m} دقيقة`,
  start: "بدء الامتحان",
  resume: "متابعة الامتحان",
  cancel: "إلغاء التسجيل",
  cancelConfirm: "إلغاء هذا التسجيل؟ سيُحرَّر المقعد.",
  pay: {
    title: "الأداء بتحويل بنكي",
    text: "حوّل المبلغ أدناه مع ذكر المرجع، ثم أدخل مرجع تحويلك.",
    amount: "المبلغ",
    holder: "صاحب الحساب",
    bank: "البنك",
    rib: "رقم الحساب البنكي",
    ref: "المرجع الواجب ذكره",
    yourRef: "مرجع تحويلك",
    send: "إرسال",
    sent: "توصلنا بالمرجع: نتحقق من تحويلك (عادة خلال يومي عمل).",
    rejected: (n) =>
      `لم يُؤكَّد التحويل${n ? `: ${n}` : ""}. تحقق من المرجع وأعد إرساله.`,
    confirmed: "تم تأكيد الأداء",
    receipt: (n) => `وصل رقم ${n}`,
  },
  attempt: {
    under_review:
      "ورقتك قيد المراجعة من طرف الفريق البيداغوجي. ستُبلَّغ بالنتيجة.",
    passed: (s) => `ناجح · ${s}٪`,
    failed: (s) => `غير مُصادَق · ${s}٪`,
    voided: "أُلغيت المحاولة بعد المراجعة.",
    in_progress: "الامتحان جارٍ",
  },
  certificate: "الشهادة",
  certNumber: (n) => `رقم ${n}`,
  certExpires: (d) => `صالحة إلى غاية ${d}`,
  viewCerts: "عرض شهاداتي",
  results: {
    registered: "تم تسجيلك.",
    payment_required: "تم تسجيلك: يتبقى الأداء.",
    not_eligible: "لست مؤهلاً لهذا الامتحان بعد.",
    already_registered: "لديك دورة جارية لهذا الامتحان.",
    full: "هذه الدورة مكتملة.",
    closed: "التسجيل في هذه الدورة مغلق.",
    unavailable: "هذه الدورة لم تعد متاحة.",
  },
  error: "لم ينجح الإجراء. حاول مجدداً.",
  rulesTitle: "كيف يجري الامتحان",
  rules: [
    "عن بعد، خلال فترة الدورة، على الحاسوب أو الهاتف.",
    "يضبط الخادم المؤقِّت: يستمر حتى لو أغلقت الصفحة.",
    "تُحفظ إجاباتك على جهازك وتُرسل فور عودة الاتصال.",
    "يُبلَّغ الفريق بتغيير النافذة أو الخروج من ملء الشاشة أو لصق نص، ويراجع كل تنبيه. لا عقوبة تلقائية.",
  ],
};

export function useExamCopy(): ExamCopy {
  const { locale } = useLocale();
  return locale === "ar" ? ar : locale === "en" ? en : fr;
}
