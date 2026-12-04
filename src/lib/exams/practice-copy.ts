// Copy for practice mode, in fr / en / ar.
import { useLocale } from "@/contexts/LocaleContext";

const fr = {
  lang: "fr" as "fr" | "en" | "ar",
  eyebrow: "Entraînement",
  close: "Quitter",
  lead: "Des séries courtes pour préparer l'examen. Chaque réponse est corrigée tout de suite, avec son explication. Les questions d'entraînement ne sont jamais celles de l'examen.",
  streak: (n: number) => (n === 1 ? "1 jour" : `${n} jours`),
  streakLabel: "Série",
  streakHint: (played: boolean): string =>
    played
      ? "Série prolongée aujourd'hui."
      : "Répondez à une question aujourd'hui pour prolonger la série.",
  level: (n: number) => `Niveau ${n}`,
  levelNames: [
    "Débutant",
    "Apprenti",
    "Praticien",
    "Confirmé",
    "Avancé",
    "Expert",
    "Maître",
  ],
  xp: (n: number) => `${n} XP`,
  toNext: (n: number) => `${n} XP avant le niveau suivant`,
  goal: "Objectif du jour",
  goalOf: (a: number, b: number) => `${a} / ${b} XP`,
  mastery: "Maîtrise",
  masteryOf: (a: number, b: number) => `${a} / ${b} questions maîtrisées`,
  start: "Commencer une série",
  again: "Nouvelle série",
  empty: "Aucune question d'entraînement pour cet examen pour l'instant.",
  check: "Vérifier",
  continue: "Continuer",
  right: ["Exact !", "Bien vu.", "Parfait.", "C'est ça."],
  wrong: "Pas tout à fait.",
  answerWas: "Bonne réponse :",
  retry: "On la revoit à la fin de la série.",
  again2: "Deuxième essai",
  multiple: "Plusieurs réponses possibles",
  doneTitle: (perfect: boolean): string =>
    perfect ? "Série parfaite !" : "Série terminée",
  doneXp: (n: number) => `+${n} XP`,
  accuracy: (n: number) => `${n} % de bonnes réponses du premier coup`,
  goalReached: "Objectif du jour atteint.",
  backToExams: "Centre d'examens",
  error: "Impossible de charger l'entraînement. Réessayez.",
  slow: "Doucement : prenez le temps de lire chaque question.",
  signIn: "Connectez-vous pour vous entraîner.",
  practice: "S'entraîner",
};
export type PracticeCopy = typeof fr;

const en: PracticeCopy = {
  lang: "en",
  eyebrow: "Practice",
  close: "Leave",
  lead: "Short sets to prepare for the exam. Each answer is marked at once, with its explanation. Practice questions are never the exam's.",
  streak: (n) => (n === 1 ? "1 day" : `${n} days`),
  streakLabel: "Streak",
  streakHint: (played) =>
    played
      ? "Streak extended today."
      : "Answer one question today to keep your streak.",
  level: (n) => `Level ${n}`,
  levelNames: [
    "Beginner",
    "Apprentice",
    "Practitioner",
    "Proficient",
    "Advanced",
    "Expert",
    "Master",
  ],
  xp: (n) => `${n} XP`,
  toNext: (n) => `${n} XP to the next level`,
  goal: "Daily goal",
  goalOf: (a, b) => `${a} / ${b} XP`,
  mastery: "Mastery",
  masteryOf: (a, b) => `${a} / ${b} questions mastered`,
  start: "Start a set",
  again: "New set",
  empty: "No practice questions for this exam yet.",
  check: "Check",
  continue: "Continue",
  right: ["Correct!", "Well spotted.", "Perfect.", "That's it."],
  wrong: "Not quite.",
  answerWas: "Right answer:",
  retry: "We'll come back to it at the end of the set.",
  again2: "Second try",
  multiple: "Several answers possible",
  doneTitle: (perfect) => (perfect ? "Perfect set!" : "Set complete"),
  doneXp: (n) => `+${n} XP`,
  accuracy: (n) => `${n}% right first time`,
  goalReached: "Daily goal reached.",
  backToExams: "Exam centre",
  error: "Practice could not load. Try again.",
  slow: "Easy: take the time to read each question.",
  signIn: "Sign in to practise.",
  practice: "Practise",
};

const ar: PracticeCopy = {
  lang: "ar",
  eyebrow: "تدريب",
  close: "خروج",
  lead: "سلاسل قصيرة للاستعداد للامتحان. تُصحَّح كل إجابة فوراً مع شرحها. أسئلة التدريب ليست أبداً أسئلة الامتحان.",
  streak: (n) => (n === 1 ? "يوم واحد" : `${n} أيام`),
  streakLabel: "السلسلة",
  streakHint: (played) =>
    played
      ? "تم تمديد السلسلة اليوم."
      : "أجب عن سؤال واحد اليوم للحفاظ على سلسلتك.",
  level: (n) => `المستوى ${n}`,
  levelNames: ["مبتدئ", "متدرّب", "ممارس", "متمكّن", "متقدّم", "خبير", "أستاذ"],
  xp: (n) => `${n} نقطة`,
  toNext: (n) => `${n} نقطة قبل المستوى التالي`,
  goal: "هدف اليوم",
  goalOf: (a, b) => `${a} / ${b} نقطة`,
  mastery: "الإتقان",
  masteryOf: (a, b) => `${a} / ${b} أسئلة متقنة`,
  start: "ابدأ سلسلة",
  again: "سلسلة جديدة",
  empty: "لا توجد أسئلة تدريب لهذا الامتحان حالياً.",
  check: "تحقّق",
  continue: "متابعة",
  right: ["صحيح!", "أحسنت.", "ممتاز.", "هذا هو."],
  wrong: "ليس تماماً.",
  answerWas: "الإجابة الصحيحة:",
  retry: "سنعود إليه في نهاية السلسلة.",
  again2: "محاولة ثانية",
  multiple: "عدة إجابات ممكنة",
  doneTitle: (perfect) => (perfect ? "سلسلة مثالية!" : "انتهت السلسلة"),
  doneXp: (n) => `+${n} نقطة`,
  accuracy: (n) => `${n}٪ إجابات صحيحة من أول مرة`,
  goalReached: "تم بلوغ هدف اليوم.",
  backToExams: "مركز الامتحانات",
  error: "تعذّر تحميل التدريب. حاول مجدداً.",
  slow: "على مهلك: خذ وقتك لقراءة كل سؤال.",
  signIn: "سجّل الدخول للتدرّب.",
  practice: "تدرّب",
};

export function usePracticeCopy(): PracticeCopy {
  const { locale } = useLocale();
  return locale === "ar" ? ar : locale === "en" ? en : fr;
}
