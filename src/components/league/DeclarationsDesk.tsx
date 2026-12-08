import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  XCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useLocale } from "@/contexts/LocaleContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { sameName } from "@/lib/league/sameName";

type Row = Tables<"league_commitments">;
type Filter = "legalized_submitted" | "accepted" | "verified" | "rejected";
// Only these two must come back signed and legalised (the charter is accepted online).
const LEGALIZED = ["reglement", "honour"];

const COPY = {
  fr: {
    filters: {
      legalized_submitted: "À vérifier",
      accepted: "En attente de dépôt",
      verified: "Validées",
      rejected: "Refusées",
    } as Record<Filter, string>,
    docs: {
      reglement: "Règlement intérieur",
      honour: "Déclaration sur l'honneur",
      ethics: "Charte éthique",
    } as Record<string, string>,
    search: "Rechercher un membre",
    empty: "Rien ici.",
    open: "Examiner",
    signed: "Signé par",
    acceptedOn: "Accepté en ligne le",
    reviewedOn: "Traité le",
    mismatch: "Le nom signé ne correspond pas au nom du dossier",
    checklist: [
      "Le document est complet et lisible",
      "Le nom et la signature correspondent au membre",
      "Le cachet de légalisation (commune / arrondissement) est présent et daté",
    ],
    note: "Motif (obligatoire en cas de refus, envoyé au membre)",
    ok: "Valider la copie",
    refuse: "Refuser",
    newTab: "Ouvrir dans un onglet",
    noPreview: "Aperçu indisponible pour ce format.",
    done: "Décision enregistrée, le membre est notifié.",
    motif: "Motif",
  },
  en: {
    filters: {
      legalized_submitted: "To check",
      accepted: "Awaiting upload",
      verified: "Verified",
      rejected: "Refused",
    } as Record<Filter, string>,
    docs: {
      reglement: "Internal rules",
      honour: "Sworn declaration",
      ethics: "Ethics charter",
    } as Record<string, string>,
    search: "Search a member",
    empty: "Nothing here.",
    open: "Review",
    signed: "Signed by",
    acceptedOn: "Accepted online on",
    reviewedOn: "Reviewed on",
    mismatch: "Signed name does not match the member file",
    checklist: [
      "The document is complete and readable",
      "Name and signature match the member",
      "The legalisation stamp (commune / district) is present and dated",
    ],
    note: "Reason (required to refuse, sent to the member)",
    ok: "Verify copy",
    refuse: "Refuse",
    newTab: "Open in a new tab",
    noPreview: "No preview for this format.",
    done: "Decision saved, the member is notified.",
    motif: "Reason",
  },
  ar: {
    filters: {
      legalized_submitted: "للتحقق",
      accepted: "في انتظار الإيداع",
      verified: "مقبولة",
      rejected: "مرفوضة",
    } as Record<Filter, string>,
    docs: {
      reglement: "النظام الداخلي",
      honour: "تصريح بالشرف",
      ethics: "ميثاق الأخلاقيات",
    } as Record<string, string>,
    search: "البحث عن عضو",
    empty: "لا شيء هنا.",
    open: "فحص",
    signed: "موقّع من طرف",
    acceptedOn: "تمت الموافقة عبر الإنترنت في",
    reviewedOn: "عولج في",
    mismatch: "الاسم الموقّع لا يطابق اسم الملف",
    checklist: [
      "الوثيقة كاملة ومقروءة",
      "الاسم والتوقيع يطابقان العضو",
      "ختم تصحيح الإمضاء موجود ومؤرخ",
    ],
    note: "السبب (إلزامي عند الرفض، يُرسل إلى العضو)",
    ok: "قبول النسخة",
    refuse: "رفض",
    newTab: "فتح في علامة تبويب",
    noPreview: "لا تتوفر معاينة لهذا النوع.",
    done: "تم تسجيل القرار وإشعار العضو.",
    motif: "السبب",
  },
};

