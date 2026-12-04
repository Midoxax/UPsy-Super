import { describe, expect, it } from "vitest";
import {
  answeredCount,
  choose,
  clockLevel,
  clockOffset,
  formatClock,
  msLeft,
  parseBackup,
  reconcile,
  startError,
  type Backup,
} from "@/lib/exams/runner";

const backup = (over: Partial<Backup> = {}): Backup => ({
  attempt_id: "a1",
  answers: { q1: ["a"] },
  seq: 4,
  synced_seq: 2,
  signals: [],
  flagged: [],
  saved_at: "2026-12-04T10:00:00Z",
  ...over,
});

describe("device backup", () => {
  it("keeps the device copy when it is newer than the server's", () => {
    const r = reconcile(
      { attempt_id: "a1", answers: {}, answers_seq: 2 },
      backup(),
    );
    expect(r.answers).toEqual({ q1: ["a"] });
    expect(r.unsynced).toBe(true);
  });

  it("takes the server copy when it is as new or newer, or another attempt", () => {
    const server = { attempt_id: "a1", answers: { q1: ["b"] }, answers_seq: 4 };
    expect(reconcile(server, backup()).answers).toEqual({ q1: ["b"] });
    const other = reconcile(
      { ...server, attempt_id: "a2", answers_seq: 0 },
      backup(),
    );
    expect(other.answers).toEqual({ q1: ["b"] });
    expect(other.local).toBeNull();
  });

  it("reads a damaged backup as none", () => {
    expect(parseBackup("{not json")).toBeNull();
    expect(parseBackup('{"seq":1}')).toBeNull();
    expect(parseBackup(JSON.stringify(backup()))?.seq).toBe(4);
  });
});

describe("clock", () => {
  it("counts down on the server's time, whatever the device says", () => {
    const device = Date.parse("2026-12-04T10:00:00Z");
    // device is 2 minutes slow
    const off = clockOffset("2026-12-04T10:02:00Z", device);
    expect(msLeft("2026-12-04T10:12:00Z", off, device)).toBe(10 * 60_000);
    expect(msLeft("2026-12-04T10:01:00Z", off, device)).toBe(0);
  });

  it("formats and colours the time left", () => {
    expect(formatClock(65_000)).toBe("01:05");
    expect(formatClock(3_725_000)).toBe("1:02:05");
    expect(clockLevel(30_000)).toBe("last");
    expect(clockLevel(4 * 60_000)).toBe("soon");
    expect(clockLevel(20 * 60_000)).toBe("calm");
  });
});

describe("answering", () => {
  it("keeps one answer for single choice and toggles multiple choice", () => {
    let a = choose({}, { id: "q", kind: "single" }, "a");
    a = choose(a, { id: "q", kind: "single" }, "b");
    expect(a.q).toEqual(["b"]);
    let m = choose({}, { id: "m", kind: "multiple" }, "c");
    m = choose(m, { id: "m", kind: "multiple" }, "a");
    expect(m.m).toEqual(["a", "c"]);
    m = choose(m, { id: "m", kind: "multiple" }, "c");
    expect(m.m).toEqual(["a"]);
    expect(
      answeredCount({ ...m, x: [] }, [{ id: "m" }, { id: "x" }, { id: "y" }]),
    ).toBe(1);
  });

  it("recognises the server's refusals", () => {
    expect(startError("window not open")).toBe("window not open");
    expect(startError("something else")).toBeNull();
  });
});
