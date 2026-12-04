// Copy for /services/consulting-for-organizations, in the three site
// languages. The French and Arabic are translations of the English.
type Program = {
  title: string;
  description: string;
  inputs: string[];
  deliverables: string[];
  kpis: string[];
};

export interface ConsultingCopy {
  values: Array<{ title: string; description: string }>;
  programs: Program[];
  faqs: Array<{ question: string; answer: string }>;
  badge: string;
  title: string;
  sub: string;
  requestProposal: string;
  downloadPdf: string;
  modulesTitle: string;
  modulesSub: string;
  inputs: string;
  deliverables: string;
  kpis: string;
  methodsTitle: string;
  methods: string[];
  measureTitle: string;
  measures: string[];
  ctaTitle: string;
  ctaSub: string;
  faqTitle: string;
  faqSub: string;
}

const en: ConsultingCopy = {
  values: [
    {
      title: "Reduce Burnout",
      description:
        "Evidence-based interventions to restore energy and resilience",
    },
    {
      title: "Improve Retention",
      description: "Keep your top talent engaged and committed long-term",
    },
    {
      title: "Perform Under Pressure",
      description: "Build psychological skills for high-stakes moments",
    },
    {
      title: "Healthy Culture",
      description: "Foster psychological safety and collective well-being",
    },
  ],
  programs: [
    {
      title: "Sport-Elite",
      description:
        "Peak performance psychology for athletes and high-stakes teams",
      inputs: [
        "Performance assessments",
        "Mental skills training",
        "Pressure simulations",
      ],
      deliverables: [
        "Personalized mental training plans",
        "Pre-competition protocols",
        "Quarterly performance reviews",
      ],
      kpis: [
        "Competition readiness scores",
        "Mental toughness index",
        "Recovery quality metrics",
      ],
    },
    {
      title: "Well-Being 360",
      description: "Holistic mental health programs for workforce wellness",
      inputs: [
        "Organizational health audit",
        "Stress & burnout screening",
        "Leadership interviews",
      ],
      deliverables: [
        "Wellness curriculum (8-12 weeks)",
        "Manager mental health toolkit",
        "Crisis response protocols",
      ],
      kpis: [
        "GAD-7 & PHQ-9 scores",
        "Absenteeism rates",
        "Employee engagement index",
      ],
    },
    {
      title: "Campus Mental Health Lab",
      description:
        "Student psychological services and prevention infrastructure",
      inputs: [
        "Campus climate survey",
        "Student focus groups",
        "Counseling demand analysis",
      ],
      deliverables: [
        "Peer support training",
        "24/7 crisis hotline setup",
        "Faculty mental health literacy workshops",
      ],
      kpis: [
        "Service utilization rates",
        "Wait time reduction",
        "Student retention metrics",
      ],
    },
    {
      title: "Leadership & Purpose",
      description:
        "Executive coaching and values-driven organizational transformation",
      inputs: [
        "360° leadership assessments",
        "Core values workshops",
        "Strategic alignment sessions",
      ],
      deliverables: [
        "Executive coaching (6-12 months)",
        "Purpose-driven strategy roadmap",
        "Cultural transformation playbook",
      ],
      kpis: [
        "Leadership effectiveness scores",
        "Values alignment index",
        "Strategic clarity metrics",
      ],
    },
  ],
  faqs: [
    {
      question: "What are typical project timelines?",
      answer:
        "Pilot programs run 8-12 weeks. Full implementations range from 6-18 months depending on scope, organizational size, and customization needs. We provide phased rollout options with clear milestones.",
    },
    {
      question: "Do you offer services in multiple languages?",
      answer:
        "Yes. Our network includes psychologists fluent in English, Spanish, Portuguese, French, and German. We can arrange interpretation services for additional languages as needed.",
    },
    {
      question:
        "Can programs be delivered remotely or do they require onsite presence?",
      answer:
        "We offer fully remote, hybrid, and onsite delivery models. Most programs work effectively in all formats, though elite sport and immersive leadership intensives benefit from some in-person components.",
    },
    {
      question: "How do you handle data governance and confidentiality?",
      answer:
        "All individual-level data is encrypted, GDPR/HIPAA-compliant, and never shared with employers. Organizations receive only aggregated, anonymized insights. We sign NDAs and can accommodate custom data residency requirements.",
    },
    {
      question: "What is your pricing model?",
      answer:
        "We use transparent value-based pricing: pilot programs start at €15K, workforce programs scale per-employee (€40-120/employee/year), and elite sport/executive coaching is quoted based on scope. All proposals include clear deliverables and ROI projections.",
    },
  ],
  badge: "Institutional Solutions",
  title: "Sport, Work, Campus",
  sub: "Outcomes-driven, evidence-based psychological interventions for organizations that demand excellence",
  requestProposal: "Request a Proposal",
  downloadPdf: "Download Program PDF",
  modulesTitle: "Program Modules",
  modulesSub:
    "Modular, scalable interventions designed for measurable impact across sport, corporate, and academic environments",
  inputs: "Inputs",
  deliverables: "Deliverables",
  kpis: "KPIs",
  methodsTitle: "Methods We Use",
  methods: [
    "CBT",
    "Schema Therapy",
    "Performance Psychology",
    "ACT",
    "Motivational Interviewing",
    "Systems Consultation",
  ],
  measureTitle: "How We Measure",
  measures: [
    "GAD-7",
    "PHQ-9",
    "Routine Adherence",
    "Absenteeism",
    "Performance Readiness",
    "Team Cohesion Index",
  ],
  ctaTitle: "Ready to Transform Your Organization?",
  ctaSub:
    "Get a customized proposal with clear deliverables, timelines, and ROI projections tailored to your institutional needs.",
  faqTitle: "Frequently Asked Questions",
  faqSub:
    "Everything you need to know about partnering with U.Psy for institutional solutions",
};

