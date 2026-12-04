// Copy of the League's public page (/ligue), in fr / en / ar. Facts only
// from what the League already publishes on U.Psy (rules, divisions,
// membership); the divisions and exam sessions come live from the database.
import { useLocale } from "@/contexts/LocaleContext";

const fr = {
  lang: "fr" as "fr" | "en" | "ar",
  eyebrow: "LSSPM",
  title: "Ligue des Spécialistes de la Santé Psychique et Mentale",
  lead: "La Ligue réunit les spécialistes de la santé psychique et mentale autour d'une même exigence : une pratique éthique, supervisée et reconnue par les pairs.",
  join: "Rejoindre la Ligue",
  contact: "Écrire à la Ligue",
  nav: {
    mission: "Mission",
    divisions: "Pôles",
    exams: "Certifications",
    training: "Formation",
    documents: "Documents",
    contact: "Contact",
  },
  missionKicker: "Mission",
  missionTitle: "Une profession exigeante, portée par ses pairs.",
  mission: [
    {
      title: "Éthique",
      text: "Chaque membre signe le règlement intérieur, la charte éthique et une déclaration sur l'honneur.",
    },
    {
      title: "Supervision",
      text: "Supervision et intervision entre pairs, pour la qualité de la pratique clinique.",
    },
    {
      title: "Reconnaissance",
      text: "Une carte de membre vérifiable par QR code, une attestation et des contributions validées.",
    },
  ],
  divisionsKicker: "Organisation",
  divisionsTitle: "Quatre pôles d'action",
  divisionsLead:
    "Chaque membre choisit son pôle et y porte un projet personnel. La participation est évaluée chaque semestre.",
  evaluates: "Évalue la participation",
  examsKicker: "Certifications",
  examsTitle: "Examens et certifications de la Ligue",
  examsLead:
    "Des examens en ligne, surveillés, avec un certificat vérifiable. Les sessions sont ouvertes selon le profil et l'adhésion.",
  nextSession: "Prochaine session",
  noSession: "Session à annoncer",
  minutes: (n: number) => `${n} min`,
  membersOnly: "Réservé aux membres",
  seeExams: "Voir le centre d'examens",
  noExams: "Les prochaines certifications de la Ligue seront annoncées ici.",
  level: {
    foundation: "Fondamental",
    professional: "Professionnel",
    expert: "Expert",
  } as Record<string, string>,
  trainingKicker: "Formation continue",
  trainingTitle: "Webinaires, replays et certificats de présence",
  trainingText:
    "Les webinaires de la Ligue sont organisés avec U.Psy. Chaque présence compte dans la participation du membre.",
  trainingCta: "Programme de formation",
  documentsKicker: "Textes",
  documentsTitle: "Règlement intérieur, charte éthique, déclaration",
  documentsText:
    "Les textes qui engagent chaque membre, à lire avant d'adhérer.",
  documentsCta: "Lire les documents",
  joinKicker: "Adhésion",
  joinTitle: "Prêt(e) à rejoindre la Ligue ?",
  joinText:
    "Catégories, cotisations, parcours en six étapes et avantages des membres.",
  joinCta: "Découvrir l'adhésion",
  contactKicker: "Contact",
  contactTitle: "Écrire à la Ligue",
  contactLead:
    "Votre message est transmis directement aux responsables de la Ligue, qui vous répondent par email.",
  name: "Nom complet",
  email: "Email",
  phone: "Téléphone (facultatif)",
  message: "Votre message",
  send: "Envoyer",
  sending: "Envoi…",
  sent: "Message envoyé. La Ligue vous répond par email.",
  sendError: "L'envoi a échoué. Réessayez dans un instant.",
  invalid: "Vérifiez le nom, l'email et le message.",
  partner: "En partenariat avec U.Psy",
};
export type LeagueSiteCopy = typeof fr;

const en: LeagueSiteCopy = {
  lang: "en",
  eyebrow: "LSSPM",
  title: "League of Psychic and Mental Health Specialists",
  lead: "The League brings mental health specialists together around one standard: ethical, supervised practice recognised by peers.",
  join: "Join the League",
  contact: "Write to the League",
  nav: {
    mission: "Mission",
    divisions: "Divisions",
    exams: "Certifications",
    training: "Training",
    documents: "Documents",
    contact: "Contact",
  },
  missionKicker: "Mission",
  missionTitle: "A demanding profession, carried by its peers.",
  mission: [
    {
      title: "Ethics",
      text: "Every member signs the internal rules, the ethics charter and a sworn statement.",
    },
    {
      title: "Supervision",
      text: "Peer supervision and intervision, for the quality of clinical practice.",
    },
    {
      title: "Recognition",
      text: "A member card anyone can check by QR code, a certificate and validated contributions.",
    },
  ],
  divisionsKicker: "Organisation",
  divisionsTitle: "Four divisions",
  divisionsLead:
    "Each member chooses a division and leads a personal project in it. Participation is evaluated each semester.",
  evaluates: "Evaluates participation",
  examsKicker: "Certifications",
  examsTitle: "League exams and certifications",
  examsLead:
    "Proctored online exams with a verifiable certificate. Sessions open by profile and membership.",
  nextSession: "Next session",
  noSession: "Session to be announced",
  minutes: (n) => `${n} min`,
  membersOnly: "Members only",
  seeExams: "Open the exam centre",
  noExams: "The League's next certifications will be announced here.",
  level: {
    foundation: "Foundation",
    professional: "Professional",
    expert: "Expert",
  },
  trainingKicker: "Continuing education",
  trainingTitle: "Webinars, replays and attendance certificates",
  trainingText:
    "The League's webinars are run with U.Psy. Every attendance counts towards a member's participation.",
  trainingCta: "Training programme",
  documentsKicker: "Texts",
  documentsTitle: "Internal rules, ethics charter, sworn statement",
  documentsText: "The texts every member commits to, to read before joining.",
  documentsCta: "Read the documents",
  joinKicker: "Membership",
  joinTitle: "Ready to join the League?",
  joinText: "Categories, fees, the six-step journey and member benefits.",
  joinCta: "Explore membership",
  contactKicker: "Contact",
  contactTitle: "Write to the League",
  contactLead:
    "Your message goes straight to the League's officers, who reply by email.",
  name: "Full name",
  email: "Email",
  phone: "Phone (optional)",
  message: "Your message",
  send: "Send",
  sending: "Sending…",
  sent: "Message sent. The League will reply by email.",
  sendError: "Sending failed. Try again in a moment.",
  invalid: "Check the name, email and message.",
  partner: "In partnership with U.Psy",
};

