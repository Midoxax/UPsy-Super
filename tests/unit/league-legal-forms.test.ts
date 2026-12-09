import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  LEAGUE_CONTACT,
  LEAGUE_PHONE,
  LEGAL_FORMS,
  legalFormHref,
} from "@/lib/league/contact";

describe("League legalisation forms", () => {
  it("every form linked from the site is in public/", () => {
    for (const langs of Object.values(LEGAL_FORMS))
      for (const href of Object.values(langs))
        expect(existsSync(path.join("public", href)), href).toBe(true);
  });

  it("serves the Arabic form in Arabic and the French one otherwise", () => {
    expect(legalFormHref("honour", "ar")).toBe(LEGAL_FORMS.honour.ar);
    expect(legalFormHref("honour", "en")).toBe(LEGAL_FORMS.honour.fr);
    expect(legalFormHref("reglement", "fr")).toBe(LEGAL_FORMS.reglement.fr);
    expect(legalFormHref("ethics", "fr")).toBeNull();
  });

  it("prints the League's current phone number", () => {
    expect(LEAGUE_CONTACT).toContain(LEAGUE_PHONE);
    expect(LEAGUE_PHONE.replace(/\D/g, "")).toBe("212774351194");
  });
});
