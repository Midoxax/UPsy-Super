import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Download,
  Film,
  Images,
  Loader2,
  Plus,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  exportCarousel,
  recordReel,
  reelDuration,
  reelFormat,
  renderSlide,
  type Brand,
  type Lang,
  type Slide,
  type StudioSpec,
  type Template,
} from "@/lib/campaign/studio";

const BUCKET = "campaign-assets";
const MAX_SLIDES = 10;
const BOTH_BRANDS = "U.Psy + LSSPM";

type UiLang = "fr" | "en" | "ar";
const T = {
  fr: {
    design: "Création",
    template: "Modèle",
    brand: "Marques",
    lang: "Langue",
    slides: "Diapositives",
    kicker: "Surtitre",
    title: "Titre",
    body: "Texte",
    cta: "Bouton (dernière diapositive)",
    add: "Ajouter",
    name: "Nom de la création",
    pngs: "Télécharger les PNG",
    saveCarousel: "Enregistrer le carrousel",
    record: "Enregistrer le reel",
    recording: "Enregistrement…",
    saveReel: "Enregistrer le reel",
    download: "Télécharger",
    stay: "Restez sur cet onglet pendant l'enregistrement.",
    noVideo: "Ce navigateur ne peut pas enregistrer de vidéo. Utilisez Chrome.",
    webm: "Format WebM : Instagram exige un MP4. Enregistrez depuis Chrome récent.",
    library: "Bibliothèque",
    empty: "Aucune création enregistrée.",
    propose: "Proposer une publication",
    saved: "Création enregistrée.",
    failed: "Échec de l'enregistrement.",
    asked: "Demande envoyée à l'assistant, voir le chat.",
    delete: "Supprimer",
  },
  en: {
    design: "Design",
    template: "Template",
    brand: "Brands",
    lang: "Language",
    slides: "Slides",
    kicker: "Kicker",
    title: "Title",
    body: "Text",
    cta: "Button (last slide)",
    add: "Add",
    name: "Name",
    pngs: "Download PNGs",
    saveCarousel: "Save carousel",
    record: "Record reel",
    recording: "Recording…",
    saveReel: "Save reel",
    download: "Download",
    stay: "Stay on this tab while recording.",
    noVideo: "This browser cannot record video. Use Chrome.",
    webm: "WebM format: Instagram needs MP4. Record from a recent Chrome.",
    library: "Library",
    empty: "Nothing saved yet.",
    propose: "Propose a post",
    saved: "Saved.",
    failed: "Saving failed.",
    asked: "Sent to the assistant, see the chat.",
    delete: "Delete",
  },
  ar: {
    design: "التصميم",
    template: "القالب",
    brand: "العلامات",
    lang: "اللغة",
    slides: "الشرائح",
    kicker: "عنوان فرعي",
    title: "العنوان",
    body: "النص",
    cta: "الزر (الشريحة الأخيرة)",
    add: "إضافة",
    name: "اسم التصميم",
    pngs: "تنزيل الصور",
    saveCarousel: "حفظ الكاروسيل",
    record: "تسجيل الريل",
    recording: "جارٍ التسجيل…",
    saveReel: "حفظ الريل",
    download: "تنزيل",
    stay: "ابقَ في هذه الصفحة أثناء التسجيل.",
    noVideo: "هذا المتصفح لا يسجل الفيديو. استخدم كروم.",
    webm: "صيغة WebM: إنستغرام يتطلب MP4. سجّل من كروم حديث.",
    library: "المكتبة",
    empty: "لا توجد تصاميم محفوظة.",
    propose: "اقتراح منشور",
    saved: "تم الحفظ.",
    failed: "فشل الحفظ.",
    asked: "أُرسل الطلب إلى المساعد، راجع المحادثة.",
    delete: "حذف",
  },
} as const;

