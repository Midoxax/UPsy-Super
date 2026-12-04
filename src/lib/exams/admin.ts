// Exam administration helpers: the plain-text question format the author
// pastes, and the checks the database repeats (exam_question_check).
//
// Format: one block per question, blocks separated by a blank line.
//   [Section] Question text          ← "[Section] " is optional
//   * right option                   ← "*" marks a correct option
//   - wrong option                   ← "-" marks a wrong one
//   > Explanation shown after review ← optional
// One correct option → single choice (true/false when the options are
// Vrai/Faux or True/False); several → multiple choice.

export type DraftQuestion = {
  section: string | null;
  kind: "single" | "multiple" | "true_false";
  prompt: string;
  options: { id: string; text: string }[];
  correct: string[];
  explanation: string | null;
};

const IDS = "abcdefgh";
const TF = new Set(["vrai", "faux", "true", "false", "صحيح", "خطأ"]);

export function parseQuestions(text: string): {
  questions: DraftQuestion[];
  errors: string[];
} {
  const questions: DraftQuestion[] = [];
  const errors: string[] = [];
  const blocks = text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  blocks.forEach((block, i) => {
    const n = i + 1;
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const promptLines: string[] = [];
    const options: { id: string; text: string; ok: boolean }[] = [];
    const explanation: string[] = [];
    for (const l of lines) {
      const m = /^([*-])\s+(.+)$/.exec(l);
      if (m)
        options.push({
          id: IDS[options.length] ?? "",
          text: m[2].trim(),
          ok: m[1] === "*",
        });
      else if (l.startsWith(">")) explanation.push(l.slice(1).trim());
      else if (options.length === 0) promptLines.push(l);
      else {
        errors.push(`Question ${n}: unexpected line "${l.slice(0, 40)}"`);
        return;
      }
    }
    let prompt = promptLines.join(" ").trim();
    let section: string | null = null;
    const s = /^\[([^\]]{1,80})\]\s*(.*)$/.exec(prompt);
    if (s) {
      section = s[1].trim();
      prompt = s[2].trim();
    }
    if (prompt.length < 3)
      return void errors.push(`Question ${n}: the question text is missing`);
    if (options.length < 2 || options.length > 8)
      return void errors.push(`Question ${n}: 2 to 8 options needed`);
    const correct = options.filter((o) => o.ok).map((o) => o.id);
    if (correct.length === 0)
      return void errors.push(`Question ${n}: mark the right option with *`);
    const tf =
      options.length === 2 &&
      correct.length === 1 &&
      options.every((o) => TF.has(o.text.toLowerCase()));
    questions.push({
      section,
      kind: correct.length > 1 ? "multiple" : tf ? "true_false" : "single",
      prompt,
      options: options.map(({ id, text }) => ({ id, text })),
      correct,
      explanation: explanation.join(" ") || null,
    });
  });
  return { questions, errors };
}

// Back to the text format, to edit a question in place.
export function formatQuestion(
  q: Pick<
    DraftQuestion,
    "section" | "prompt" | "options" | "correct" | "explanation"
  >,
): string {
  const head = (q.section ? `[${q.section}] ` : "") + q.prompt;
  const opts = q.options.map(
    (o) => `${q.correct.includes(o.id) ? "*" : "-"} ${o.text}`,
  );
  return [head, ...opts, ...(q.explanation ? [`> ${q.explanation}`] : [])].join(
    "\n",
  );
}

export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

// What still stops an exam from opening; empty when it can be published.
export function publishBlockers(e: {
  title: string;
  question_count: number;
  bankSize: number;
  windows: number;
}): ("title" | "questions" | "window")[] {
  const out: ("title" | "questions" | "window")[] = [];
  if (e.title.trim().length < 3) out.push("title");
  if (e.bankSize < e.question_count) out.push("questions");
  if (e.windows === 0) out.push("window");
  return out;
}

// datetime-local value <-> ISO, in the browser's time zone.
export function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export const fromLocalInput = (v: string): string | null =>
  v ? new Date(v).toISOString() : null;
