// Campaign studio: carousel slides (1080x1350, Instagram portrait) and reels
// (1080x1920) drawn on a canvas in the U.Psy / LSSPM colours, in French,
// Arabic (right to left) or English.

export type Lang = "fr" | "ar" | "en";
export type Template = "maroon" | "ivory" | "gold";
export type Brand = "upsy" | "lsspm" | "both";

export type Slide = { kicker: string; title: string; body: string };

export type StudioSpec = {
  template: Template;
  brand: Brand;
  lang: Lang;
  slides: Slide[];
  /** Shown on the last slide or scene, e.g. "upsy.ma/apply". */
  cta: string;
};

export const CAROUSEL = { w: 1080, h: 1350 };
export const REEL = { w: 1080, h: 1920 };
const SCENE_MS = 3200;
const FADE_MS = 450;

const PALETTES: Record<
  Template,
  { bg: string; ink: string; accent: string; soft: string }
> = {
  maroon: {
    bg: "#6D0F22",
    ink: "#F6F1E9",
    accent: "#F2B705",
    soft: "rgba(246,241,233,0.72)",
  },
  ivory: { bg: "#F6F1E9", ink: "#4E0A18", accent: "#6D0F22", soft: "#3B3631" },
  gold: { bg: "#F2B705", ink: "#1A1A1A", accent: "#6D0F22", soft: "#3B3631" },
};

const fonts = (lang: Lang) =>
  lang === "ar"
    ? { display: "'Amiri', serif", body: "'Amiri', serif" }
    : {
        display: "'Fraunces', Georgia, serif",
        body: "'Manrope', system-ui, sans-serif",
      };

/** Break text into lines no wider than `max`, keeping explicit line breaks. */
export function wrapLines(
  text: string,
  max: number,
  measure: (s: string) => number,
): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    const words = para.split(/\s+/).filter(Boolean);
    let line = "";
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (line && measure(next) > max) {
        out.push(line);
        line = w;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}

const images = new Map<string, Promise<HTMLImageElement | null>>();
function loadImage(src: string) {
  if (!images.has(src))
    images.set(
      src,
      new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      }),
    );
  return images.get(src)!;
}

/** Fonts and logos must be loaded before drawing, or the canvas falls back. */
export async function prepare(lang: Lang) {
  const f = fonts(lang);
  await Promise.all([
    document.fonts?.load(`700 80px ${f.display}`).catch(() => null),
    document.fonts?.load(`500 40px ${f.body}`).catch(() => null),
  ]);
  const [upsy, lsspm] = await Promise.all([
    loadImage("/brand/upsy-wordmark.png"),
    loadImage("/brand/lsspm-logo.png"),
  ]);
  return { upsy, lsspm };
}
type Logos = Awaited<ReturnType<typeof prepare>>;

type Frame = {
  w: number;
  h: number;
  index: number;
  total: number;
  /** 0..1 for each block, to animate reels; 1 for still slides. */
  reveal: [number, number, number];
};

