import { useEffect, useState } from "react";
import { Download, FileDown, Printer, Upload } from "lucide-react";
import SEOHead from "@/components/SEOHead";
import LsspmLogo from "@/components/league/LsspmLogo";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/contexts/LocaleContext";
import { LEAGUE_NAME } from "@/lib/league/membershipCopy";
import { downloadCommitmentPdf } from "@/lib/league/memberDocs";
import { addLocalePrefix } from "@/lib/i18n/utils";
import { legalFormHref } from "@/lib/league/contact";
import type { Commitment, LegalText } from "@/content/lsspm/types";
import { CONFIDENTIALITY, ETHICS, HONOUR } from "@/content/lsspm/commitments";

type Doc = "reglement" | "honour" | "ethics" | "confidentiality";
type Lang = "fr" | "en" | "ar";

const UI = {
  fr: {
    title: "Documents de la Ligue",
    tabs: {
      reglement: "Règlement intérieur",
      honour: "Déclaration sur l'honneur",
      ethics: "Charte éthique",
      confidentiality: "Engagement du bureau",
    } as Record<Doc, string>,
    print: "Imprimer / PDF",
    arabic: "Original arabe (PDF)",
    blankForm: "Formulaire vierge à légaliser (PDF)",
    legalize:
      "À imprimer, signer et faire légaliser (signature légalisée), puis à déposer depuis votre tableau de bord.",
    article: "Article",
    official: "",
    fill: "Remplissez le formulaire : vos informations s'inscrivent dans le document.",
    place: "Fait à (ville)",
    madeAt: (p: string, d: string) => `Fait à ${p || "…………………………"}, le ${d}`,
    download: "Télécharger le PDF prêt à légaliser",
    printFilled: "Imprimer / enregistrer en PDF",
    step2:
      "Une fois la signature légalisée, déposez le scan ou la photo du document depuis votre tableau de bord.",
    upload: "Déposer la copie légalisée",
    bureau: "Une fois signé, remettez l'original au président de la Ligue.",
  },
  en: {
    title: "League documents",
    tabs: {
      reglement: "Internal rules",
      honour: "Sworn declaration",
      ethics: "Ethics charter",
      confidentiality: "Bureau commitment",
    } as Record<Doc, string>,
    print: "Print / PDF",
    arabic: "Arabic original (PDF)",
    blankForm: "Blank form to legalise (PDF, French)",
    legalize:
      "Print, sign and have the signature legalised, then upload it from your dashboard.",
    article: "Article",
    official: "",
    fill: "Fill in the form: your details are written into the document.",
    place: "Done at (city)",
    madeAt: (p: string, d: string) => `Done at ${p || "…………………………"}, on ${d}`,
    download: "Download the PDF ready to legalise",
    printFilled: "Print / save as PDF",
    step2:
      "Once the signature is legalised, upload a scan or photo of the document from your dashboard.",
    upload: "Upload the legalised copy",
    bureau: "Once signed, hand the original to the League's president.",
  },
  ar: {
    title: "وثائق الرابطة",
    tabs: {
      reglement: "النظام الداخلي",
      honour: "التصريح بالشرف",
      ethics: "ميثاق الأخلاقيات",
      confidentiality: "التزام المكتب",
    } as Record<Doc, string>,
    print: "طباعة / PDF",
    arabic: "النص الأصلي بالعربية (PDF)",
    blankForm: "استمارة فارغة للمصادقة (PDF)",
    legalize:
      "يُطبع ويوقَّع ويُصادَق على التوقيع، ثم يُرفع من لوحة التحكم الخاصة بك.",
    article: "المادة",
    official:
      "النص الرسمي لهذه الوثيقة محرَّر بالعربية ومتاح بصيغة PDF أدناه. الترجمتان الفرنسية والإنجليزية متاحتان للاطلاع.",
    fill: "املأ الاستمارة: تُدرَج معلوماتك في الوثيقة.",
    place: "حُرّر بـ (المدينة)",
    madeAt: (p: string, d: string) =>
      `حُرّر بـ ${p || "…………………………"} بتاريخ ${d}`,
    download: "تحميل الوثيقة جاهزة للمصادقة (PDF)",
    printFilled: "طباعة / حفظ بصيغة PDF",
    step2:
      "بعد المصادقة على التوقيع، ارفع نسخة ممسوحة أو صورة للوثيقة من لوحة التحكم الخاصة بك.",
    upload: "رفع النسخة المصادق عليها",
    bureau: "بعد التوقيع، تُسلَّم النسخة الأصلية إلى رئيس الرابطة.",
  },
};

const ARABIC: Partial<Record<Doc, string>> = {
  reglement: "/docs/lsspm-reglement-interieur-ar.pdf",
  confidentiality: "/docs/lsspm-engagement-confidentialite-ar.pdf",
};

