// Search metadata for a URL, computed the same way on the server and in the
// browser: <html lang/dir>, title, description, canonical, hreflang
// alternates, robots. The root route renders it into the server HTML, so a
// crawler gets the right tags before any JavaScript runs.
import { SITE_URL } from "@/config/site";
import { MORE_PAGES, type PageCopy } from "./pages-more";

export type Lang = "en" | "fr" | "ar";
type L3 = Record<Lang, string>;

export interface PageSeo {
  lang: string;
  dir: "ltr" | "rtl";
  title: string;
  description: string;
  canonical: string;
  alternates: Array<{ hrefLang: string; href: string }>;
  ogLocale: string;
  noindex: boolean;
  /** True when this file has hand-written or data-driven copy for the page. */
  curated: boolean;
}

export const BRAND = " | U.Psy";

/** Head copy a route supplies from its loader data (see content.ts). */
export interface DynamicSeo {
  title: Partial<L3>;
  description: Partial<L3>;
  langs: Lang[];
}

// Hand-written for the pages people search for. Titles stay under ~60
// characters before the brand, descriptions under ~155.
const PAGES: Record<string, PageCopy> = {
  "/": {
    title: {
      fr: "Psychologue au Maroc et en ligne : réservez une séance",
      en: "Psychologists in Morocco and online: book a session",
      ar: "أخصائي نفسي في المغرب وعبر الإنترنت: احجز حصتك",
    },
    description: {
      fr: "Psychologues vérifiés au Maroc : séances au cabinet ou en visio, en darija, arabe, français ou anglais. Tarifs affichés, réservation en ligne.",
      en: "Verified psychologists in Morocco: in-office or video sessions in Darija, Arabic, French or English. Clear fees, online booking.",
      ar: "أخصائيون نفسيون موثوقون في المغرب: حصص في العيادة أو عبر الفيديو بالدارجة والعربية والفرنسية والإنجليزية. أسعار واضحة وحجز إلكتروني.",
    },
  },
  "/psychologists": {
    title: {
      fr: "Trouver un psychologue au Maroc, au cabinet ou en ligne",
      en: "Find a psychologist in Morocco, in person or online",
      ar: "ابحث عن أخصائي نفسي في المغرب، حضورياً أو عن بعد",
    },
    description: {
      fr: "Comparez les psychologues par ville, spécialité, langue et tarif. Casablanca, Rabat, Marrakech, Tanger et en visio partout. Réservez en ligne.",
      en: "Compare psychologists by city, specialty, language and fee. Casablanca, Rabat, Marrakech, Tangier, and by video anywhere. Book online.",
      ar: "قارن الأخصائيين النفسيين حسب المدينة والتخصص واللغة والسعر. الدار البيضاء والرباط ومراكش وطنجة، وعبر الفيديو من أي مكان.",
    },
  },
  "/get-matched": {
    title: {
      fr: "Quel psychologue choisir ? Orientation gratuite en 2 minutes",
      en: "Which psychologist is right for you? Free 2-minute match",
      ar: "أي أخصائي نفسي يناسبك؟ توجيه مجاني في دقيقتين",
    },
    description: {
      fr: "Répondez à quelques questions et recevez une sélection de psychologues adaptés à votre besoin, votre langue et votre budget.",
      en: "Answer a few questions and get psychologists matched to your need, your language and your budget.",
      ar: "أجب عن بضعة أسئلة واحصل على أخصائيين يناسبون حاجتك ولغتك وميزانيتك.",
    },
  },
  "/pricing": {
    title: {
      fr: "Tarifs des séances de psychologue au Maroc",
      en: "Psychologist session fees in Morocco",
      ar: "أسعار حصص الأخصائي النفسي في المغرب",
    },
    description: {
      fr: "Combien coûte une séance de psychologue au Maroc ? Tarifs en dirhams affichés par chaque praticien, paiement par virement, sans frais cachés.",
      en: "How much does a psychologist cost in Morocco? Each practitioner shows fees in dirhams; pay by transfer, no hidden costs.",
      ar: "كم تكلف حصة الأخصائي النفسي في المغرب؟ يعرض كل أخصائي سعره بالدرهم، والدفع بالتحويل دون رسوم خفية.",
    },
  },
  "/mental-performance": {
    title: {
      fr: "Préparation mentale et psychologie du sport au Maroc",
      en: "Sport psychology and mental performance in Morocco",
      ar: "التحضير الذهني وعلم النفس الرياضي في المغرب",
    },
    description: {
      fr: "Préparation mentale pour sportifs, équipes et dirigeants : concentration, confiance, gestion du stress de compétition, avec des psychologues du sport.",
      en: "Mental preparation for athletes, teams and leaders: focus, confidence, competition stress, with sport psychologists.",
      ar: "تحضير ذهني للرياضيين والفرق والقادة: التركيز والثقة وإدارة ضغط المنافسة مع أخصائيين في علم النفس الرياضي.",
    },
  },
  "/mental-toughness-athletes": {
    title: {
      fr: "Force mentale du sportif : méthode et accompagnement",
      en: "Mental toughness for athletes: method and coaching",
      ar: "الصلابة الذهنية للرياضي: منهج ومرافقة",
    },
    description: {
      fr: "Développer la force mentale en compétition : routines, visualisation, gestion de l'échec. Programme mené par des psychologues du sport.",
      en: "Build mental toughness for competition: routines, visualisation, handling setbacks. A programme led by sport psychologists.",
      ar: "تطوير الصلابة الذهنية في المنافسة: الروتين والتخيل وإدارة الإخفاق، ببرنامج يقوده أخصائيون في علم النفس الرياضي.",
    },
  },
  "/athlete-hub": {
    title: {
      fr: "Espace Athlète : préparation mentale au quotidien",
      en: "Athlete Hub: daily mental training",
      ar: "فضاء الرياضي: تدريب ذهني يومي",
    },
    description: {
      fr: "Check-in, objectifs, routine d'avant-compétition, journal et bilan mensuel, à partager avec votre psychologue du sport.",
      en: "Check-ins, goals, pre-competition routine, journal and monthly report, shareable with your sport psychologist.",
      ar: "تقييم يومي وأهداف وروتين ما قبل المنافسة ومذكرات وتقرير شهري، للمشاركة مع أخصائيك.",
    },
  },
  "/for-organizations": {
    title: {
      fr: "Santé mentale au travail : programme pour entreprises",
      en: "Workplace mental health programme for companies in Morocco",
      ar: "الصحة النفسية في العمل: برنامج للشركات في المغرب",
    },
    description: {
      fr: "Soutien psychologique des salariés, prévention du burn-out, indicateurs anonymisés et facturation conforme au Maroc.",
      en: "Psychological support for employees, burnout prevention, anonymised indicators and Morocco-compliant invoicing.",
      ar: "دعم نفسي للموظفين والوقاية من الاحتراق المهني ومؤشرات مجهولة الهوية وفوترة مطابقة للقانون المغربي.",
    },
  },
  "/apply": {
    title: {
      fr: "Psychologues : rejoignez U.Psy et recevez des patients",
      en: "Psychologists: join U.Psy and receive patients",
      ar: "الأخصائيون النفسيون: انضموا إلى U.Psy واستقبلوا المرضى",
    },
    description: {
      fr: "Déposez votre dossier, faites-le vérifier et publiez votre profil. Réservations, visio, rappels et paiements gérés pour vous.",
      en: "Submit your file, get verified and publish your profile. Bookings, video, reminders and payments handled for you.",
      ar: "قدّم ملفك واحصل على التحقق وانشر ملفك. الحجوزات والفيديو والتذكيرات والمدفوعات علينا.",
    },
  },
  "/pitch": {
    title: {
      fr: "Le mental dans le sport : le pitch U.Psy",
      en: "The mind in sport: the U.Psy pitch",
      ar: "الذهن في الرياضة: عرض U.Psy",
    },
    description: {
      fr: "Un sportif de haut niveau sur trois présente des symptômes d'anxiété ou de dépression. Le problème, la solution, la valeur ajoutée, en trois minutes et avec les sources.",
      en: "One elite athlete in three shows anxiety or depression symptoms. The problem, the solution and the added value in three minutes, with sources.",
      ar: "رياضي من كل ثلاثة من النخبة تظهر عليه أعراض القلق أو الاكتئاب. المشكلة والحل والقيمة المضافة في ثلاث دقائق، مع المصادر.",
    },
  },
  "/blog": {
    title: {
      fr: "Blog santé mentale et psychologie du sport",
      en: "Mental health and sport psychology blog",
      ar: "مدونة الصحة النفسية وعلم النفس الرياضي",
    },
    description: {
      fr: "Anxiété, burn-out, dépression, performance : des articles écrits par des psychologues, en français et en anglais.",
      en: "Anxiety, burnout, depression, performance: articles by psychologists, in French and English.",
      ar: "القلق والاحتراق والاكتئاب والأداء: مقالات يكتبها أخصائيون نفسيون.",
    },
  },
  "/psychologue": {
    title: {
      fr: "Psychologue par ville au Maroc",
      en: "Psychologists by city in Morocco",
      ar: "الأخصائيون النفسيون حسب المدن في المغرب",
    },
    description: {
      fr: "Casablanca, Rabat, Marrakech, Fès, Tanger, Agadir et 10 autres villes : trouvez un psychologue près de chez vous ou en ligne.",
      en: "Casablanca, Rabat, Marrakech, Fez, Tangier, Agadir and 10 more cities: find a psychologist near you or online.",
      ar: "الدار البيضاء والرباط ومراكش وفاس وطنجة وأكادير و10 مدن أخرى: ابحث عن أخصائي نفسي قربك أو عبر الإنترنت.",
    },
  },
  "/psychologue-en-ligne": {
    title: {
      fr: "Psychologue en ligne pour l'Afrique et la diaspora",
      en: "Online French- and Arabic-speaking psychologist for Africa",
      ar: "أخصائي نفسي عبر الإنترنت لإفريقيا والجالية",
    },
    description: {
      fr: "Sénégal, Côte d'Ivoire, Tunisie, Algérie, Cameroun, France, Belgique, Canada : consultez en visio un psychologue francophone ou arabophone.",
      en: "Senegal, Côte d'Ivoire, Tunisia, Algeria, Cameroon, France, Belgium, Canada: see a French- or Arabic-speaking psychologist by video.",
      ar: "السنغال وساحل العاج وتونس والجزائر والكاميرون وفرنسا وبلجيكا وكندا: استشر أخصائياً نفسياً عبر الفيديو.",
    },
  },
  "/exams": {
    title: {
      fr: "Centre d'examens et certifications",
      en: "Exam centre and certifications",
      ar: "مركز الامتحانات والشهادات",
    },
    description: {
      fr: "Examens de certification U.Psy et LSSPM : critères, sessions, inscription, paiement et certificats vérifiables.",
      en: "U.Psy and LSSPM certification exams: criteria, sessions, registration, payment and verifiable certificates.",
      ar: "امتحانات شهادات U.Psy والعصبة: المعايير والدورات والتسجيل والأداء وشهادات قابلة للتحقق.",
    },
  },
  "/newsletter": {
    title: {
      fr: "Newsletter santé mentale et performance",
      en: "Mental health and performance newsletter",
      ar: "نشرة الصحة النفسية والأداء",
    },
    description: {
      fr: "Un email par mois : les articles des psychologues U.Psy, les formations à venir et le sujet que vous choisissez. Archive de tous les numéros.",
      en: "One email a month: articles by U.Psy psychologists, upcoming trainings and the topic you choose. Archive of every issue.",
      ar: "بريد واحد في الشهر: مقالات أخصائيي U.Psy والتكوينات القادمة والموضوع الذي تختاره. أرشيف كل الأعداد.",
    },
  },
  "/ligue": {
    title: {
      fr: "LSSPM : Ligue des spécialistes de la santé mentale",
      en: "LSSPM: League of Psychic and Mental Health Specialists",
      ar: "LSSPM: رابطة متخصصي الصحة النفسية والعقلية",
    },
    description: {
      fr: "La Ligue des spécialistes de la santé psychique et mentale : mission, pôles, certifications, formation continue, textes et contact.",
      en: "The League of psychic and mental health specialists: mission, divisions, certifications, continuing education, texts and contact.",
      ar: "رابطة متخصصي الصحة النفسية والعقلية: الرسالة، الأقطاب، الشهادات، التكوين المستمر، النصوص والتواصل.",
    },
  },
  "/learn/lsspm": {
    title: {
      fr: "Formation continue de la Ligue (LSSPM) avec U.Psy",
      en: "League (LSSPM) continuing education with U.Psy",
      ar: "التكوين المستمر للرابطة (LSSPM) مع U.Psy",
    },
    description: {
      fr: "Webinaires de la Ligue des spécialistes de la santé psychique et mentale, organisés par U.Psy : programme, inscription, certificats de présence et replays.",
      en: "Webinars of the League of psychic and mental health specialists, run by U.Psy: programme, registration, attendance certificates and replays.",
      ar: "ندوات رابطة متخصصي الصحة النفسية والعقلية، تنظمها U.Psy: البرنامج، التسجيل، شهادات الحضور والتسجيلات.",
    },
  },
  "/contact": {
    title: { fr: "Contacter U.Psy", en: "Contact U.Psy", ar: "اتصل بـ U.Psy" },
    description: {
      fr: "Une question sur une séance, un paiement ou un partenariat ? Écrivez-nous ou contactez-nous sur WhatsApp.",
      en: "A question about a session, a payment or a partnership? Write to us or reach us on WhatsApp.",
      ar: "سؤال حول حصة أو دفع أو شراكة؟ راسلنا أو تواصل معنا عبر واتساب.",
    },
  },
  ...MORE_PAGES,
};

