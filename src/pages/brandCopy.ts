// Copy for /brand in the three site languages. Hex values, CSS variables
// and class names stay in the page; this holds what people read.
export interface BrandCopy {
  eyebrow: string;
  title: string;
  sub: string;
  logoTitle: string;
  logoSub: string;
  logos: Array<[label: string, desc: string]>;
  logoAlt: string;
  colorTitle: string;
  colorSub: string;
  colors: Array<[name: string, usage: string]>;
  typeTitle: string;
  typeSub: string;
  typeSamples: string[];
  glassTitle: string;
  glassSub: string;
  cards: Array<[title: string, desc: string]>;
  motionTitle: string;
  motionSub: string;
  motions: Array<[name: string, desc: string]>;
  voiceTitle: string;
  voiceSub: string;
  avoid: string;
  avoidSamples: string[];
  preferred: string;
  preferredSamples: string[];
}

const en: BrandCopy = {
  eyebrow: "Visual Identity",
  title: "U.Psy Brand Guidelines",
  sub: "A comprehensive design system ensuring consistency across website, social media, documents, and all brand touchpoints.",
  logoTitle: "Logo System",
  logoSub:
    "Three logo variants for different contexts — from full lockup to compact icon mark.",
  logos: [
    ["Primary Lockup", "Website header, presentations, documents"],
    ["Compact Logo", "Mobile nav, social banners"],
    ["Icon Mark", "Favicon, app icon, avatars"],
  ],
  logoAlt: "U.Psy logo",
  colorTitle: "Color Palette",
  colorSub:
    "Burgundy for identity, gold for actions, charcoal for surfaces. Click any swatch to copy the hex value.",
  colors: [
    ["Primary Burgundy", "Brand identity, headers, accents"],
    ["Dark Background", "Page backgrounds, surfaces"],
    ["Gold Accent", "CTAs, highlights, actions"],
    ["Gold Highlight", "Secondary gold, gradients"],
    ["Crimson Support", "Supporting accent, alerts"],
    ["Clinical Blue", "SaaS dashboards, data"],
    ["Lavender", "Soft accents, tags"],
    ["Turquoise", "Success states, wellness"],
  ],
  typeTitle: "Typography",
  typeSub:
    "Outfit as the primary typeface — clean, modern, and highly legible across all sizes.",
  typeSamples: [
    "U.Psy",
    "Your Personal Psychologist",
    "The U.Psy Ecosystem",
    "Care · Learning · Performance",
    "Evidence-based psychology and mental performance coaching for individuals, athletes, and organizations.",
    "Find a Psychologist",
  ],
  glassTitle: "Glass UI Components",
  glassSub:
    "Semi-transparent surfaces with subtle borders, simulating glass depth without performance-heavy blur.",
  cards: [
    [
      "Standard Card",
      "Default glass card with hover lift + scale + gold border glow.",
    ],
    ["Float Card", "Alternative with gold border highlight on hover."],
    [
      "Shimmer Card",
      "Achievement or completion state with gold shimmer sweep.",
    ],
  ],
  motionTitle: "Motion Language",
  motionSub:
    "All animations follow a calm, breathing rhythm — never faster than 200ms, never aggressive.",
  motions: [
    ["Float", "Hero objects, icons — slow vertical drift"],
    ["Pulse", "Emotional states, AI tools — gentle expand/contract"],
    ["Breathe", "Loading states — calm inhale/exhale rhythm"],
    ["Orbit", "Cognitive/learning metaphors — continuous rotation"],
    ["Ring Pulse", "Session reminders, notifications"],
    ["Shimmer", "Completion states, achievements"],
  ],
  voiceTitle: "Brand Voice",
  voiceSub:
    "Clear, supportive, and evidence-based. Never alarmist or prescriptive.",
  avoid: "Avoid",
  avoidSamples: ["“Fix your anxiety.”", "“You need therapy now.”"],
  preferred: "Preferred",
  preferredSamples: [
    "“Learn strategies to manage anxiety and improve wellbeing.”",
    "“Explore how professional support can help you thrive.”",
  ],
};