/** Public page: the League's rules, declarations and charter, FR / EN. */
export default function LsspmDocuments() {
  const { locale } = useLocale();
  const [lang, setLang] = useState<Lang>(
    locale === "en" ? "en" : locale === "ar" ? "ar" : "fr",
  );
  const [doc, setDoc] = useState<Doc>("reglement");
  const [reglement, setReglement] = useState<LegalText | null>(null);
  const u = UI[lang];

  useEffect(() => {
    const d = new URLSearchParams(window.location.search).get("doc");
    if (d && d in UI.fr.tabs) setDoc(d as Doc);
  }, []);
  useEffect(() => {
    if (lang === "ar") return; // the official Arabic text is the PDF
    (lang === "en"
      ? import("@/content/lsspm/reglement.en")
      : import("@/content/lsspm/reglement.fr")
    ).then((m) => setReglement(m.default));
  }, [lang]);

  const commitment: Commitment | null =
    doc === "honour"
      ? HONOUR[lang]
      : doc === "ethics"
        ? ETHICS[lang]
        : doc === "confidentiality" && lang !== "ar"
          ? CONFIDENTIALITY[lang]
          : null;
  // Arabic originals exist for these: show them rather than a re-translation.
  const officialPdf = lang === "ar" ? ARABIC[doc] : undefined;
  const blankForm = legalFormHref(doc, lang);

  return (
    <>
      <SEOHead
        path="/lsspm"
        title={`${u.title} | LSSPM`}
        description={LEAGUE_NAME}
      />
      <div
        className="container-custom py-8 md:py-12 max-w-3xl space-y-6"
        dir={lang === "ar" ? "rtl" : "ltr"}
        lang={lang}
      >
        <header className="flex items-center gap-4 print:mb-6">
          <LsspmLogo className="h-16 w-16 shrink-0" />
          <div>
            <h1 className="text-2xl font-display">{u.title}</h1>
            <p className="text-sm text-muted-foreground">{LEAGUE_NAME}</p>
          </div>
        </header>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {(Object.keys(u.tabs) as Doc[]).map((k) => (
            <Button
              key={k}
              size="sm"
              variant={doc === k ? "default" : "outline"}
              onClick={() => setDoc(k)}
            >
              {u.tabs[k]}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {(["fr", "en", "ar"] as const).map((l) => (
            <Button
              key={l}
              size="sm"
              variant={lang === l ? "secondary" : "ghost"}
              onClick={() => setLang(l)}
            >
              {l.toUpperCase()}
            </Button>
          ))}
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4 me-1" /> {u.print}
          </Button>
          {blankForm && (
            <Button size="sm" variant="outline" asChild>
              <a href={blankForm} download>
                <FileDown className="h-4 w-4 me-1" /> {u.blankForm}
              </a>
            </Button>
          )}
          {ARABIC[doc] && (
            <Button size="sm" variant="outline" asChild>
              <a href={ARABIC[doc]} download>
                <Download className="h-4 w-4 me-1" /> {u.arabic}
              </a>
            </Button>
          )}
        </div>

        {officialPdf && (
          <div className="rounded-u-md border border-border/60 bg-card p-5 space-y-3">
            <p className="text-sm">{u.official}</p>
            <Button asChild>
              <a href={officialPdf} download>
                <Download className="h-4 w-4 me-1" /> {u.arabic}
              </a>
            </Button>
          </div>
        )}
        {doc === "reglement" && !officialPdf && reglement && (
          <Legal t={reglement} u={u} />
        )}
        {commitment && (
          <CommitmentView
            key={`${doc}-${lang}`}
            c={commitment}
            lang={lang}
            u={u}
            legalize={doc === "honour" ? u.legalize : null}
            fillable={doc === "honour" || doc === "confidentiality"}
            uploadHref={
              doc === "honour"
                ? addLocalePrefix("/dashboard/specialist", locale)
                : null
            }
            file={`lsspm-${doc}-${lang}.pdf`}
          />
        )}
      </div>
    </>
  );
}

function Legal({ t, u }: { t: LegalText; u: (typeof UI)["fr"] }) {
  return (
    <article className="space-y-6 text-sm leading-relaxed">
      <div className="text-center space-y-1">
        <h2 className="text-xl font-semibold">{t.title}</h2>
        <p className="text-muted-foreground">{t.subtitle}</p>
      </div>
      <p className="rounded-lg border border-amber-500/40 bg-amber-50 p-3 text-xs dark:bg-amber-950/30">
        {t.notice}
      </p>
      <ul className="list-disc ps-5 text-xs text-muted-foreground space-y-1">
        {t.meta.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      <section className="space-y-2">
        {t.preamble.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </section>
      {t.parts.map((part) => (
        <section key={part.title} className="space-y-4">
          <h3 className="text-lg font-semibold border-b pb-1">{part.title}</h3>
          {part.chapters.map((ch) => (
            <div key={ch.title} className="space-y-3">
              <h4 className="font-semibold">{ch.title}</h4>
              {ch.articles.map((a) => (
                <div key={a.n} className="space-y-1 break-inside-avoid">
                  <p className="font-medium">
                    {u.article} {a.n} — {a.title}
                  </p>
                  {a.body.map((b) => (
                    <p key={b} className={/^\d+\./.test(b) ? "ps-4" : ""}>
                      {b}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </section>
      ))}
      <section className="space-y-1 text-xs text-muted-foreground">
        {t.closing.map((c) => (
          <p key={c}>{c}</p>
        ))}
      </section>
    </article>
  );
}

function CommitmentView({
  c,
  lang,
  u,
  legalize,
  fillable,
  uploadHref,
  file,
}: {
  c: Commitment;
  lang: Lang;
  u: (typeof UI)["fr"];
  legalize: string | null;
  fillable: boolean;
  uploadHref: string | null;
  file: string;
}) {
  const [values, setValues] = useState<string[]>(() =>
    (c.fields ?? []).map(() => ""),
  );
  const [place, setPlace] = useState("");
  const today = new Date().toLocaleDateString(
    lang === "en" ? "en-GB" : lang === "ar" ? "ar-MA" : "fr-FR",
  );
  const [madeAt, ...signatures] = c.closing;
  const download = () =>
    // jsPDF prints Latin only: the Arabic version goes through the browser's
    // own "save as PDF", which shapes Arabic correctly.
    lang === "ar"
      ? window.print()
      : downloadCommitmentPdf(
          {
            title: c.title,
            intro: c.intro,
            fields: (c.fields ?? []).map((label, i) => ({
              label,
              value: values[i].trim(),
            })),
            items: c.items,
            madeAt: u.madeAt(place.trim(), today),
            signatures,
          },
          file,
        );
  return (
    <article className="space-y-4 text-sm leading-relaxed">
      <h2 className="text-xl font-semibold text-center">{c.title}</h2>
      {c.notice && (
        <p className="rounded-lg border border-amber-500/40 bg-amber-50 p-3 text-xs dark:bg-amber-950/30 print:hidden">
          {c.notice}
        </p>
      )}
      {legalize && (
        <p className="text-xs text-muted-foreground print:hidden">{legalize}</p>
      )}
      {fillable && <p className="text-xs font-medium print:hidden">{u.fill}</p>}
      {c.fields && (
        <dl className="space-y-2">
          {c.fields.map((f, i) => (
            <div key={f} className="flex flex-wrap items-end gap-2">
              <dt className="whitespace-nowrap">{f} :</dt>
              <dd className="flex-1 min-w-[160px] border-b border-dotted">
                {fillable ? (
                  <input
                    aria-label={f}
                    value={values[i]}
                    onChange={(e) =>
                      setValues((v) =>
                        v.map((x, j) => (j === i ? e.target.value : x)),
                      )
                    }
                    className="w-full bg-transparent px-1 py-0.5 outline-none focus:bg-primary/5"
                  />
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p>{c.intro}</p>
      <ol className="list-decimal ps-5 space-y-2">
        {c.items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ol>
      <div className="space-y-6 pt-4">
        {fillable ? (
          <div className="space-y-2">
            <label className="flex flex-wrap items-end gap-2 print:hidden">
              <span className="whitespace-nowrap">{u.place} :</span>
              <input
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                className="flex-1 min-w-[160px] border-b border-dotted bg-transparent px-1 py-0.5 outline-none focus:bg-primary/5"
              />
            </label>
            <p>{u.madeAt(place.trim(), today)}</p>
          </div>
        ) : (
          <p>{madeAt}</p>
        )}
        {signatures.map((l) => (
          <p key={l}>{l}</p>
        ))}
      </div>
      {fillable && (
        <div className="rounded-u-md border border-border/60 bg-card p-4 space-y-3 print:hidden">
          <Button onClick={download}>
            <FileDown className="h-4 w-4 me-1" />
            {lang === "ar" ? u.printFilled : u.download}
          </Button>
          {uploadHref ? (
            <div className="space-y-2 border-t pt-3">
              <p className="text-xs text-muted-foreground">{u.step2}</p>
              <Button size="sm" variant="outline" asChild>
                <a href={uploadHref}>
                  <Upload className="h-4 w-4 me-1" /> {u.upload}
                </a>
              </Button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground border-t pt-3">
              {u.bureau}
            </p>
          )}
        </div>
      )}
    </article>
  );
}
