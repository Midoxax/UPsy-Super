import { describe, expect, it } from "vitest";
import {
  formatQuestion,
  parseQuestions,
  publishBlockers,
  slugify,
} from "@/lib/exams/admin";

describe("parseQuestions", () => {
  it("reads single, multiple and true/false questions with sections and explanations", () => {
    const { questions, errors } =
      parseQuestions(`[Éthique] Le secret professionnel s'applique :
- seulement en cabinet
* à toute information confiée
- sauf aux mineurs
> Code de déontologie, art. 7.

Quelles techniques relèvent de la TCC ?
* restructuration cognitive
* exposition graduée
- interprétation des rêves

La fenêtre de tolérance est un concept de régulation.
* Vrai
- Faux`);
    expect(errors).toEqual([]);
    expect(questions).toHaveLength(3);
    expect(questions[0]).toMatchObject({
      section: "Éthique",
      kind: "single",
      prompt: "Le secret professionnel s'applique :",
      correct: ["b"],
      explanation: "Code de déontologie, art. 7.",
    });
    expect(questions[0].options.map((o) => o.id)).toEqual(["a", "b", "c"]);
    expect(questions[1]).toMatchObject({
      kind: "multiple",
      correct: ["a", "b"],
      section: null,
    });
    expect(questions[2]).toMatchObject({ kind: "true_false", correct: ["a"] });
  });

  it("reports each broken block and keeps the good ones", () => {
    const { questions, errors } = parseQuestions(`Sans bonne réponse
- a
- b

Une seule option
* a

Correcte
* oui
- non`);
    expect(questions).toHaveLength(1);
    expect(errors).toEqual([
      "Question 1: mark the right option with *",
      "Question 2: 2 to 8 options needed",
    ]);
  });

  it("round-trips through the text format", () => {
    const src = "[S] Q ?\n- a\n* b\n> why";
    const [q] = parseQuestions(src).questions;
    expect(formatQuestion(q)).toBe(src);
  });
});

describe("admin helpers", () => {
  it("slugifies French titles", () => {
    expect(slugify("Certification — Préparateur mental (Niveau 1)")).toBe(
      "certification-preparateur-mental-niveau-1",
    );
  });

  it("lists what blocks publishing", () => {
    expect(
      publishBlockers({
        title: "Exam",
        question_count: 30,
        bankSize: 12,
        windows: 0,
      }),
    ).toEqual(["questions", "window"]);
    expect(
      publishBlockers({
        title: "Exam",
        question_count: 10,
        bankSize: 10,
        windows: 1,
      }),
    ).toEqual([]);
  });
});
