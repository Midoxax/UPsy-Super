// Builds the blank forms members print, sign, have legalised at the commune
// and upload on U.Psy (Ma participation à la Ligue): the déclaration sur
// l'honneur and the attestation on the règlement intérieur, in French and
// Arabic, one A4 page each, into public/docs/. Re-run after changing a text
// (HONOUR in src/content/lsspm/commitments.ts, texts.json here) or the
// League's contact details (src/lib/league/contact.ts):
//   npx tsx scripts/league-forms/generate.mts
// Needs playwright (Chromium) resolvable from NODE_PATH or node_modules, and
// @fontsource/{amiri,cormorant-garamond,ibm-plex-sans}.
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  HONOUR,
  COMMITMENT_VERSION,
} from "../../src/content/lsspm/commitments.ts";
import {
  LEAGUE_ADDRESS,
  LEAGUE_BLUE,
  LEAGUE_CONTACT,
  LEGAL_FORMS,
} from "../../src/lib/league/contact.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const require = createRequire(
  path.join(process.env.NODE_PATH?.split(path.delimiter)[0] || root, "x"),
);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  ({ chromium } = createRequire(import.meta.url)("playwright"));
}
const F = path.join(root, "node_modules/@fontsource");
const texts = JSON.parse(readFileSync(path.join(here, "texts.json"), "utf8"));
const logo =
  "data:image/png;base64," +
  readFileSync(path.join(root, "public/brand/lsspm-logo.png")).toString(
    "base64",
  );
const font = (fam: string, file: string, w: number) =>
  `@font-face{font-family:'${fam}';font-weight:${w};src:url('data:font/woff2;base64,${readFileSync(`${F}/${file}`).toString("base64")}') format('woff2');}`;
const fonts = [
  font("Plex", "ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2", 400),
  font("Plex", "ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2", 600),
  font(
    "Plex",
    "ibm-plex-sans/files/ibm-plex-sans-latin-ext-400-normal.woff2",
    400,
  ),
  font(
    "Cormorant",
    "cormorant-garamond/files/cormorant-garamond-latin-700-normal.woff2",
    700,
  ),
  font(
    "Cormorant",
    "cormorant-garamond/files/cormorant-garamond-latin-ext-700-normal.woff2",
    700,
  ),
  font("Amiri", "amiri/files/amiri-arabic-400-normal.woff2", 400),
  font("Amiri", "amiri/files/amiri-arabic-700-normal.woff2", 700),
  font("Amiri", "amiri/files/amiri-latin-400-normal.woff2", 400),
  font("Amiri", "amiri/files/amiri-latin-700-normal.woff2", 700),
].join("");

const FIELDS = {
  fr: [
    "Nom et prénom",
    "N° de carte nationale d'identité",
    "Adresse",
    "Téléphone et e-mail",
    "Catégorie d'adhésion",
  ],
  ar: [
    "الاسم الكامل",
    "رقم البطاقة الوطنية للتعريف",
    "العنوان",
    "الهاتف والبريد الإلكتروني",
    "فئة الانخراط",
  ],
};
const UI = {
  fr: {
    league: ["LIGUE DES SPÉCIALISTES DE LA SANTÉ", "PSYCHIQUE ET MENTALE"],
    leagueOther: "رابطة أخصائيي الصحة النفسية والعقلية",
    memberNo: "N° d'adhérent (si attribué)",
    madeAt: "Fait à ………………………………………… le ……………………………",
    sign: "Signature de l'adhérent(e)",
    signHint: "précédée de la mention manuscrite « Lu et approuvé »",
    stamp: "Cadre réservé à la légalisation de la signature",
    stampHint: "cachet et signature de l'autorité compétente",
    steps:
      "Après légalisation : scannez ou photographiez ce document en entier et déposez-le sur votre espace U.Psy (upsy.ma › Ma participation à la Ligue › Déposer la copie légalisée). Conservez l'original.",
    version: "Version",
  },
  ar: {
    league: ["رابطة أخصائيي الصحة النفسية والعقلية"],
    leagueOther: "LIGUE DES SPÉCIALISTES DE LA SANTÉ PSYCHIQUE ET MENTALE",
    memberNo: "رقم العضوية (إن وُجد)",
    madeAt: "حُرّر بـ ………………………………………… بتاريخ ……………………………",
    sign: "توقيع العضو(ة)",
    signHint: "مسبوقاً بعبارة «قرأت ووافقت» بخط اليد",
    stamp: "إطار مخصّص لتصحيح الإمضاء",
    stampHint: "ختم وتوقيع السلطة المختصة",
    steps:
      "بعد تصحيح الإمضاء: امسح هذه الوثيقة ضوئياً أو صوّرها كاملة، ثم أودعها في فضائك على U.Psy (upsy.ma › مشاركتي في الرابطة › إيداع النسخة المصادق عليها). احتفظ بالأصل.",
    version: "الإصدار",
  },
} as const;

