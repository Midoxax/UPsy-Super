// Practice mode: the pure part. Levels from XP, the daily goal, a session's
// queue (a missed question comes back once at the end) and its summary.
// Data comes from practice_next / practice_answer / practice_stats (see
// supabase/migrations/20261204083000_exam_practice.sql).

import type { Question } from "./runner";

export type PracticeStats = {
  xp: number;
  today_xp: number;
  goal: number;
  streak: number;
  played_today: boolean;
  answered: number;
  exams: Record<string, { pool: number; mastered: number }>;
};

export type Checked = {
  correct: boolean;
  correct_ids: string[];
  explanation: string | null;
  xp: number;
};

// Level n starts at 100 × n(n−1)/2 XP: 0, 100, 300, 600, 1000, 1500…
export const levelStart = (n: number) => (100 * n * (n - 1)) / 2;

export function levelOf(xp: number): {
  level: number;
  into: number;
  span: number;
  pct: number;
} {
  let n = 1;
  while (xp >= levelStart(n + 1)) n++;
  const into = xp - levelStart(n);
  const span = levelStart(n + 1) - levelStart(n);
  return { level: n, into, span, pct: Math.round((into / span) * 100) };
}

export const goalPct = (today: number, goal: number) =>
  goal > 0 ? Math.min(100, Math.round((today / goal) * 100)) : 0;

// The queue moves on after each answer; a missed question is asked again
// once, at the end.
export type Item = { q: Question; retry: boolean };
export function advance(queue: Item[], missed: boolean): Item[] {
  const [head, ...rest] = queue;
  if (!head) return [];
  return missed && !head.retry ? [...rest, { q: head.q, retry: true }] : rest;
}

export type Result = {
  id: string;
  correct: boolean;
  xp: number;
  retry: boolean;
};
export function summary(results: Result[]) {
  const first = results.filter((r) => !r.retry);
  const right = first.filter((r) => r.correct).length;
  return {
    asked: first.length,
    right,
    xp: results.reduce((s, r) => s + r.xp, 0),
    accuracy: first.length ? Math.round((right / first.length) * 100) : 0,
    perfect: first.length > 0 && right === first.length,
  };
}

export const masteryPct = (
  m: { pool: number; mastered: number } | undefined,
) => (m && m.pool > 0 ? Math.round((m.mastered / m.pool) * 100) : 0);