const STARTERS: Record<Lang, StudioSpec> = {
  fr: {
    template: "maroon",
    brand: "both",
    lang: "fr",
    cta: "upsy.ma/apply",
    slides: [
      {
        kicker: "Psychologues",
        title: "Votre cabinet, aussi en ligne",
        body: "Rejoignez U.Psy : profil vérifié, agenda, téléconsultation et paiements au même endroit.",
      },
      {
        kicker: "La Ligue",
        title: "Adhérer à la LSSPM, un choix libre",
        body: "Badge sur votre profil, publications, webinaires et examens à tarif membre.",
      },
      {
        kicker: "Comment",
        title: "Trois étapes",
        body: "1. Candidature et accréditation\n2. Profil et tarifs\n3. Publication sur U.Psy",
      },
    ],
  },
  ar: {
    template: "maroon",
    brand: "both",
    lang: "ar",
    cta: "upsy.ma/apply",
    slides: [
      {
        kicker: "الأخصائيون النفسيون",
        title: "عيادتك متاحة أيضًا عبر الإنترنت",
        body: "انضم إلى U.Psy: ملف موثّق، مواعيد، استشارات عن بُعد ومدفوعات في مكان واحد.",
      },
      {
        kicker: "الرابطة",
        title: "الانخراط في الرابطة اختيار حر",
        body: "شارة على ملفك، منشورات، ندوات وامتحانات بسعر الأعضاء.",
      },
      {
        kicker: "كيف",
        title: "ثلاث خطوات",
        body: "1. الترشح والاعتماد\n2. الملف والأسعار\n3. النشر على U.Psy",
      },
    ],
  },
  en: {
    template: "maroon",
    brand: "both",
    lang: "en",
    cta: "upsy.ma/apply",
    slides: [
      {
        kicker: "Psychologists",
        title: "Your practice, online too",
        body: "Join U.Psy: verified profile, calendar, video sessions and payments in one place.",
      },
      {
        kicker: "The League",
        title: "Joining the LSSPM is your choice",
        body: "Badge on your profile, publications, webinars and exams at member rates.",
      },
      {
        kicker: "How",
        title: "Three steps",
        body: "1. Apply and get accredited\n2. Profile and rates\n3. Go live on U.Psy",
      },
    ],
  },
};

type Asset = {
  id: string;
  kind: string;
  title: string;
  lang: string;
  files: string[];
  created_at: string;
};

const publicUrl = (path: string) =>
  supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