type Lang = "fr" | "ar";
function html(
  lang: Lang,
  d: { title: string; intro: string; items: string[]; notice?: string },
  version: string,
) {
  const u = UI[lang];
  const rtl = lang === "ar";
  return `<!doctype html><html lang="${lang}" dir="${rtl ? "rtl" : "ltr"}"><head><meta charset="utf-8"><style>
${fonts}
@page{size:A4;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
body{width:210mm;height:297mm;padding:13mm 16mm 11mm;font-family:${rtl ? "'Amiri'" : "'Plex'"},serif;color:#1c1c1c;font-size:${rtl ? "11.4pt" : "9.2pt"};line-height:${rtl ? 1.55 : 1.42};display:flex;flex-direction:column}
.head{display:flex;align-items:center;gap:4mm;border-bottom:0.6mm solid ${LEAGUE_BLUE};padding-bottom:3mm}
.head img{width:19mm;height:19mm;object-fit:contain}
.head .name{color:${LEAGUE_BLUE};font-weight:700;font-size:${rtl ? "14pt" : "10.5pt"};line-height:1.25;font-family:${rtl ? "'Amiri'" : "'Plex'"};${rtl ? "" : "letter-spacing:.02em"}}
.head .other{font-family:${rtl ? "'Plex'" : "'Amiri'"};font-size:${rtl ? "7.5pt" : "11pt"};color:#555;margin-top:.5mm}
.head .addr{font-family:'Plex';font-size:7pt;color:#666;margin-top:1mm;direction:ltr;text-align:${rtl ? "right" : "left"}}
.no{margin-${rtl ? "right" : "left"}:auto;border:0.3mm solid #999;border-radius:1.5mm;padding:1.5mm 2.5mm;font-size:${rtl ? "9pt" : "7.2pt"};color:#555;min-width:42mm}
.no b{display:block;height:5mm}
h1{font-family:${rtl ? "'Amiri'" : "'Cormorant'"};font-weight:700;font-size:${rtl ? "17pt" : "17pt"};text-align:center;color:${LEAGUE_BLUE};margin:5mm 0 3.5mm;line-height:1.2}
.intro{margin-bottom:2.5mm}
.fields{display:grid;grid-template-columns:auto 1fr;column-gap:3mm;row-gap:2.4mm;margin:0 0 3.5mm}
.fields span{white-space:nowrap;font-weight:600;color:#333}
.fields i{border-bottom:0.25mm dotted #777;height:4.6mm}
ol{padding-${rtl ? "right" : "left"}:5.5mm;margin-bottom:3mm}
li{margin-bottom:1.3mm;padding-${rtl ? "right" : "left"}:1mm}
.made{margin:3mm 0 3mm}
.boxes{display:grid;grid-template-columns:1fr 1.15fr;gap:5mm;flex:1;min-height:46mm;max-height:58mm}
.box{border:0.35mm solid #444;border-radius:2mm;padding:2mm 3mm;display:flex;flex-direction:column}
.box.stamp{border-style:dashed;border-color:${LEAGUE_BLUE}}
.box strong{font-weight:700;font-size:${rtl ? "10.5pt" : "8.6pt"}}
.box small{color:#666;font-size:${rtl ? "9pt" : "7.4pt"}}
.foot{margin-top:4mm;border-top:0.3mm solid #ccc;padding-top:2mm;font-size:${rtl ? "8.6pt" : "7.1pt"};color:#555;line-height:1.4}
.foot .meta{display:flex;justify-content:space-between;margin-top:1mm;color:#888}
</style></head><body>
<div class="head"><img src="${logo}" alt="">
<div><div class="name">${u.league.join("<br>")}</div><div class="other">${u.leagueOther}</div>
<div class="addr">${LEAGUE_ADDRESS}<br>${LEAGUE_CONTACT}</div></div>
<div class="no">${u.memberNo}<b></b></div></div>
<h1>${d.title}</h1>
<p class="intro">${d.intro}</p>
<div class="fields">${FIELDS[lang].map((f) => `<span>${f}</span><i></i>`).join("")}</div>
<ol>${d.items.map((i) => `<li>${i}</li>`).join("")}</ol>
<p class="made">${u.madeAt}</p>
<div class="boxes"><div class="box"><strong>${u.sign}</strong><small>${u.signHint}</small></div>
<div class="box stamp"><strong>${u.stamp}</strong><small>${u.stampHint}</small></div></div>
<div class="foot">${u.steps}<div class="meta"><span>${d.notice ?? ""}</span><span>${u.version} ${version}</span></div></div>
</body></html>`;
}

const docs = [
  {
    href: LEGAL_FORMS.honour.fr,
    lang: "fr",
    data: HONOUR.fr,
    version: COMMITMENT_VERSION.honour,
  },
  {
    href: LEGAL_FORMS.honour.ar,
    lang: "ar",
    data: HONOUR.ar,
    version: COMMITMENT_VERSION.honour,
  },
  {
    href: LEGAL_FORMS.reglement.fr,
    lang: "fr",
    data: texts.reglement.fr,
    version: COMMITMENT_VERSION.reglement,
  },
  {
    href: LEGAL_FORMS.reglement.ar,
    lang: "ar",
    data: texts.reglement.ar,
    version: COMMITMENT_VERSION.reglement,
  },
] as const;
const browser = await chromium.launch();
const page = await browser.newPage();
mkdirSync(path.join(root, "public/docs"), { recursive: true });
for (const d of docs) {
  await page.setContent(html(d.lang, d.data, d.version), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const file = path.join(root, "public", d.href);
  await page.pdf({
    path: file,
    width: "210mm",
    height: "297mm",
    printBackground: true,
  });
  console.log("wrote", path.relative(root, file));
}
await browser.close();