function drawSlide(
  ctx: CanvasRenderingContext2D,
  spec: StudioSpec,
  slide: Slide,
  logos: Logos,
  fr: Frame,
) {
  const p = PALETTES[spec.template];
  const f = fonts(spec.lang);
  const rtl = spec.lang === "ar";
  const { w, h } = fr;
  const pad = 96;
  const x = rtl ? w - pad : pad;
  const maxW = w - pad * 2;
  const last = fr.index === fr.total - 1;
  // Stories and reels: keep clear of Instagram's top bar and bottom reply bar.
  const tall = h > w * 1.5;
  const top = pad + (tall ? 200 : 0);
  const bottom = pad + (tall ? 260 : 0);

  ctx.save();
  ctx.direction = rtl ? "rtl" : "ltr";
  ctx.textAlign = rtl ? "right" : "left";
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, w, h);
  // Motif: a large ring in a corner, opposite the reading start.
  ctx.strokeStyle = p.accent;
  ctx.globalAlpha = 0.18;
  ctx.lineWidth = 48;
  ctx.beginPath();
  ctx.arc(rtl ? 120 : w - 120, h - 160, 300, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Logos on a light chip so they read on every background.
  const chipH = 120;
  ctx.fillStyle = "#FFFFFF";
  const showUpsy = spec.brand !== "lsspm";
  const showLeague = spec.brand !== "upsy";
  const chipW =
    (showUpsy ? 220 : 0) +
    (showLeague ? 110 : 0) +
    (showUpsy && showLeague ? 24 : 0) +
    48;
  const chipX = rtl ? w - pad - chipW : pad;
  roundRect(ctx, chipX, top - 24, chipW, chipH, 28);
  ctx.fill();
  let lx = chipX + 24;
  if (showUpsy && logos.upsy) {
    ctx.drawImage(logos.upsy, lx, top - 24 + 10, 204, 100);
    lx += 220 + 24;
  }
  if (showLeague && logos.lsspm)
    ctx.drawImage(logos.lsspm, lx, top - 24 + 10, 100, 100);

  // Page counter (not on a single still, such as a story).
  if (fr.total > 1) {
    ctx.fillStyle = p.soft;
    ctx.font = `600 32px ${f.body}`;
    ctx.textAlign = rtl ? "left" : "right";
    ctx.fillText(`${fr.index + 1}/${fr.total}`, rtl ? pad : w - pad, top + 50);
    ctx.textAlign = rtl ? "right" : "left";
  }

  const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  let y = h * 0.34;
  const block = (k: 0 | 1 | 2, draw: () => void) => {
    const t = ease(fr.reveal[k]);
    if (t <= 0) return;
    ctx.save();
    ctx.globalAlpha = t;
    ctx.translate(0, (1 - t) * 40);
    draw();
    ctx.restore();
  };

  if (slide.kicker.trim()) {
    ctx.font = `700 36px ${f.body}`;
    const k = rtl ? slide.kicker : slide.kicker.toUpperCase();
    block(0, () => {
      ctx.fillStyle = p.accent;
      ctx.fillRect(rtl ? x - 72 : x, y - 52, 72, 8);
      ctx.fillText(k, x, y);
    });
    y += 90;
  }

  let size = 92;
  let titleLines: string[] = [];
  for (; size >= 56; size -= 6) {
    ctx.font = `700 ${size}px ${f.display}`;
    titleLines = wrapLines(slide.title, maxW, (s) => ctx.measureText(s).width);
    if (titleLines.length <= 5) break;
  }
  const lh = Math.round(size * (rtl ? 1.45 : 1.12));
  block(1, () => {
    ctx.fillStyle = p.ink;
    ctx.font = `700 ${size}px ${f.display}`;
    titleLines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  });
  y += titleLines.length * lh + 40;

  if (slide.body.trim()) {
    ctx.font = `500 ${rtl ? 44 : 40}px ${f.body}`;
    const lines = wrapLines(
      slide.body,
      maxW,
      (s) => ctx.measureText(s).width,
    ).slice(0, 9);
    const blh = rtl ? 70 : 58;
    block(2, () => {
      ctx.fillStyle = p.soft;
      lines.forEach((l, i) => ctx.fillText(l, x, y + i * blh));
    });
    y += lines.length * blh;
  }

  if (last && spec.cta.trim()) {
    block(2, () => {
      ctx.font = `700 44px ${f.body}`;
      const tw = ctx.measureText(spec.cta).width + 96;
      const by = h - bottom - 110;
      const bx = rtl ? w - pad - tw : pad;
      ctx.fillStyle = p.accent;
      roundRect(ctx, bx, by, tw, 110, 55);
      ctx.fill();
      ctx.fillStyle = spec.template === "maroon" ? "#1A1A1A" : "#FFFFFF";
      ctx.textAlign = "center";
      ctx.fillText(spec.cta, bx + tw / 2, by + 70);
    });
  } else if (!last) {
    ctx.fillStyle = p.accent;
    ctx.font = `700 64px ${f.body}`;
    ctx.textAlign = rtl ? "left" : "right";
    ctx.fillText(rtl ? "←" : "→", rtl ? pad : w - pad, h - bottom);
  }
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Draw one slide on `canvas` (sized for you): a carousel slide by default,
 * or a still story with `size` set to REEL.
 */
export async function renderSlide(
  canvas: HTMLCanvasElement,
  spec: StudioSpec,
  index: number,
  size: { w: number; h: number } = CAROUSEL,
) {
  const logos = await prepare(spec.lang);
  canvas.width = size.w;
  canvas.height = size.h;
  const ctx = canvas.getContext("2d")!;
  drawSlide(ctx, spec, spec.slides[index], logos, {
    w: size.w,
    h: size.h,
    index,
    total: spec.slides.length,
    reveal: [1, 1, 1],
  });
}

/** Every slide as a PNG blob, in order (story size with `size` = REEL). */
export async function exportCarousel(
  spec: StudioSpec,
  size: { w: number; h: number } = CAROUSEL,
): Promise<Blob[]> {
  const canvas = document.createElement("canvas");
  const out: Blob[] = [];
  for (let i = 0; i < spec.slides.length; i++) {
    await renderSlide(canvas, spec, i, size);
    out.push(
      await new Promise<Blob>((r, j) =>
        canvas.toBlob((b) => (b ? r(b) : j(new Error("png"))), "image/png"),
      ),
    );
  }
  return out;
}

export function reelFormat(): { mime: string; ext: "mp4" | "webm" } | null {
  if (typeof MediaRecorder === "undefined") return null;
  for (const mime of ["video/mp4;codecs=avc1", "video/mp4"])
    if (MediaRecorder.isTypeSupported(mime)) return { mime, ext: "mp4" };
  for (const mime of ["video/webm;codecs=vp9", "video/webm"])
    if (MediaRecorder.isTypeSupported(mime)) return { mime, ext: "webm" };
  return null;
}

export const reelDuration = (spec: StudioSpec) => spec.slides.length * SCENE_MS;

/**
 * Record the slides as a vertical video: each scene reveals its blocks one
 * after the other, holds, then fades out. Real time, so it takes as long as
 * the reel. `preview` shows the frames as they are drawn.
 */
export async function recordReel(
  spec: StudioSpec,
  preview?: HTMLCanvasElement,
  onProgress?: (p: number) => void,
): Promise<{ blob: Blob; ext: "mp4" | "webm" }> {
  const format = reelFormat();
  if (!format) throw new Error("This browser cannot record video");
  const logos = await prepare(spec.lang);
  const canvas = preview ?? document.createElement("canvas");
  canvas.width = REEL.w;
  canvas.height = REEL.h;
  const ctx = canvas.getContext("2d")!;
  const stream = canvas.captureStream(30);
  const rec = new MediaRecorder(stream, {
    mimeType: format.mime,
    videoBitsPerSecond: 6_000_000,
  });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<void>((r) => (rec.onstop = () => r()));
  const total = reelDuration(spec);

  const frame = (t: number) => {
    const index = Math.min(spec.slides.length - 1, Math.floor(t / SCENE_MS));
    const local = t - index * SCENE_MS;
    const r = (start: number) => (local - start) / 600;
    drawSlide(ctx, spec, spec.slides[index], logos, {
      w: REEL.w,
      h: REEL.h,
      index,
      total: spec.slides.length,
      reveal: [r(0), r(250), r(550)],
    });
    const out = SCENE_MS - local;
    if (out < FADE_MS && index < spec.slides.length - 1) {
      ctx.fillStyle = PALETTES[spec.template].bg;
      ctx.globalAlpha = 1 - out / FADE_MS;
      ctx.fillRect(0, 0, REEL.w, REEL.h);
      ctx.globalAlpha = 1;
    }
  };

  frame(0);
  rec.start(500);
  const start = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const t = performance.now() - start;
      frame(Math.min(t, total - 1));
      onProgress?.(Math.min(1, t / total));
      if (t >= total) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  rec.stop();
  stream.getTracks().forEach((tr) => tr.stop());
  await done;
  return {
    blob: new Blob(chunks, { type: format.mime.split(";")[0] }),
    ext: format.ext,
  };
}