const fr: ConsultingCopy = {
  values: [
    {
      title: "Réduire le burn-out",
      description:
        "Des interventions fondées sur les preuves pour restaurer l'énergie et la résilience",
    },
    {
      title: "Fidéliser les talents",
      description:
        "Gardez vos meilleurs collaborateurs engagés et impliqués dans la durée",
    },
    {
      title: "Performer sous pression",
      description:
        "Développer les compétences psychologiques des moments décisifs",
    },
    {
      title: "Une culture saine",
      description:
        "Favoriser la sécurité psychologique et le bien-être collectif",
    },
  ],
  programs: [
    {
      title: "Sport-Élite",
      description:
        "Psychologie de la haute performance pour les sportifs et les équipes sous forte pression",
      inputs: [
        "Évaluations de la performance",
        "Entraînement des habiletés mentales",
        "Simulations de pression",
      ],
      deliverables: [
        "Plans d'entraînement mental personnalisés",
        "Protocoles d'avant-compétition",
        "Bilans de performance trimestriels",
      ],
      kpis: [
        "Scores de préparation à la compétition",
        "Indice de robustesse mentale",
        "Indicateurs de qualité de récupération",
      ],
    },
    {
      title: "Bien-être 360",
      description:
        "Programmes globaux de santé mentale pour le bien-être des équipes",
      inputs: [
        "Audit de santé organisationnelle",
        "Dépistage du stress et du burn-out",
        "Entretiens avec la direction",
      ],
      deliverables: [
        "Parcours bien-être (8 à 12 semaines)",
        "Boîte à outils santé mentale pour les managers",
        "Protocoles de réponse aux crises",
      ],
      kpis: [
        "Scores GAD-7 et PHQ-9",
        "Taux d'absentéisme",
        "Indice d'engagement des collaborateurs",
      ],
    },
    {
      title: "Laboratoire santé mentale campus",
      description:
        "Services psychologiques et dispositif de prévention pour les étudiants",
      inputs: [
        "Enquête sur le climat du campus",
        "Groupes de discussion étudiants",
        "Analyse de la demande d'accompagnement",
      ],
      deliverables: [
        "Formation au soutien entre pairs",
        "Mise en place d'une ligne de crise 24h/24",
        "Ateliers de sensibilisation à la santé mentale pour les enseignants",
      ],
      kpis: [
        "Taux d'utilisation des services",
        "Réduction des délais d'attente",
        "Indicateurs de maintien des étudiants",
      ],
    },
    {
      title: "Leadership et sens",
      description:
        "Coaching de dirigeants et transformation organisationnelle portée par les valeurs",
      inputs: [
        "Évaluations de leadership à 360°",
        "Ateliers sur les valeurs fondamentales",
        "Séances d'alignement stratégique",
      ],
      deliverables: [
        "Coaching de dirigeants (6 à 12 mois)",
        "Feuille de route stratégique orientée sens",
        "Guide de transformation culturelle",
      ],
      kpis: [
        "Scores d'efficacité managériale",
        "Indice d'alignement sur les valeurs",
        "Indicateurs de clarté stratégique",
      ],
    },
  ],
  faqs: [
    {
      question: "Quelle est la durée habituelle d'un projet ?",
      answer:
        "Les programmes pilotes durent 8 à 12 semaines. Un déploiement complet prend de 6 à 18 mois selon le périmètre, la taille de l'organisation et le niveau de personnalisation. Nous proposons des déploiements par étapes, avec des jalons clairs.",
    },
    {
      question: "Proposez-vous vos services en plusieurs langues ?",
      answer:
        "Oui. Notre réseau compte des psychologues qui parlent couramment l'anglais, l'espagnol, le portugais, le français et l'allemand. Nous pouvons organiser une interprétation pour d'autres langues si besoin.",
    },
    {
      question:
        "Les programmes peuvent-ils se dérouler à distance, ou faut-il une présence sur site ?",
      answer:
        "Nous proposons des formats entièrement à distance, hybrides ou sur site. La plupart des programmes fonctionnent bien dans tous les formats ; le sport d'élite et les séminaires immersifs de leadership gagnent toutefois à inclure du présentiel.",
    },
    {
      question:
        "Comment gérez-vous la gouvernance des données et la confidentialité ?",
      answer:
        "Toutes les données individuelles sont chiffrées, conformes au RGPD et à la HIPAA, et ne sont jamais transmises à l'employeur. L'organisation ne reçoit que des résultats agrégés et anonymisés. Nous signons des accords de confidentialité et pouvons répondre à des exigences particulières de localisation des données.",
    },
    {
      question: "Quel est votre modèle tarifaire ?",
      answer:
        "Nos tarifs sont transparents et fondés sur la valeur : les programmes pilotes démarrent à 15 000 €, les programmes pour les équipes sont facturés par collaborateur (40 à 120 € par collaborateur et par an), et le sport d'élite comme le coaching de dirigeants font l'objet d'un devis selon le périmètre. Chaque proposition détaille les livrables et le retour sur investissement attendu.",
    },
  ],
  badge: "Solutions institutionnelles",
  title: "Sport, travail, campus",
  sub: "Des interventions psychologiques fondées sur les preuves et orientées résultats, pour les organisations exigeantes",
  requestProposal: "Demander une proposition",
  downloadPdf: "Télécharger le programme (PDF)",
  modulesTitle: "Modules du programme",
  modulesSub:
    "Des interventions modulaires et évolutives, conçues pour un impact mesurable dans le sport, l'entreprise et l'enseignement",
  inputs: "Ce que nous analysons",
  deliverables: "Livrables",
  kpis: "Indicateurs",
  methodsTitle: "Nos méthodes",
  methods: [
    "TCC",
    "Thérapie des schémas",
    "Psychologie de la performance",
    "ACT",
    "Entretien motivationnel",
    "Approche systémique",
  ],
  measureTitle: "Comment nous mesurons",
  measures: [
    "GAD-7",
    "PHQ-9",
    "Régularité des routines",
    "Absentéisme",
    "Préparation à la performance",
    "Indice de cohésion d'équipe",
  ],
  ctaTitle: "Prêt à transformer votre organisation ?",
  ctaSub:
    "Recevez une proposition sur mesure, avec livrables, calendrier et retour sur investissement attendu, adaptée à vos besoins.",
  faqTitle: "Questions fréquentes",
  faqSub:
    "Tout ce qu'il faut savoir pour travailler avec U.Psy sur un projet institutionnel",
};

