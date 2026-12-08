import { describe, expect, it } from "vitest";
import { sameName } from "@/lib/league/sameName";

describe("sameName", () => {
  it("ignores case, accents, order and initials", () => {
    expect(sameName("Hélène Benali", "BENALI helene")).toBe(true);
    expect(sameName("Salma B. El-Idrissi", "El Idrissi Salma")).toBe(true);
    expect(sameName("سلمى بنعلي", "بنعلي سلمى")).toBe(true);
  });
  it("flags different people and empty names", () => {
    expect(sameName("Salma Benali", "Samir Benali")).toBe(false);
    expect(sameName("", "")).toBe(false);
  });
});