function save(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function Studio({
  ui,
  onAskAssistant,
}: {
  ui: UiLang;
  onAskAssistant: (text: string) => Promise<void>;
}) {
  const t = T[ui];
  const { user } = useAuth();
  const qc = useQueryClient();
  const [spec, setSpec] = useState<StudioSpec>(STARTERS[ui]);
  const [title, setTitle] = useState("Campagne adhésion");
  const [current, setCurrent] = useState(0);
  const [busy, setBusy] = useState<null | "carousel" | "reel" | "upload">(null);
  const [progress, setProgress] = useState(0);
  const [reel, setReel] = useState<{
    blob: Blob;
    ext: "mp4" | "webm";
    url: string;
  } | null>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const reelCanvas = useRef<HTMLCanvasElement>(null);
  const format = typeof window === "undefined" ? null : reelFormat();

  useEffect(() => {
    if (!preview.current || busy === "reel") return;
    const i = Math.min(current, spec.slides.length - 1);
    void renderSlide(preview.current, spec, i);
  }, [spec, current, busy]);

  const assets = useQuery({
    queryKey: ["campaign-assets"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("campaign_assets")
        .select("id, kind, title, lang, files, created_at")
        .order("created_at", { ascending: false })
        .limit(40);
      if (error) throw error;
      return (data ?? []) as Asset[];
    },
  });

  const setSlide = (i: number, patch: Partial<Slide>) =>
    setSpec((s) => ({
      ...s,
      slides: s.slides.map((x, j) => (j === i ? { ...x, ...patch } : x)),
    }));

  const upload = async (
    kind: "carousel" | "reel",
    blobs: { blob: Blob; ext: string; type: string }[],
  ) => {
    setBusy("upload");
    try {
      const dir = `${kind}s/${crypto.randomUUID()}`;
      const files: string[] = [];
      for (const [i, b] of blobs.entries()) {
        const path = `${dir}/${String(i + 1).padStart(2, "0")}.${b.ext}`;
        const { error } = await supabase.storage
          .from(BUCKET)
          .upload(path, b.blob, { contentType: b.type });
        if (error) throw error;
        files.push(path);
      }
      const { error } = await supabase.from("campaign_assets").insert({
        kind,
        title: title.trim() || kind,
        lang: spec.lang,
        template: spec.template,
        spec: spec as never,
        files,
        created_by: user?.id ?? null,
      });
      if (error) throw error;
      toast.success(t.saved);
      void qc.invalidateQueries({ queryKey: ["campaign-assets"] });
    } catch (e) {
      console.error(e);
      toast.error(t.failed);
    } finally {
      setBusy(null);
    }
  };

  const carouselBlobs = async () => {
    setBusy("carousel");
    try {
      return await exportCarousel(spec);
    } finally {
      setBusy(null);
    }
  };

  const record = async () => {
    if (!reelCanvas.current) return;
    setBusy("reel");
    setProgress(0);
    if (reel) URL.revokeObjectURL(reel.url);
    setReel(null);
    try {
      const r = await recordReel(spec, reelCanvas.current, setProgress);
      setReel({ ...r, url: URL.createObjectURL(r.blob) });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.failed);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (a: Asset) => {
    await supabase.storage.from(BUCKET).remove(a.files);
    await supabase.from("campaign_assets").delete().eq("id", a.id);
    void qc.invalidateQueries({ queryKey: ["campaign-assets"] });
  };

  const slug = (title.trim() || "upsy")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
      <Card className="space-y-5 p-5">
        <h2 className="font-display text-xl">{t.design}</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <label className="space-y-1 text-sm sm:col-span-4">
            <span className="text-muted-foreground">{t.name}</span>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-muted-foreground">{t.lang}</span>
            <Select
              value={spec.lang}
              onValueChange={(v) => {
                setSpec(STARTERS[v as Lang]);
                setCurrent(0);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="fr">Français</SelectItem>
                <SelectItem value="ar">العربية</SelectItem>
                <SelectItem value="en">English</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-muted-foreground">{t.template}</span>
            <Select
              value={spec.template}
              onValueChange={(v) =>
                setSpec((s) => ({ ...s, template: v as Template }))
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="maroon">Bordeaux</SelectItem>
                <SelectItem value="ivory">Ivoire</SelectItem>
                <SelectItem value="gold">Or</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-muted-foreground">{t.brand}</span>
            <Select
              value={spec.brand}
              onValueChange={(v) =>
                setSpec((s) => ({ ...s, brand: v as Brand }))
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="both">{BOTH_BRANDS}</SelectItem>
                <SelectItem value="upsy">U.Psy</SelectItem>
                <SelectItem value="lsspm">LSSPM</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-muted-foreground">{t.cta}</span>
            <Input
              value={spec.cta}
              maxLength={40}
              onChange={(e) => setSpec((s) => ({ ...s, cta: e.target.value }))}
            />
          </label>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-medium">{t.slides}</h3>
            <Button
              size="sm"
              variant="outline"
              disabled={spec.slides.length >= MAX_SLIDES}
              onClick={() => {
                setSpec((s) => ({
                  ...s,
                  slides: [...s.slides, { kicker: "", title: "…", body: "" }],
                }));
                setCurrent(spec.slides.length);
              }}
            >
              <Plus className="me-1 h-4 w-4" /> {t.add}
            </Button>
          </div>
          {spec.slides.map((s, i) => (
            <div
              key={i}
              dir={spec.lang === "ar" ? "rtl" : "ltr"}
              onFocusCapture={() => setCurrent(i)}
              className={`space-y-2 rounded-lg border p-3 ${i === current ? "border-primary" : ""}`}
            >
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{i + 1}</Badge>
                <Input
                  aria-label={t.kicker}
                  placeholder={t.kicker}
                  value={s.kicker}
                  maxLength={40}
                  onChange={(e) => setSlide(i, { kicker: e.target.value })}
                />
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t.delete}
                  disabled={spec.slides.length <= 1}
                  onClick={() => {
                    setSpec((x) => ({
                      ...x,
                      slides: x.slides.filter((_, j) => j !== i),
                    }));
                    setCurrent(0);
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <Input
                aria-label={t.title}
                placeholder={t.title}
                value={s.title}
                maxLength={90}
                onChange={(e) => setSlide(i, { title: e.target.value })}
              />
              <Textarea
                aria-label={t.body}
                placeholder={t.body}
                value={s.body}
                rows={3}
                maxLength={320}
                onChange={(e) => setSlide(i, { body: e.target.value })}
              />
            </div>
          ))}
        </div>
      </Card>

      <div className="space-y-4">
        <Card className="space-y-3 p-4">
          <canvas
            ref={preview}
            className={`aspect-[4/5] w-full rounded-md border ${busy === "reel" ? "hidden" : ""}`}
            aria-label={`${t.slides} ${current + 1}`}
          />
          <canvas
            ref={reelCanvas}
            className={`mx-auto aspect-[9/16] w-2/3 rounded-md border ${busy === "reel" ? "" : "hidden"}`}
          />
          <div className="flex flex-wrap gap-1">
            {spec.slides.map((_, i) => (
              <Button
                key={i}
                size="sm"
                variant={i === current ? "default" : "outline"}
                onClick={() => setCurrent(i)}
              >
                {i + 1}
              </Button>
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              variant="outline"
              disabled={!!busy}
              onClick={async () =>
                (await carouselBlobs()).forEach((b, i) =>
                  save(b, `${slug}-${i + 1}.png`),
                )
              }
            >
              <Download className="me-2 h-4 w-4" /> {t.pngs}
            </Button>
            <Button
              disabled={!!busy}
              onClick={async () =>
                upload(
                  "carousel",
                  (await carouselBlobs()).map((blob) => ({
                    blob,
                    ext: "png",
                    type: "image/png",
                  })),
                )
              }
            >
              {busy === "upload" || busy === "carousel" ? (
                <Loader2 className="me-2 h-4 w-4 animate-spin" />
              ) : (
                <Images className="me-2 h-4 w-4" />
              )}
              {t.saveCarousel}
            </Button>
          </div>
        </Card>

        <Card className="space-y-3 p-4">
          {!format ? (
            <p className="text-sm text-muted-foreground">{t.noVideo}</p>
          ) : (
            <>
              <Button
                className="w-full"
                variant="outline"
                disabled={!!busy}
                onClick={record}
              >
                {busy === "reel" ? (
                  <Loader2 className="me-2 h-4 w-4 animate-spin" />
                ) : (
                  <Film className="me-2 h-4 w-4" />
                )}
                {busy === "reel"
                  ? `${t.recording} ${Math.round(progress * 100)}%`
                  : `${t.record} (${Math.round(reelDuration(spec) / 1000)} s)`}
              </Button>
              <p className="text-xs text-muted-foreground">
                {t.stay} {format.ext === "webm" ? t.webm : ""}
              </p>
            </>
          )}
          {reel && (
            <div className="space-y-2">
              <video
                src={reel.url}
                controls
                playsInline
                className="mx-auto aspect-[9/16] w-2/3 rounded-md border"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <Button
                  variant="outline"
                  onClick={() => save(reel.blob, `${slug}.${reel.ext}`)}
                >
                  <Download className="me-2 h-4 w-4" /> {t.download}
                </Button>
                <Button
                  disabled={!!busy}
                  onClick={() =>
                    upload("reel", [
                      {
                        blob: reel.blob,
                        ext: reel.ext,
                        type: reel.blob.type || `video/${reel.ext}`,
                      },
                    ])
                  }
                >
                  <Upload className="me-2 h-4 w-4" /> {t.saveReel}
                </Button>
              </div>
            </div>
          )}
        </Card>

        <Card className="space-y-3 p-4">
          <h3 className="font-medium">{t.library}</h3>
          {assets.isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : !assets.data?.length ? (
            <p className="text-sm text-muted-foreground">{t.empty}</p>
          ) : (
            <ul className="space-y-3">
              {assets.data.map((a) => (
                <li key={a.id} className="flex gap-3 rounded-lg border p-2">
                  {a.kind === "carousel" && a.files[0] ? (
                    <img
                      src={publicUrl(a.files[0])}
                      alt=""
                      className="h-20 w-16 rounded object-cover"
                      loading="lazy"
                    />
                  ) : a.files[0] ? (
                    <video
                      src={publicUrl(a.files[0])}
                      className="h-20 w-12 rounded object-cover"
                      muted
                      preload="metadata"
                    />
                  ) : null}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate text-sm font-medium">{a.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {a.kind} · {a.lang.toUpperCase()} · {a.files.length}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await onAskAssistant(
                            `Propose a post for the studio asset ${a.id} ("${a.title}", ${a.kind}, ${a.lang}). Suggest the best network and write the caption in ${a.lang === "ar" ? "Arabic" : a.lang === "en" ? "English" : "French"}.`,
                          );
                          toast.success(t.asked);
                        }}
                      >
                        <Send className="me-1 h-3 w-3" /> {t.propose}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={t.delete}
                        onClick={() => remove(a)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
