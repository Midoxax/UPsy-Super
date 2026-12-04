// Every page in the XML sitemap must carry its own head copy in the server
// HTML. Without it the page shows the site's generic title to search engines
// and in WhatsApp/LinkedIn previews, which never run JavaScript.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { seoForPath } from "@/lib/seo/meta";
import { SITE_URL } from "@/config/site";

const locs = [
  ...readFileSync("public/sitemap.xml", "utf8").matchAll(
    /<loc>([^<]+)<\/loc>/g,
  ),
].map((m) => m[1].replace(/^https?:\/\/[^/]+/, "") || "/");

// Blog posts and city/country landings get their copy from route loaders.
const fromLoader = /^\/(fr\/|ar\/)?(blog\/.|psychologue(-en-ligne)?\/.)/;
const pages = locs.filter((p) => !fromLoader.test(p));

describe("sitemap pages have curated head copy", () => {
  it("finds the sitemap", () => {
    expect(pages.length).toBeGreaterThan(100);
  });

  it.each(pages)("%s", (path) => {
    const seo = seoForPath(path);
    expect(seo.curated, "add an entry in src/lib/seo").toBe(true);
    expect(seo.noindex, "noindex pages do not belong in the sitemap").toBe(
      false,
    );
    expect(seo.title.length).toBeLessThanOrEqual(70);
    // Arabic runs shorter than French or English for the same sentence.
    expect(seo.description.length).toBeGreaterThanOrEqual(50);
    expect(seo.description.length).toBeLessThanOrEqual(170);
  });
});

describe("partly translated pages", () => {
  it("canonicalise to a language the page is written in", () => {
    expect(seoForPath("/ar/academy").canonical).toBe(`${SITE_URL}/fr/academy`);
    expect(seoForPath("/fr/brand").canonical).toBe(`${SITE_URL}/brand`);
    expect(seoForPath("/ar/academy").title).toMatch(/formations hybrides/);
  });

  it("aliases point at the main URL", () => {
    expect(seoForPath("/assessments").canonical).toBe(
      `${SITE_URL}/assessment-lab`,
    );
  });

  it("signed-in pages are noindex", () => {
    for (const p of ["/ai-assistant", "/learn/live/manage", "/inbox"])
      expect(seoForPath(p).noindex).toBe(true);
  });
});