// Second URLs for a page: same head copy, canonical on the main URL.
const ALIASES: Record<string, string> = {
  "/assessments": "/assessment-lab",
};

// Signed-in or one-off pages: never in search results.
const PRIVATE =
  /^\/(dashboard|admin|ops|auth|my-space|notifications|intake|session|booking|b|invite|unsubscribe|publish-profile|crew|inbox|campaign-desk|newsletter\/confirm|reset-password|league|passport|card|center\/progress|apply\/wizard|video|ai-assistant|learn\/live\/manage|learn\/programmes|learn\/formateur|exams\/(practice\/)?[0-9a-f-]{36})(\/|$)/;

const LOCALES = ["fr", "ar", "ber"] as const;

export function splitLocale(pathname: string): {
  locale: Lang | "ber";
  path: string;
} {
  // Index routes match with a trailing slash ("/psychologists/"); the
  // canonical form, the sitemap and PAGES keys have none.
  const clean = pathname.split(/[?#]/)[0].replace(/(.)\/+$/, "$1") || "/";
  const m = clean.match(/^\/(fr|ar|ber)(\/.*)?$/);
  if (m) return { locale: m[1] as Lang | "ber", path: m[2] || "/" };
  return { locale: "en", path: clean };
}

const href = (locale: Lang, path: string) =>
  `${SITE_URL}${locale === "en" ? "" : `/${locale}`}${path === "/" && locale !== "en" ? "" : path}`;

const fallbackLang = (langs: Lang[]): Lang =>
  langs.includes("fr") ? "fr" : langs[0];

function contentFor(
  path: string,
  lang: Lang,
  dynamic?: DynamicSeo | null,
): { title: string; description: string; langs: Lang[] } | null {
  const page = PAGES[path];
  if (page) {
    const langs = page.langs ?? ["en", "fr", "ar"];
    // Shown in the language the page is actually written in.
    const l = langs.includes(lang) ? lang : fallbackLang(langs);
    return {
      title: page.title[l] + BRAND,
      description: page.description[l],
      langs,
    };
  }
  if (dynamic) {
    // A language the page is not written in falls back to French.
    const l = dynamic.langs.includes(lang) ? lang : "fr";
    const title = dynamic.title[l];
    const description = dynamic.description[l];
    if (title && description)
      return { title, description, langs: dynamic.langs };
  }
  return null;
}

const DEFAULT: L3 = {
  fr: "U.Psy : psychologues vérifiés au Maroc et en ligne",
  en: "U.Psy: verified psychologists in Morocco and online",
  ar: "U.Psy: أخصائيون نفسيون موثوقون في المغرب وعبر الإنترنت",
};

/** The deepest route's loader-supplied head copy, if it has any. */
export function dynamicSeo(
  matches: ReadonlyArray<{ loaderData?: unknown }>,
): DynamicSeo | null {
  for (let i = matches.length - 1; i >= 0; i--) {
    const seo = (
      matches[i].loaderData as { seo?: DynamicSeo | null } | undefined
    )?.seo;
    if (seo) return seo;
  }
  return null;
}

export function seoForPath(
  pathname: string,
  dynamic?: DynamicSeo | null,
): PageSeo {
  const { locale, path: requested } = splitLocale(pathname);
  const path = ALIASES[requested] ?? requested;
  // Berber pages show French or Arabic text for now: they point search
  // engines at the French page rather than competing with it.
  const lang: Lang = locale === "ber" ? "fr" : locale;
  const content = contentFor(path, lang, dynamic);
  const langs = content?.langs ?? ["en", "fr", "ar"];
  // A language the page is not written in canonicalises to one it is.
  const canonicalLang: Lang = langs.includes(lang) ? lang : fallbackLang(langs);
  const noindex = PRIVATE.test(requested);
  return {
    lang: locale === "ber" ? "fr" : lang,
    dir: lang === "ar" ? "rtl" : "ltr",
    title: content?.title ?? DEFAULT[lang],
    description: content?.description ?? PAGES["/"].description[lang],
    canonical: href(canonicalLang, path),
    alternates: noindex
      ? []
      : [
          ...langs.map((l) => ({ hrefLang: l, href: href(l, path) })),
          {
            hrefLang: "x-default",
            href: href(fallbackLang(langs), path),
          },
        ],
    ogLocale: lang === "fr" ? "fr_MA" : lang === "ar" ? "ar_MA" : "en_US",
    noindex,
    curated: content !== null,
  };
}

export const isLocalePrefix = (s: string) =>
  (LOCALES as readonly string[]).includes(s);
