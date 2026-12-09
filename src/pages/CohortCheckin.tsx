import { ArrowLeft } from "lucide-react";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useCohortCopy } from "@/lib/cohortsCopy";
import { addLocalePrefix } from "@/lib/i18n/utils";
import { Link, useParams, useSearchParams } from "@/lib/router-compat";
import { CheckinForm } from "@/pages/CohortProgram";

/**
 * /learn/programmes/$id/checkin?s=<session>&c=<code>: where the trainer's
 * QR code leads. Signed in, the participant's attendance is recorded at
 * once; otherwise they sign in and come back here.
 */
export default function CohortCheckin() {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const session = params.get("s") ?? "";
  const code = params.get("c") ?? "";
  const { t, locale } = useCohortCopy();
  const { user, loading } = useAuth();
  const here = `/learn/programmes/${id}/checkin?s=${session}&c=${code}`;

  return (
    <section className="container-custom max-w-lg space-y-6 py-16">
      <SEOHead
        path={`/learn/programmes/${id}/checkin`}
        title={`${t.checkinTitle} | U.Psy`}
      />
      <h1 className="font-display text-3xl">{t.checkinTitle}</h1>
      {!loading && !user && (
        <Link
          to={addLocalePrefix(
            `/auth?redirect=${encodeURIComponent(here)}`,
            locale,
          )}
        >
          <Button>{t.signInCta}</Button>
        </Link>
      )}
      {user && session && (
        <CheckinForm programId={id!} sessionId={session} initialCode={code} />
      )}
      <Link
        to={addLocalePrefix(`/learn/programmes/${id}`, locale)}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        {t.open}
      </Link>
    </section>
  );
}