const ar: LeagueSiteCopy = {
  lang: "ar",
  eyebrow: "LSSPM",
  title: "رابطة المختصين في الصحة النفسية والعقلية",
  lead: "تجمع الرابطة المختصين في الصحة النفسية والعقلية حول معيار واحد: ممارسة أخلاقية، خاضعة للإشراف، ومعترف بها من طرف الأقران.",
  join: "انضم إلى الرابطة",
  contact: "راسل الرابطة",
  nav: {
    mission: "الرسالة",
    divisions: "الأقطاب",
    exams: "الشهادات",
    training: "التكوين",
    documents: "الوثائق",
    contact: "اتصل بنا",
  },
  missionKicker: "الرسالة",
  missionTitle: "مهنة متطلبة يحملها أهلها.",
  mission: [
    {
      title: "الأخلاقيات",
      text: "يوقّع كل عضو النظام الداخلي وميثاق الأخلاقيات وتصريحاً بالشرف.",
    },
    {
      title: "الإشراف",
      text: "إشراف وتبادل بين الأقران من أجل جودة الممارسة الإكلينيكية.",
    },
    {
      title: "الاعتراف",
      text: "بطاقة عضوية يمكن التحقق منها برمز QR، وشهادة، ومساهمات مصادق عليها.",
    },
  ],
  divisionsKicker: "التنظيم",
  divisionsTitle: "أربعة أقطاب عمل",
  divisionsLead:
    "يختار كل عضو قطبه ويحمل فيه مشروعاً شخصياً. تُقيَّم المشاركة كل نصف سنة.",
  evaluates: "يقيّم المشاركة",
  examsKicker: "الشهادات",
  examsTitle: "امتحانات وشهادات الرابطة",
  examsLead:
    "امتحانات عبر الإنترنت تحت المراقبة، مع شهادة قابلة للتحقق. تُفتح الدورات حسب الملف والعضوية.",
  nextSession: "الدورة القادمة",
  noSession: "دورة سيُعلن عنها",
  minutes: (n) => `${n} دقيقة`,
  membersOnly: "للأعضاء فقط",
  seeExams: "مركز الامتحانات",
  noExams: "سيُعلن هنا عن الشهادات القادمة للرابطة.",
  level: {
    foundation: "أساسي",
    professional: "مهني",
    expert: "خبير",
  },
  trainingKicker: "التكوين المستمر",
  trainingTitle: "ندوات، تسجيلات وشهادات حضور",
  trainingText:
    "تُنظَّم ندوات الرابطة مع U.Psy. يُحتسب كل حضور في مشاركة العضو.",
  trainingCta: "برنامج التكوين",
  documentsKicker: "النصوص",
  documentsTitle: "النظام الداخلي، ميثاق الأخلاقيات، التصريح بالشرف",
  documentsText: "النصوص التي يلتزم بها كل عضو، للقراءة قبل الانضمام.",
  documentsCta: "قراءة الوثائق",
  joinKicker: "العضوية",
  joinTitle: "مستعد للانضمام إلى الرابطة؟",
  joinText: "الفئات، الاشتراكات، المسار في ست مراحل ومزايا الأعضاء.",
  joinCta: "اكتشف العضوية",
  contactKicker: "اتصل بنا",
  contactTitle: "راسل الرابطة",
  contactLead:
    "تصل رسالتك مباشرة إلى مسؤولي الرابطة، الذين يجيبونك عبر البريد الإلكتروني.",
  name: "الاسم الكامل",
  email: "البريد الإلكتروني",
  phone: "الهاتف (اختياري)",
  message: "رسالتك",
  send: "إرسال",
  sending: "جارٍ الإرسال…",
  sent: "تم إرسال الرسالة. ستجيبك الرابطة عبر البريد الإلكتروني.",
  sendError: "تعذّر الإرسال. حاول بعد لحظة.",
  invalid: "تحقق من الاسم والبريد الإلكتروني والرسالة.",
  partner: "بشراكة مع U.Psy",
};

export function useLeagueSiteCopy(): LeagueSiteCopy {
  const { locale } = useLocale();
  return locale === "ar" ? ar : locale === "en" ? en : fr;
}
