import { describe, expect, it } from "vitest";
import { wrapLines } from "@/lib/campaign/studio";

const measure = (s: string) => s.length * 10;

describe("wrapLines", () => {
  it("breaks at word boundaries within the width", () => {
    expect(wrapLines("one two three four", 100, measure)).toEqual([
      "one two",
      "three four",
    ]);
  });
  it("keeps explicit line breaks and empty lines", () => {
    expect(wrapLines("a\n\nb", 100, measure)).toEqual(["a", "", "b"]);
  });
  it("keeps a word longer than the width on its own line", () => {
    expect(wrapLines("supercalifragilistic ok", 50, measure)).toEqual([
      "supercalifragilistic",
      "ok",
    ]);
  });
});