const fmt = (d: string | null, locale: string) =>
  d
    ? new Date(d).toLocaleDateString(
        locale === "ar" ? "ar-MA" : locale === "en" ? "en-GB" : "fr-FR",
      )
    : "—";

/** Bureau screen: check the signed, legalised copies members upload. */
export default function DeclarationsDesk() {
  const { locale } = useLocale();
  const t = COPY[locale === "ar" ? "ar" : locale === "en" ? "en" : "fr"];
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>("legalized_submitted");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ["league-declarations"],
    queryFn: async () => {
      const [rows, desk] = await Promise.all([
        supabase
          .from("league_commitments")
          .select("*")
          .in("doc", LEGALIZED)
          .order("accepted_at", { ascending: false }),
        supabase.rpc("league_membership_desk"),
      ]);
      if (rows.error) toast.error(rows.error.message);
      const members = new Map<string, { name: string; number: string }>();
      for (const m of desk.data ?? [])
        members.set(m.user_id, {
          name: m.full_name || m.email,
          number: m.member_number,
        });
      return { rows: (rows.data ?? []) as Row[], members };
    },
  });

  const counts = useMemo(() => {
    const c = {
      legalized_submitted: 0,
      accepted: 0,
      verified: 0,
      rejected: 0,
    } as Record<Filter, number>;
    for (const r of data?.rows ?? []) c[r.status as Filter]++;
    return c;
  }, [data]);

  if (!data) return null;
  const who = (id: string) => data.members.get(id)?.name ?? "—";
  const needle = q.trim().toLowerCase();
  const shown = data.rows.filter(
    (r) =>
      r.status === filter &&
      (!needle ||
        `${who(r.user_id)} ${r.signer_name}`.toLowerCase().includes(needle)),
  );
  const open = data.rows.find((r) => r.id === openId) ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(t.filters) as Filter[]).map((f) => (
          <Button
            key={f}
            size="sm"
            variant={filter === f ? "default" : "outline"}
            onClick={() => setFilter(f)}
          >
            {t.filters[f]}
            <Badge variant="secondary" className="ms-2 tabular-nums">
              {counts[f]}
            </Badge>
          </Button>
        ))}
        <Input
          className="sm:ms-auto sm:max-w-xs"
          placeholder={t.search}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {shown.length === 0 && (
        <p className="text-sm text-muted-foreground">{t.empty}</p>
      )}

      <ul className="space-y-2">
        {shown.map((r) => {
          const member = data.members.get(r.user_id);
          const mismatch = member && !sameName(r.signer_name, member.name);
          return (
            <li
              key={r.id}
              className="rounded-lg border p-3 text-sm flex flex-wrap items-center gap-x-3 gap-y-1"
            >
              <FileText className="h-4 w-4 text-primary shrink-0" />
              <span className="font-medium">{who(r.user_id)}</span>
              {member?.number && (
                <span className="text-xs text-muted-foreground font-mono">
                  {member.number}
                </span>
              )}
              <span className="text-muted-foreground">{t.docs[r.doc]}</span>
              {mismatch && (
                <span
                  className="inline-flex items-center gap-1 text-xs text-amber-600"
                  title={t.mismatch}
                >
                  <AlertTriangle className="h-3.5 w-3.5" /> {r.signer_name}
                </span>
              )}
              <span className="text-xs text-muted-foreground sm:ms-auto">
                {r.reviewed_at
                  ? `${t.reviewedOn} ${fmt(r.reviewed_at, locale)}`
                  : `${t.acceptedOn} ${fmt(r.accepted_at, locale)}`}
              </span>
              {r.legalized_path && (
                <Button
                  size="sm"
                  variant={
                    r.status === "legalized_submitted" ? "default" : "ghost"
                  }
                  onClick={() => setOpenId(r.id)}
                >
                  {t.open}
                </Button>
              )}
              {r.status === "rejected" && r.review_note && (
                <span className="basis-full text-xs text-muted-foreground">
                  {t.motif} : {r.review_note}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <Dialog open={!!open} onOpenChange={(v) => !v && setOpenId(null)}>
        {open && (
          <ReviewPanel
            row={open}
            member={data.members.get(open.user_id)?.name ?? "—"}
            t={t}
            locale={locale}
            onDone={() => {
              setOpenId(null);
              qc.invalidateQueries({ queryKey: ["league-declarations"] });
            }}
          />
        )}
      </Dialog>
    </div>
  );
}

function ReviewPanel({
  row,
  member,
  t,
  locale,
  onDone,
}: {
  row: Row;
  member: string;
  t: (typeof COPY)["fr"];
  locale: string;
  onDone: () => void;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: url } = useQuery({
    queryKey: ["league-declaration-file", row.legalized_path],
    enabled: !!row.legalized_path,
    staleTime: 240_000, // signed URL lives 300 s
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("league-files")
        .createSignedUrl(row.legalized_path!, 300);
      if (error) toast.error(error.message);
      return data?.signedUrl ?? null;
    },
  });
  const ext = (row.legalized_path ?? "").split(".").pop()?.toLowerCase() ?? "";
  const isPdf = ext === "pdf";
  const isImage = ["jpg", "jpeg", "png", "webp", "gif"].includes(ext);
  const pending = row.status === "legalized_submitted";

  const decide = async (ok: boolean) => {
    setBusy(true);
    const { error } = await supabase.rpc("league_review_commitment", {
      _commitment: row.id,
      _ok: ok,
      _note: note,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(t.done);
    onDone();
  };

  return (
    <DialogContent className="max-w-5xl w-[calc(100vw-2rem)] max-h-[92vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>
          {member} · {t.docs[row.doc]}
        </DialogTitle>
      </DialogHeader>
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="rounded-lg border bg-muted/30 min-h-[50vh] flex items-center justify-center overflow-hidden">
          {!url ? null : isPdf ? (
            <iframe
              src={url}
              title={t.docs[row.doc]}
              className="w-full h-[70vh]"
            />
          ) : isImage ? (
            <img
              src={url}
              alt={t.docs[row.doc]}
              className="max-h-[70vh] w-auto object-contain"
            />
          ) : (
            <p className="text-sm text-muted-foreground p-6">{t.noPreview}</p>
          )}
        </div>
        <div className="space-y-3 text-sm">
          <p>
            <span className="text-muted-foreground">{t.signed} </span>
            <span className="font-medium">{row.signer_name}</span>
          </p>
          {!sameName(row.signer_name, member) && (
            <p className="flex gap-2 text-amber-600 text-xs">
              <AlertTriangle className="h-4 w-4 shrink-0" /> {t.mismatch}
            </p>
          )}
          <p className="text-muted-foreground text-xs">
            {t.acceptedOn} {fmt(row.accepted_at, locale)}
          </p>
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary text-xs inline-flex items-center gap-1"
            >
              {t.newTab} <ExternalLink className="h-3 w-3" />
            </a>
          )}
          <ul className="space-y-1.5 border-t pt-3">
            {t.checklist.map((c) => (
              <li key={c} className="flex gap-2 text-xs">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" /> {c}
              </li>
            ))}
          </ul>
          {pending ? (
            <>
              <Textarea
                rows={3}
                placeholder={t.note}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy} onClick={() => decide(true)}>
                  <CheckCircle2 className="h-4 w-4 me-1" /> {t.ok}
                </Button>
                <Button
                  variant="outline"
                  disabled={busy || note.trim().length < 5}
                  onClick={() => decide(false)}
                >
                  <XCircle className="h-4 w-4 me-1" /> {t.refuse}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-xs text-muted-foreground border-t pt-3">
              {t.filters[row.status as Filter]} · {fmt(row.reviewed_at, locale)}
              {row.review_note && ` — ${row.review_note}`}
            </p>
          )}
        </div>
      </div>
    </DialogContent>
  );
}
