import { describe, expect, it } from "vitest";
import {
  advance,
  goalPct,
  levelOf,
  masteryPct,
  summary,
  type Item,
} from "@/lib/exams/practice";

const item = (id: string): Item => ({
  q: {
    id,
    kind: "single",
    section: null,
    points: 1,
    prompt: id,
    prompt_ar: null,
    prompt_en: null,
    options: [],
  },
  retry: false,
});

describe("levels", () => {
  it("climbs at 100, 300, 600 XP", () => {
    expect(levelOf(0)).toEqual({ level: 1, into: 0, span: 100, pct: 0 });
    expect(levelOf(99).level).toBe(1);
    expect(levelOf(100).level).toBe(2);
    expect(levelOf(450)).toEqual({ level: 3, into: 150, span: 300, pct: 50 });
    expect(levelOf(600).level).toBe(4);
  });

  it("caps the daily goal at 100 %", () => {
    expect(goalPct(30, 50)).toBe(60);
    expect(goalPct(80, 50)).toBe(100);
    expect(masteryPct({ pool: 8, mastered: 2 })).toBe(25);
    expect(masteryPct(undefined)).toBe(0);
  });
});

describe("session", () => {
  it("asks a missed question again once, at the end", () => {
    let q = [item("a"), item("b")];
    q = advance(q, true);
    expect(q.map((x) => [x.q.id, x.retry])).toEqual([
      ["b", false],
      ["a", true],
    ]);
    q = advance(q, false);
    q = advance(q, true);
    expect(q).toEqual([]);
  });

  it("scores first tries only, XP from every answer", () => {
    const s = summary([
      { id: "a", correct: false, xp: 0, retry: false },
      { id: "b", correct: true, xp: 10, retry: false },
      { id: "a", correct: true, xp: 10, retry: true },
    ]);
    expect(s).toEqual({
      asked: 2,
      right: 1,
      xp: 20,
      accuracy: 50,
      perfect: false,
    });
    expect(
      summary([{ id: "x", correct: true, xp: 10, retry: false }]).perfect,
    ).toBe(true);
  });
});
