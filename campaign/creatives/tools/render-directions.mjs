// Render the four test directions (campaign/creatives/directions/engine.html):
// carousels (PNG), two stories (PNG) and a reel (MP4, frame by frame) per
// direction and language.
//   NODE_PATH=<dir with esbuild-free deps: @fontsource/{amiri,fraunces,manrope}>[:<playwright>]
//   node campaign/creatives/tools/render-directions.mjs [d1 d2 ...] [--no-reels]
import { readFile, mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const dir = path.resolve(here, "../directions");
const req = createRequire(
  path.join(process.env.NODE_PATH?.split(path.delimiter)[0] || root, "x"),
);
let chromium;
try {
  ({ chromium } = req("playwright"));
} catch {
  ({ chromium } = createRequire(import.meta.url)("playwright"));
}
const fontFile = (name) => {
  const pkg = name.split("-")[0];
  return path.join(
    path.dirname(req.resolve(`@fontsource/${pkg}/package.json`)),
    "files",
    name,
  );
};

const args = process.argv.slice(2);
const reels = !args.includes("--no-reels");
const content = JSON.parse(
  await readFile(path.join(dir, "content.json"), "utf8"),
);
const ids = args.filter((a) => !a.startsWith("--"));
const dirs = ids.length ? ids : ["d1", "d2", "d3", "d4"];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 2000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://d.local/**", async (route) => {
  const p = new URL(route.request().url()).pathname;
  if (p === "/") return route.fulfill({ path: path.join(dir, "engine.html") });
  if (p === "/content.json")
    return route.fulfill({ path: path.join(dir, "content.json") });
  if (p.startsWith("/fonts/"))
    return route.fulfill({
      body: await readFile(fontFile(path.basename(p))),
      contentType: "font/woff2",
    });
  if (p.startsWith("/brand/"))
    return route.fulfill({ path: path.join(root, "public", p) });
  return route.fulfill({ status: 404 });
});
await page.goto("http://d.local/");
await page.evaluate(async () => {
  await load();
  for (const f of [
    "400 80px F",
    "italic 400 80px F",
    "700 80px F",
    "900 80px F",
    "500 30px M",
    "700 30px M",
    "400 40px A",
    "700 40px A",
  ])
    await document.fonts.load(f, "Aa ب");
});
const stage = page.locator("#stage");

for (const d of dirs) {
  for (const lang of ["fr", "ar", "en"]) {
    const out = path.join(dir, d, lang);
    await mkdir(out, { recursive: true });
    const n = content[d][lang].length;
    for (let i = 0; i < n; i++) {
      await page.evaluate(([d, l, i]) => render(d, l, "c", i), [d, lang, i]);
      await stage.screenshot({ path: path.join(out, `carousel-${i + 1}.png`) });
    }
    for (const [i, name] of [
      [0, "story-hook"],
      [n - 1, "story-cta"],
    ]) {
      await page.evaluate(([d, l, i]) => render(d, l, "s", i), [d, lang, i]);
      await stage.screenshot({ path: path.join(out, `${name}.png`) });
    }
    if (reels) {
      const fps = 24;
      const dur = await page.evaluate(([d, l]) => reel(d, l), [d, lang]);
      const mp4 = path.join(out, `reel.mp4`);
      const ff = spawn("ffmpeg", [
        "-y",
        "-loglevel",
        "error",
        "-f",
        "image2pipe",
        "-framerate",
        String(fps),
        "-i",
        "-",
        "-c:v",
        "libx264",
        "-preset",
        "slow",
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        mp4,
      ]);
      const total = Math.round(dur * fps);
      for (let f = 0; f < total; f++) {
        await page.evaluate((t) => at(t), f / fps);
        const buf = await stage.screenshot({ type: "jpeg", quality: 92 });
        if (!ff.stdin.write(buf))
          await new Promise((r) => ff.stdin.once("drain", r));
      }
      ff.stdin.end();
      await new Promise((r, j) =>
        ff.on("close", (c) => (c ? j(new Error(`ffmpeg ${c}`)) : r())),
      );
    }
    console.log(`${d}/${lang}: ${n} slides, 2 stories${reels ? ", reel" : ""}`);
  }
}
if (errors.length) console.error("page errors:", errors);
await browser.close();