const fr: BrandCopy = {
  eyebrow: "Identité visuelle",
  title: "Charte graphique U.Psy",
  sub: "Un système de design complet pour garantir la cohérence sur le site, les réseaux sociaux, les documents et tous les points de contact de la marque.",
  logoTitle: "Système de logo",
  logoSub:
    "Trois déclinaisons du logo selon le contexte, du logo complet au pictogramme compact.",
  logos: [
    ["Logo principal", "En-tête du site, présentations, documents"],
    ["Logo compact", "Navigation mobile, bannières sociales"],
    ["Pictogramme", "Favicon, icône d'application, avatars"],
  ],
  logoAlt: "Logo U.Psy",
  colorTitle: "Palette de couleurs",
  colorSub:
    "Le bordeaux pour l'identité, l'or pour les actions, l'anthracite pour les surfaces. Cliquez sur une couleur pour copier sa valeur hexadécimale.",
  colors: [
    ["Bordeaux principal", "Identité de marque, titres, accents"],
    ["Fond sombre", "Arrière-plans, surfaces"],
    ["Or accent", "Boutons d'action, mises en avant, actions"],
    ["Or lumière", "Or secondaire, dégradés"],
    ["Cramoisi d'appui", "Accent secondaire, alertes"],
    ["Bleu clinique", "Tableaux de bord, données"],
    ["Lavande", "Accents doux, étiquettes"],
    ["Turquoise", "États de réussite, bien-être"],
  ],
  typeTitle: "Typographie",
  typeSub:
    "Outfit comme police principale : nette, moderne et très lisible à toutes les tailles.",
  typeSamples: [
    "U.Psy",
    "Votre psychologue personnel",
    "L'écosystème U.Psy",
    "Soin · Formation · Performance",
    "Psychologie fondée sur les preuves et coaching de la performance mentale pour les personnes, les sportifs et les organisations.",
    "Trouver un psychologue",
  ],
  glassTitle: "Composants en verre",
  glassSub:
    "Des surfaces semi-transparentes aux bordures discrètes, qui donnent la profondeur du verre sans flou coûteux en performance.",
  cards: [
    [
      "Carte standard",
      "Carte en verre par défaut : soulèvement, léger zoom et halo doré au survol.",
    ],
    ["Carte flottante", "Variante avec bordure dorée au survol."],
    [
      "Carte scintillante",
      "Réussite ou fin de parcours, avec un reflet doré qui balaie la carte.",
    ],
  ],
  motionTitle: "Langage du mouvement",
  motionSub:
    "Toutes les animations suivent un rythme calme, comme une respiration : jamais plus rapides que 200 ms, jamais agressives.",
  motions: [
    ["Flottement", "Visuels d'accueil, icônes : lente dérive verticale"],
    [
      "Pulsation",
      "États émotionnels, outils d'IA : expansion et contraction douces",
    ],
    ["Respiration", "Chargements : rythme calme d'inspiration et d'expiration"],
    [
      "Orbite",
      "Métaphores de la pensée et de l'apprentissage : rotation continue",
    ],
    ["Onde", "Rappels de séance, notifications"],
    ["Scintillement", "Fins de parcours, réussites"],
  ],
  voiceTitle: "Ton de la marque",
  voiceSub:
    "Clair, bienveillant et fondé sur les preuves. Jamais alarmiste ni injonctif.",
  avoid: "À éviter",
  avoidSamples: [
    "« Réglez votre anxiété. »",
    "« Vous devez consulter maintenant. »",
  ],
  preferred: "À privilégier",
  preferredSamples: [
    "« Découvrez des stratégies pour gérer l'anxiété et améliorer votre bien-être. »",
    "« Voyez comment un accompagnement professionnel peut vous aider à vous épanouir. »",
  ],
};

