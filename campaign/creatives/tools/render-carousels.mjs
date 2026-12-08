// Render the campaign carousels to PNG with the Campaign desk studio
// (src/lib/campaign/studio.ts), headless, so the exports match /campaign-desk.
//
// Needs esbuild, playwright and @fontsource/{amiri,fraunces,manrope}
// resolvable from NODE_PATH (or the repo's node_modules).
//   node campaign/creatives/tools/render-carousels.mjs [carouselId ...]
// Writes campaign/creatives/carousels/<id>/<lang>/slide-<n>.png

import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const out = path.resolve(here, "../carousels");
const require = createRequire(
  path.join(process.env.NODE_PATH?.split(path.delimiter)[0] || root, "x"),
);
const { build } = require("esbuild");
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  ({ chromium } = createRequire(import.meta.url)("playwright"));
}
const fontFile = (pkg, f) =>
  path.join(
    path.dirname(require.resolve(`@fontsource/${pkg}/package.json`)),
    "files",
    f,
  );

const fonts = [
  ["Fraunces", 700, "fraunces", "latin"],
  ["Fraunces", 700, "fraunces", "latin-ext"],
  ["Manrope", 500, "manrope", "latin"],
  ["Manrope", 600, "manrope", "latin"],
  ["Manrope", 700, "manrope", "latin"],
  ["Amiri", 400, "amiri", "arabic"],
  ["Amiri", 700, "amiri", "arabic"],
  ["Amiri", 400, "amiri", "latin"],
  ["Amiri", 700, "amiri", "latin"],
];

const specs = JSON.parse(await readFile(path.join(out, "specs.json"), "utf8"));
const ids = process.argv.slice(2).length
  ? process.argv.slice(2)
  : Object.keys(specs).filter((k) => !k.startsWith("_"));

const bundle = await build({
  entryPoints: [path.join(root, "src/lib/campaign/studio.ts")],
  bundle: true,
  format: "iife",
  globalName: "Studio",
  write: false,
});

const css = fonts
  .map(
    ([fam, w, pkg, sub]) =>
      `@font-face{font-family:'${fam}';font-weight:${w};src:url(/fonts/${pkg}-${sub}-${w}-normal.woff2) format('woff2');}`,
  )
  .join("\n");
const html = `<!doctype html><meta charset="utf-8"><style>${css}</style><script>${bundle.outputFiles[0].text}</script>`;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.route("http://studio.local/**", async (route) => {
  const url = new URL(route.request().url());
  if (url.pathname === "/")
    return route.fulfill({ body: html, contentType: "text/html" });
  if (url.pathname.startsWith("/fonts/")) {
    const name = path.basename(url.pathname);
    const pkg = name.split("-")[0];
    return route.fulfill({
      body: await readFile(fontFile(pkg, name)),
      contentType: "font/woff2",
    });
  }
  return route.fulfill({ path: path.join(root, "public", url.pathname) });
});
await page.goto("http://studio.local/");
// Load every face up front so the first canvas draw doesn't fall back.
await page.evaluate(async () => {
  for (const f of [
    "700 80px Fraunces",
    "500 40px Manrope",
    "600 32px Manrope",
    "700 40px Manrope",
    "700 80px Amiri",
    "400 40px Amiri",
  ])
    await document.fonts.load(f, "Aa ب");
});

for (const id of ids) {
  const c = specs[id];
  for (const lang of ["fr", "ar", "en"]) {
    if (!c[lang]) continue;
    const spec = { template: c.template, brand: c.brand, lang, ...c[lang] };
    const pngs = await page.evaluate(async (spec) => {
      const blobs = await Studio.exportCarousel(spec);
      return Promise.all(
        blobs.map(
          (b) =>
            new Promise((r) => {
              const fr = new FileReader();
              fr.onload = () => r(fr.result.split(",")[1]);
              fr.readAsDataURL(b);
            }),
        ),
      );
    }, spec);
    const dir = path.join(out, id, lang);
    await mkdir(dir, { recursive: true });
    for (const [i, b64] of pngs.entries())
      await writeFile(
        path.join(dir, `slide-${i + 1}.png`),
        Buffer.from(b64, "base64"),
      );
    console.log(`${id}/${lang}: ${pngs.length} slides`);
  }
}
await browser.close();