const ar: ConsultingCopy = {
  values: [
    {
      title: "الحدّ من الاحتراق المهني",
      description: "تدخّلات مبنية على الأدلة لاستعادة الطاقة والمرونة",
    },
    {
      title: "الحفاظ على الكفاءات",
      description: "حافظ على التزام أفضل كفاءاتك وانخراطها على المدى الطويل",
    },
    {
      title: "الأداء تحت الضغط",
      description: "تنمية المهارات النفسية للّحظات الحاسمة",
    },
    {
      title: "ثقافة سليمة",
      description: "تعزيز الأمان النفسي والرفاه الجماعي",
    },
  ],
  programs: [
    {
      title: "رياضة النخبة",
      description: "علم نفس الأداء العالي للرياضيين والفرق تحت الضغط",
      inputs: ["تقييمات الأداء", "تدريب المهارات الذهنية", "محاكاة الضغط"],
      deliverables: [
        "خطط تدريب ذهني مخصّصة",
        "بروتوكولات ما قبل المنافسة",
        "مراجعات أداء فصلية",
      ],
      kpis: [
        "مؤشرات الجاهزية للمنافسة",
        "مؤشر الصلابة الذهنية",
        "مؤشرات جودة الاسترجاع",
      ],
    },
    {
      title: "الرفاه 360",
      description: "برامج شاملة للصحة النفسية لفائدة رفاه الموظفين",
      inputs: [
        "تدقيق الصحة التنظيمية",
        "الكشف عن الضغط والاحتراق المهني",
        "مقابلات مع الإدارة",
      ],
      deliverables: [
        "مسار للرفاه (من 8 إلى 12 أسبوعاً)",
        "حقيبة أدوات الصحة النفسية للمدراء",
        "بروتوكولات الاستجابة للأزمات",
      ],
      kpis: ["نتائج GAD-7 وPHQ-9", "معدلات الغياب", "مؤشر انخراط الموظفين"],
    },
    {
      title: "مختبر الصحة النفسية الجامعي",
      description: "خدمات نفسية للطلبة ومنظومة للوقاية",
      inputs: [
        "استطلاع حول المناخ الجامعي",
        "مجموعات نقاش مع الطلبة",
        "تحليل الطلب على المرافقة",
      ],
      deliverables: [
        "تكوين في الدعم بين الأقران",
        "إحداث خط للأزمات على مدار الساعة",
        "ورشات توعية بالصحة النفسية للأساتذة",
      ],
      kpis: [
        "معدلات استعمال الخدمات",
        "تقليص مدة الانتظار",
        "مؤشرات استمرار الطلبة في الدراسة",
      ],
    },
    {
      title: "القيادة والمعنى",
      description: "مرافقة القادة وتحوّل تنظيمي قائم على القيم",
      inputs: [
        "تقييمات القيادة بزاوية 360°",
        "ورشات حول القيم الأساسية",
        "جلسات للمواءمة الاستراتيجية",
      ],
      deliverables: [
        "مرافقة القادة (من 6 إلى 12 شهراً)",
        "خارطة طريق استراتيجية قائمة على المعنى",
        "دليل التحوّل الثقافي",
      ],
      kpis: [
        "مؤشرات فعالية القيادة",
        "مؤشر الانسجام مع القيم",
        "مؤشرات الوضوح الاستراتيجي",
      ],
    },
  ],
  faqs: [
    {
      question: "ما المدة المعتادة للمشروع؟",
      answer:
        "تستغرق البرامج التجريبية من 8 إلى 12 أسبوعاً. أما التنفيذ الكامل فيتراوح بين 6 و18 شهراً حسب النطاق وحجم المؤسسة ودرجة التخصيص. نقترح تنزيلاً على مراحل بمحطات واضحة.",
    },
    {
      question: "هل تقدّمون خدماتكم بعدة لغات؟",
      answer:
        "نعم. تضم شبكتنا أخصائيين نفسيين يتقنون الإنجليزية والإسبانية والبرتغالية والفرنسية والألمانية. ويمكننا توفير الترجمة الفورية للغات أخرى عند الحاجة.",
    },
    {
      question: "هل يمكن تقديم البرامج عن بعد، أم يلزم الحضور في عين المكان؟",
      answer:
        "نقترح صيغاً عن بعد بالكامل، أو هجينة، أو حضورية. تنجح أغلب البرامج في كل الصيغ، غير أن رياضة النخبة والدورات المكثفة في القيادة تستفيد من بعض الحضور المباشر.",
    },
    {
      question: "كيف تدبّرون حوكمة البيانات والسرية؟",
      answer:
        "كل البيانات الفردية مشفّرة ومطابقة للنظام الأوروبي لحماية البيانات (GDPR) ولقانون HIPAA، ولا تُشارَك أبداً مع المشغّل. لا تتلقى المؤسسة سوى نتائج مجمّعة ومجهولة الهوية. نوقّع اتفاقيات سرية ويمكننا الاستجابة لمتطلبات خاصة بمكان تخزين البيانات.",
    },
    {
      question: "ما هو نموذج التسعير لديكم؟",
      answer:
        "نعتمد تسعيراً شفافاً قائماً على القيمة: تبدأ البرامج التجريبية من 15 ألف يورو، وتُحتسب برامج الموظفين لكل موظف (من 40 إلى 120 يورو للموظف سنوياً)، أما رياضة النخبة ومرافقة القادة فتُسعَّر حسب النطاق. يتضمّن كل عرض مخرجات واضحة وتوقعات للعائد على الاستثمار.",
    },
  ],
  badge: "حلول مؤسساتية",
  title: "الرياضة، العمل، الجامعة",
  sub: "تدخّلات نفسية مبنية على الأدلة وموجّهة نحو النتائج، للمؤسسات التي تطلب التميّز",
  requestProposal: "اطلب عرضاً",
  downloadPdf: "تحميل البرنامج (PDF)",
  modulesTitle: "وحدات البرنامج",
  modulesSub:
    "تدخّلات معيارية وقابلة للتوسّع، مصمّمة لأثر قابل للقياس في الرياضة والمقاولة والجامعة",
  inputs: "ما نحلّله",
  deliverables: "المخرجات",
  kpis: "المؤشرات",
  methodsTitle: "مقارباتنا",
  methods: [
    "العلاج المعرفي السلوكي",
    "علاج المخططات",
    "علم نفس الأداء",
    "علاج القبول والالتزام",
    "المقابلة التحفيزية",
    "الاستشارة النسقية",
  ],
  measureTitle: "كيف نقيس",
  measures: [
    "GAD-7",
    "PHQ-9",
    "الالتزام بالروتين",
    "الغياب",
    "الجاهزية للأداء",
    "مؤشر تماسك الفريق",
  ],
  ctaTitle: "هل أنتم مستعدون لتحويل مؤسستكم؟",
  ctaSub:
    "احصلوا على عرض مخصّص بمخرجات وآجال وتوقعات للعائد على الاستثمار، يلائم احتياجات مؤسستكم.",
  faqTitle: "أسئلة شائعة",
  faqSub: "كل ما تحتاجون معرفته للعمل مع U.Psy على مشروع مؤسساتي",
};

export const CONSULTING_COPY = { en, fr, ar };