const ar: BrandCopy = {
  eyebrow: "الهوية البصرية",
  title: "دليل الهوية البصرية لـ U.Psy",
  sub: "نظام تصميم متكامل يضمن الانسجام في الموقع وشبكات التواصل والوثائق وكل نقاط التواصل مع العلامة.",
  logoTitle: "منظومة الشعار",
  logoSub: "ثلاث صيغ للشعار حسب السياق، من الشعار الكامل إلى الرمز المختصر.",
  logos: [
    ["الشعار الرئيسي", "رأس الموقع، العروض، الوثائق"],
    ["الشعار المختصر", "تصفّح الهاتف، لافتات الشبكات الاجتماعية"],
    ["الرمز", "أيقونة الموقع، أيقونة التطبيق، الصور الرمزية"],
  ],
  logoAlt: "شعار U.Psy",
  colorTitle: "لوحة الألوان",
  colorSub:
    "العنابي للهوية، والذهبي للأفعال، والفحمي للأسطح. انقر على أي لون لنسخ قيمته السداسية.",
  colors: [
    ["العنابي الرئيسي", "هوية العلامة، العناوين، اللمسات"],
    ["الخلفية الداكنة", "خلفيات الصفحات، الأسطح"],
    ["الذهبي البارز", "أزرار الدعوة إلى الفعل، الإبراز، الأفعال"],
    ["الذهبي المضيء", "ذهبي ثانوي، تدرّجات"],
    ["القرمزي المساند", "لمسة ثانوية، تنبيهات"],
    ["الأزرق الإكلينيكي", "لوحات التحكم، البيانات"],
    ["الخزامي", "لمسات هادئة، وسوم"],
    ["الفيروزي", "حالات النجاح، الرفاه"],
  ],
  typeTitle: "الخطوط",
  typeSub: "Outfit خطاً رئيسياً: واضح وعصري وسهل القراءة بكل الأحجام.",
  typeSamples: [
    "U.Psy",
    "أخصائيك النفسي الشخصي",
    "منظومة U.Psy",
    "رعاية · تعلّم · أداء",
    "علم نفس مبني على الأدلة ومرافقة في الأداء الذهني للأفراد والرياضيين والمؤسسات.",
    "ابحث عن أخصائي نفسي",
  ],
  glassTitle: "مكوّنات زجاجية",
  glassSub:
    "أسطح شبه شفافة بحواف خفيفة، تمنح عمق الزجاج دون ضبابية مكلفة للأداء.",
  cards: [
    [
      "البطاقة العادية",
      "بطاقة زجاجية افتراضية: ارتفاع وتكبير خفيف وتوهّج ذهبي عند التمرير.",
    ],
    ["البطاقة العائمة", "بديل بحافة ذهبية عند التمرير."],
    ["البطاقة اللامعة", "حالة إنجاز أو إتمام، مع لمعة ذهبية تعبر البطاقة."],
  ],
  motionTitle: "لغة الحركة",
  motionSub:
    "تتبع كل الحركات إيقاعاً هادئاً كالتنفّس: لا أسرع من 200 جزء من الثانية، ولا عنيفة أبداً.",
  motions: [
    ["الطفو", "عناصر الواجهة، الأيقونات: انجراف عمودي بطيء"],
    [
      "النبض",
      "الحالات الانفعالية، أدوات الذكاء الاصطناعي: تمدّد وانقباض لطيفان",
    ],
    ["التنفّس", "حالات التحميل: إيقاع هادئ للشهيق والزفير"],
    ["المدار", "استعارات التفكير والتعلّم: دوران متواصل"],
    ["الموجة", "تذكيرات الجلسات، الإشعارات"],
    ["اللمعان", "حالات الإتمام، الإنجازات"],
  ],
  voiceTitle: "نبرة العلامة",
  voiceSub: "واضحة وداعمة ومبنية على الأدلة. لا تهويل ولا أوامر.",
  avoid: "تجنّب",
  avoidSamples: ["«عالج قلقك.»", "«يجب أن تبدأ العلاج الآن.»"],
  preferred: "الأفضل",
  preferredSamples: [
    "«تعرّف على استراتيجيات لتدبير القلق وتحسين رفاهك.»",
    "«اكتشف كيف يمكن للمرافقة المهنية أن تساعدك على الازدهار.»",
  ],
};

export const BRAND_COPY = { en, fr, ar };
