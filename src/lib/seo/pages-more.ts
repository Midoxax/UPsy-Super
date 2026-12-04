// Head copy for the rest of the public pages, so the server HTML (what
// search engines and link previews on WhatsApp, LinkedIn or Facebook read)
// carries each page's own title and description instead of the site's.
// Titles exclude the " | U.Psy" suffix, which meta.ts adds. `langs` lists
// the languages the page is actually written in; others canonicalise to it.
type L3 = { en: string; fr: string; ar: string };
type Lang = keyof L3;
export type PageCopy = { title: L3; description: L3; langs?: Lang[] };

export const MORE_PAGES: Record<string, PageCopy> = {
  "/about": {
    title: {
      en: "About U.Psy: mission and clinical approach",
      fr: "À propos de U.Psy : mission et approche clinique",
      ar: "عن U.Psy: الرسالة والمقاربة الإكلينيكية",
    },
    description: {
      en: "Why U.Psy exists, who founded it and how its verified psychologists work: evidence-based care, in person or online, across Morocco.",
      fr: "Pourquoi U.Psy existe, qui l'a fondé et comment travaillent ses psychologues vérifiés : des soins fondés sur les preuves, au cabinet ou en ligne.",
      ar: "لماذا وُجدت U.Psy، من أسسها وكيف يعمل أخصائيوها الموثقون: رعاية مبنية على الأدلة، في العيادة أو عبر الإنترنت.",
    },
  },
  "/founder": {
    title: {
      en: "Mehdi Felji, founder of U.Psy",
      fr: "Mehdi Felji, fondateur de U.Psy",
      ar: "مهدي فلجي، مؤسس U.Psy",
    },
    description: {
      en: "Clinical sport psychologist and founder of U.Psy: his path, his work with athletes and organisations, and why he built the platform.",
      fr: "Psychologue clinicien du sport et fondateur de U.Psy : son parcours, son travail avec les sportifs et les organisations, et pourquoi il a créé la plateforme.",
      ar: "أخصائي نفسي إكلينيكي رياضي ومؤسس U.Psy: مساره، عمله مع الرياضيين والمؤسسات، ولماذا أنشأ المنصة.",
    },
  },
  "/assessment-lab": {
    title: {
      en: "Psychological self-assessments",
      fr: "Auto-évaluations psychologiques",
      ar: "تقييمات نفسية ذاتية",
    },
    description: {
      en: "Validated questionnaires on stress, anxiety, mood and mental performance, with a clear reading of your results and when to talk to a psychologist.",
      fr: "Questionnaires validés sur le stress, l'anxiété, l'humeur et la performance mentale, avec une lecture claire des résultats et quand consulter.",
      ar: "استبيانات معتمدة حول الضغط والقلق والمزاج والأداء الذهني، مع قراءة واضحة للنتائج ومتى تستشير أخصائياً.",
    },
  },
  "/book-a-call": {
    title: {
      en: "Book a call with U.Psy",
      fr: "Réserver un appel avec U.Psy",
      ar: "احجز مكالمة مع U.Psy",
    },
    description: {
      en: "Talk to the U.Psy team about care for yourself, a programme for your club or company, or joining the network.",
      fr: "Parlez à l'équipe U.Psy d'un suivi pour vous, d'un programme pour votre club ou entreprise, ou de rejoindre le réseau.",
      ar: "تحدث مع فريق U.Psy عن مرافقة لك، أو برنامج لناديك أو مؤسستك، أو الانضمام إلى الشبكة.",
    },
  },
  "/moroccan-umbrella": {
    title: {
      en: "The Moroccan Umbrella of Psychology",
      fr: "L'Ombrelle marocaine de la psychologie",
      ar: "المظلة المغربية لعلم النفس",
    },
    description: {
      en: "The U.Psy network bringing Morocco's psychologists, associations and institutions together around shared standards of practice.",
      fr: "Le réseau U.Psy qui réunit psychologues, associations et institutions du Maroc autour de standards de pratique communs.",
      ar: "شبكة U.Psy التي تجمع الأخصائيين النفسيين والجمعيات والمؤسسات بالمغرب حول معايير ممارسة مشتركة.",
    },
  },
  "/skool": {
    title: {
      en: "U.Psy Skool: mental health learning community",
      fr: "U.Psy Skool : communauté d'apprentissage en santé mentale",
      ar: "U.Psy Skool: مجتمع التعلم في الصحة النفسية",
    },
    description: {
      en: "A learning community for practitioners and students: courses, discussions and live sessions on mental health and performance.",
      fr: "Une communauté d'apprentissage pour praticiens et étudiants : cours, échanges et sessions en direct sur la santé mentale et la performance.",
      ar: "مجتمع تعلم للممارسين والطلبة: دورات ونقاشات وجلسات مباشرة حول الصحة النفسية والأداء.",
    },
  },
  "/why-us": {
    title: {
      en: "Why U.Psy: a performance psychology system",
      fr: "Pourquoi U.Psy : un système de psychologie de la performance",
      ar: "لماذا U.Psy: نظام لعلم نفس الأداء",
    },
    description: {
      en: "Not a directory of therapists: verified psychologists, structured protocols and measured progress, for individuals, athletes and organisations.",
      fr: "Pas un annuaire de thérapeutes : des psychologues vérifiés, des protocoles structurés et des progrès mesurés, pour les personnes, les sportifs et les organisations.",
      ar: "ليست دليلاً للمعالجين: أخصائيون موثقون، بروتوكولات منظمة وتقدم مقيس، للأفراد والرياضيين والمؤسسات.",
    },
  },
  "/brand": {
    title: {
      en: "U.Psy brand guidelines",
      fr: "Charte graphique U.Psy",
      ar: "الهوية البصرية لـ U.Psy",
    },
    description: {
      en: "Logo, colours, typography and usage rules for the U.Psy brand, for partners and the press.",
      fr: "Logo, couleurs, typographie et règles d'usage de la marque U.Psy, pour les partenaires et la presse.",
      ar: "الشعار والألوان والخطوط وقواعد استعمال علامة U.Psy، للشركاء والصحافة.",
    },
    langs: ["en"],
  },
  "/apply/organization": {
    title: {
      en: "Apply as an organisation",
      fr: "Postuler comme organisation",
      ar: "التقديم كمؤسسة",
    },
    description: {
      en: "Clubs, schools, companies and associations: apply to work with U.Psy psychologists on a programme for your people.",
      fr: "Clubs, écoles, entreprises et associations : postulez pour construire avec les psychologues U.Psy un programme pour vos équipes.",
      ar: "أندية ومدارس ومقاولات وجمعيات: قدّموا طلبكم لبناء برنامج لفرقكم مع أخصائيي U.Psy.",
    },
    langs: ["fr"],
  },
  "/for-athletes": {
    title: {
      en: "Mental preparation for athletes",
      fr: "Préparation mentale pour les sportifs",
      ar: "التحضير الذهني للرياضيين",
    },
    description: {
      en: "You train the body every day. Train the mind too: work with a sport psychologist on focus, pressure, confidence and recovery.",
      fr: "Vous entraînez le corps chaque jour. Entraînez aussi le mental : concentration, pression, confiance et récupération avec un psychologue du sport.",
      ar: "تدرّب جسدك كل يوم. درّب ذهنك أيضاً: التركيز والضغط والثقة والاسترجاع مع أخصائي نفسي رياضي.",
    },
  },
  "/psf": {
    title: {
      en: "Psychologists Without Borders",
      fr: "Psychologues Sans Frontières",
      ar: "علماء النفس بلا حدود",
    },
    description: {
      en: "Psychological support where it is needed most: humanitarian action, crisis response and volunteer psychologists with U.Psy.",
      fr: "Un soutien psychologique là où il manque le plus : action humanitaire, réponse aux crises et psychologues bénévoles avec U.Psy.",
      ar: "دعم نفسي حيث تشتد الحاجة إليه: عمل إنساني، استجابة للأزمات وأخصائيون متطوعون مع U.Psy.",
    },
  },
  "/services": {
    title: {
      en: "Services: protocols, not packages",
      fr: "Services : des protocoles, pas des forfaits",
      ar: "الخدمات: بروتوكولات لا باقات",
    },
    description: {
      en: "Therapy, mental preparation and assessments built as structured protocols, with clear goals and measured progress.",
      fr: "Thérapie, préparation mentale et évaluations construites comme des protocoles structurés, avec des objectifs clairs et des progrès mesurés.",
      ar: "علاج وتحضير ذهني وتقييمات مبنية كبروتوكولات منظمة، بأهداف واضحة وتقدم مقيس.",
    },
  },
  "/services/consulting-for-organizations": {
    title: {
      en: "Psychology consulting for organisations",
      fr: "Conseil en psychologie pour les organisations",
      ar: "استشارات نفسية للمؤسسات",
    },
    description: {
      en: "Sport, work and campus: diagnostics, programmes and training by U.Psy psychologists for clubs, companies and universities.",
      fr: "Sport, travail et campus : diagnostics, programmes et formations par les psychologues U.Psy pour clubs, entreprises et universités.",
      ar: "الرياضة والعمل والجامعة: تشخيصات وبرامج وتكوينات من أخصائيي U.Psy للأندية والمقاولات والجامعات.",
    },
    langs: ["en"],
  },
  "/talent-innovation-hub": {
    title: {
      en: "Talent & Innovation Hub",
      fr: "Talent & Innovation Hub",
      ar: "مركز المواهب والابتكار",
    },
    description: {
      en: "Where U.Psy develops new talent and ideas in psychology: internships, research projects and innovation partnerships.",
      fr: "Là où U.Psy fait grandir les talents et les idées en psychologie : stages, projets de recherche et partenariats d'innovation.",
      ar: "حيث تطوّر U.Psy المواهب والأفكار الجديدة في علم النفس: تداريب ومشاريع بحث وشراكات ابتكار.",
    },
  },
  "/explore": {
    title: { en: "Site map", fr: "Plan du site", ar: "خريطة الموقع" },
    description: {
      en: "Every U.Psy page in one place: care, athletes, organisations, learning, the League and resources.",
      fr: "Toutes les pages de U.Psy au même endroit : soins, sportifs, organisations, formation, la Ligue et les ressources.",
      ar: "كل صفحات U.Psy في مكان واحد: الرعاية، الرياضيون، المؤسسات، التكوين، الرابطة والموارد.",
    },
  },
  "/free-score": {
    title: {
      en: "Free mental performance score",
      fr: "Score de performance mentale gratuit",
      ar: "نتيجة الأداء الذهني مجاناً",
    },
    description: {
      en: "Answer a few questions and get your mental performance score in minutes, with what it means and how to improve it.",
      fr: "Répondez à quelques questions et obtenez votre score de performance mentale en quelques minutes, avec son sens et comment progresser.",
      ar: "أجب عن بضعة أسئلة واحصل على نتيجة أدائك الذهني في دقائق، مع معناها وكيف تتحسن.",
    },
  },
  "/learn/live": {
    title: { en: "Live classes", fr: "Cours en direct", ar: "الدروس المباشرة" },
    description: {
      en: "Live classes and webinars with U.Psy psychologists: programme, registration, attendance certificates and replays.",
      fr: "Cours en direct et webinaires avec les psychologues U.Psy : programme, inscription, certificats de présence et replays.",
      ar: "دروس مباشرة وندوات مع أخصائيي U.Psy: البرنامج، التسجيل، شهادات الحضور والتسجيلات.",
    },
  },
  "/learn/live/series": {
    title: {
      en: "Class series and playlists",
      fr: "Séries et parcours de cours",
      ar: "سلاسل الدروس وقوائمها",
    },
    description: {
      en: "Live classes grouped into series: follow a full theme from start to finish with U.Psy psychologists.",
      fr: "Des cours en direct regroupés en séries : suivez un thème complet du début à la fin avec les psychologues U.Psy.",
      ar: "دروس مباشرة مجمّعة في سلاسل: تابع موضوعاً كاملاً من البداية إلى النهاية مع أخصائيي U.Psy.",
    },
  },
  "/learn/trainings": {
    title: {
      en: "Certified trainings",
      fr: "Formations certifiantes",
      ar: "تكوينات بشهادة",
    },
    description: {
      en: "Certified trainings in clinical and sport psychology for practitioners and students, with a verifiable certificate.",
      fr: "Formations certifiantes en psychologie clinique et du sport pour praticiens et étudiants, avec un certificat vérifiable.",
      ar: "تكوينات بشهادة في علم النفس الإكلينيكي والرياضي للممارسين والطلبة، مع شهادة قابلة للتحقق.",
    },
  },
  "/publications": {
    title: { en: "Publications", fr: "Publications", ar: "المنشورات" },
    description: {
      en: "Booklets, guides and studies published by U.Psy and the League, in print and digital.",
      fr: "Livrets, guides et études publiés par U.Psy et la Ligue, en version papier et numérique.",
      ar: "كتيبات وأدلة ودراسات تنشرها U.Psy والرابطة، ورقياً ورقمياً.",
    },
  },
  "/lsspm": {
    title: {
      en: "League documents (LSSPM)",
      fr: "Documents de la Ligue (LSSPM)",
      ar: "وثائق الرابطة (LSSPM)",
    },
    description: {
      en: "The League's internal rules, ethics charter and sworn statement: the texts every member commits to.",
      fr: "Règlement intérieur, charte éthique et déclaration sur l'honneur de la Ligue : les textes qui engagent chaque membre.",
      ar: "النظام الداخلي وميثاق الأخلاقيات والتصريح بالشرف للرابطة: النصوص التي يلتزم بها كل عضو.",
    },
    langs: ["fr", "en"],
  },
  "/academy": {
    title: {
      en: "U.Psy Academy: hybrid certified programmes",
      fr: "U.Psy Academy : formations hybrides certifiantes",
      ar: "أكاديمية U.Psy: تكوينات هجينة بشهادة",
    },
    description: {
      en: "Four certified tracks, in person and online: sport and performance psychology, mental preparation, resilience and leadership, advanced clinical practice.",
      fr: "Quatre parcours certifiants, en présentiel et en ligne : psychologie du sport, préparation mentale, résilience et leadership, pratique clinique avancée.",
      ar: "أربعة مسارات بشهادة، حضورياً وعن بعد: علم نفس الرياضة والأداء، التحضير الذهني، المرونة والقيادة، الممارسة الإكلينيكية المتقدمة.",
    },
    langs: ["fr"],
  },
  "/legal": {
    title: {
      en: "Legal information",
      fr: "Mentions légales",
      ar: "المعلومات القانونية",
    },
    description: {
      en: "Publisher and hosting information, ethics and confidentiality, and telehealth security at U.Psy.",
      fr: "Éditeur et hébergement, éthique et confidentialité, et sécurité de la téléconsultation chez U.Psy.",
      ar: "معلومات الناشر والاستضافة، الأخلاقيات والسرية، وأمن الاستشارة عن بعد في U.Psy.",
    },
    langs: ["fr", "en"],
  },
  "/privacy": {
    title: {
      en: "Privacy policy",
      fr: "Politique de confidentialité",
      ar: "سياسة الخصوصية",
    },
    description: {
      en: "How U.Psy collects, uses, stores and protects personal and health data, under Moroccan law 09-08 and the GDPR.",
      fr: "Comment U.Psy collecte, utilise, conserve et protège les données personnelles et de santé, conformément à la loi 09-08 et au RGPD.",
      ar: "كيف تجمع U.Psy البيانات الشخصية والصحية وتستعملها وتحفظها وتحميها، وفق القانون المغربي 09-08 والنظام الأوروبي.",
    },
    langs: ["fr", "en"],
  },
  "/terms": {
    title: {
      en: "Terms of service",
      fr: "Conditions générales d'utilisation",
      ar: "شروط الاستخدام",
    },
    description: {
      en: "The terms that govern use of U.Psy: accounts, bookings, cancellations, payments, specialists and liability.",
      fr: "Les conditions qui encadrent l'utilisation de U.Psy : compte, réservations, annulations, paiements, spécialistes et responsabilité.",
      ar: "الشروط التي تؤطر استعمال U.Psy: الحساب، الحجوزات، الإلغاء، الأداء، المختصون والمسؤولية.",
    },
    langs: ["fr", "en"],
  },
  "/observatoire": {
    title: {
      en: "U.Psy Observatory: national mental health study",
      fr: "L'Observatoire U.Psy : étude nationale sur la santé mentale",
      ar: "مرصد U.Psy: دراسة وطنية حول الصحة النفسية",
    },
    description: {
      en: "Take part in the U.Psy Observatory's anonymous study on access to psychological care: barriers, fair price and expectations. 5 minutes.",
      fr: "Participez à l'étude anonyme de l'Observatoire U.Psy sur l'accès aux soins psychologiques : freins, prix acceptable et attentes. 5 minutes.",
      ar: "شارك في دراسة مرصد U.Psy المجهولة حول الوصول إلى الرعاية النفسية: العوائق، الثمن المقبول والتطلعات. 5 دقائق.",
    },
    langs: ["fr", "ar"],
  },
  "/membership": {
    title: {
      en: "Membership: the U.Psy performance psychology system",
      fr: "Adhésion : le système de psychologie de la performance",
      ar: "العضوية: نظام علم نفس الأداء U.Psy",
    },
    description: {
      en: "Choose your tier: Discover, Student, Athlete, Coach, Practitioner, Organisation or Elite. Community, protocols, certifications and more.",
      fr: "Choisissez votre formule : Découverte, Étudiant, Sportif, Coach, Praticien, Organisation ou Élite. Communauté, protocoles, certifications et plus.",
      ar: "اختر باقتك: اكتشاف، طالب، رياضي، مدرب، ممارس، مؤسسة أو نخبة. المجتمع والبروتوكولات والشهادات وغيرها.",
    },
  },
  "/learn": {
    title: {
      en: "U.Psy Academy: learn from the network's clinicians",
      fr: "Académie U.Psy : apprendre avec les cliniciens du réseau",
      ar: "أكاديمية U.Psy: تعلّم مع مختصي الشبكة",
    },
    description: {
      en: "Structured courses on mental health, resilience and performance psychology, taught by named U.Psy clinicians.",
      fr: "Des cours structurés sur la santé mentale, la résilience et la psychologie de la performance, donnés par des cliniciens U.Psy identifiés.",
      ar: "دورات منظمة في الصحة النفسية والمرونة وعلم نفس الأداء، يقدمها مختصون معروفون من U.Psy.",
    },
  },
  "/press": {
    title: {
      en: "Press and media kit",
      fr: "Presse et kit média",
      ar: "الصحافة والملف الإعلامي",
    },
    description: {
      en: "Media kit, founder bio, boilerplate and press contact for U.Psy, the Moroccan mental health and performance platform.",
      fr: "Kit média, biographie du fondateur, présentation et contact presse de U.Psy, plateforme marocaine de psychologie et de performance mentale.",
      ar: "ملف إعلامي، سيرة المؤسس، نص تعريفي وجهة اتصال صحفية لـ U.Psy، المنصة المغربية للصحة النفسية والأداء الذهني.",
    },
  },
  "/center": {
    title: {
      en: "Training Center: community, courses and certifications",
      fr: "Centre de formation : communauté, cours et certifications",
      ar: "مركز التكوين: المجتمع، الدورات والشهادات",
    },
    description: {
      en: "Courses, peer cohorts, expert Q&A sessions and certification pathways. Join the U.Psy Training Center.",
      fr: "Formations, cohortes entre pairs, sessions de questions avec des experts et parcours de certification. Rejoignez le Centre de formation U.Psy.",
      ar: "تكوينات، مجموعات من الأقران، جلسات أسئلة مع الخبراء ومسارات للشهادات. انضم إلى مركز التكوين U.Psy.",
    },
  },
  "/center/schools": {
    title: {
      en: "Schools and academies of the Training Center",
      fr: "Écoles et académies du Centre de formation",
      ar: "مدارس وأكاديميات مركز التكوين",
    },
    description: {
      en: "Eleven schools: clinical psychology, sport performance, psychometrics, social work, civic leadership, humanitarian practice, research and AI.",
      fr: "Onze écoles : psychologie clinique, performance sportive, psychométrie, travail social, leadership citoyen, pratique humanitaire, recherche et IA.",
      ar: "إحدى عشرة مدرسة: علم النفس السريري، الأداء الرياضي، القياس النفسي، العمل الاجتماعي، القيادة المدنية، العمل الإنساني، البحث والذكاء الاصطناعي.",
    },
  },
  "/resources": {
    title: {
      en: "Mental health resource library",
      fr: "Bibliothèque de ressources en santé mentale",
      ar: "مكتبة موارد الصحة النفسية",
    },
    description: {
      en: "Free articles, guides, worksheets, audio and video on anxiety, depression, mindfulness, sport psychology and more.",
      fr: "Articles, guides, fiches pratiques, audios et vidéos gratuits sur l'anxiété, la dépression, la pleine conscience, la psychologie du sport et plus.",
      ar: "مقالات وأدلة وبطاقات عملية وتسجيلات صوتية وفيديوهات مجانية عن القلق والاكتئاب واليقظة الذهنية وعلم النفس الرياضي.",
    },
  },
  "/soleterre": {
    title: {
      en: "Soleterre: school wellbeing partnership",
      fr: "Soleterre : partenariat bien-être scolaire",
      ar: "Soleterre: شراكة الرفاه المدرسي",
    },
    description: {
      en: "U.Psy's Soleterre partnership brings PERMA and EPOCH wellbeing assessments to schools in Kenitra and Qaria.",
      fr: "Le partenariat Soleterre de U.Psy apporte les évaluations de bien-être PERMA et EPOCH aux écoles de Kénitra et de Qaria.",
      ar: "تحمل شراكة Soleterre من U.Psy تقييمات الرفاه PERMA وEPOCH إلى مدارس القنيطرة والقرية.",
    },
  },
  "/pricing-specialists": {
    title: {
      en: "Plans and pricing for specialists",
      fr: "Formules et tarifs pour les spécialistes",
      ar: "الصيغ والأسعار للمختصين",
    },
    description: {
      en: "Choose the plan that fits your practice: Free, Pro or Elite. Pay only when you grow.",
      fr: "Choisissez la formule adaptée à votre cabinet : Gratuit, Pro ou Elite. Vous ne payez que quand vous grandissez.",
      ar: "اختر الصيغة المناسبة لعيادتك: مجانية أو Pro أو Elite. لا تدفع إلا عندما تنمو.",
    },
  },
  "/campaigns/join-specialist": {
    title: {
      en: "Join U.Psy: 3 months at 0% commission",
      fr: "Rejoignez U.Psy : 3 mois à 0 % de commission",
      ar: "انضم إلى U.Psy: 3 أشهر بدون عمولة",
    },
    description: {
      en: "Psychologist? Join a curated network of accredited psychologists in Morocco: 3 months at 0% commission, verified profile, booking and video handled.",
      fr: "Psychologue ? Rejoignez un réseau sélectif de psychologues accrédités au Maroc : 3 mois à 0 % de commission, profil vérifié, réservations et visio gérées.",
      ar: "أخصائي نفسي؟ انضم إلى شبكة مختارة من الأخصائيين المعتمدين في المغرب: 3 أشهر بدون عمولة، ملف موثّق، وحجوزات وحصص مرئية.",
    },
  },
  "/campaigns/first-session": {
    title: {
      en: "Your first session at -20%",
      fr: "Votre première séance à -20 %",
      ar: "جلستك الأولى بخصم 20٪",
    },
    description: {
      en: "Book your first session with a verified psychologist and get 20% off with code WELCOME20. Video or in person, in four languages.",
      fr: "Réservez votre première séance avec un psychologue vérifié : 20 % de réduction avec le code WELCOME20. En visio ou au cabinet, en quatre langues.",
      ar: "احجز جلستك الأولى مع أخصائي نفسي موثَّق واستفد من خصم 20٪ بالرمز WELCOME20. عن بعد أو في العيادة، بأربع لغات.",
    },
  },
  "/campaigns/lsspm": {
    title: {
      en: "LSSPM × U.Psy: join the League of specialists",
      fr: "LSSPM × U.Psy : rejoignez la Ligue des spécialistes",
      ar: "LSSPM × U.Psy: انضم إلى رابطة المختصين",
    },
    description: {
      en: "The League of mental health specialists and U.Psy: membership, digital member card, training, supervision, visibility and 3 months without commission.",
      fr: "La Ligue des spécialistes de la santé mentale et U.Psy : adhésion, carte de membre numérique, formations, supervision, visibilité et 3 mois sans commission.",
      ar: "رابطة أخصائيي الصحة النفسية وU.Psy: انخراط، بطاقة عضوية رقمية، تكوين، إشراف، حضور لدى المرضى، وثلاثة أشهر بدون عمولة.",
    },
  },
  "/install": {
    title: {
      en: "Install U.Psy on your phone",
      fr: "Installer U.Psy sur votre téléphone",
      ar: "ثبّت U.Psy على هاتفك",
    },
    description: {
      en: "Add U.Psy to your home screen for a full app experience, on iPhone, Android and any modern browser.",
      fr: "Ajoutez U.Psy à votre écran d'accueil pour une expérience d'application complète, sur iPhone, Android et tout navigateur récent.",
      ar: "أضف U.Psy إلى شاشتك الرئيسية لتجربة تطبيق كاملة، على iPhone وAndroid وكل متصفح حديث.",
    },
  },
};
