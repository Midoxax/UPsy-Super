/**
 * The League's contact details, in one place. Printed on every member
 * document (card, attestation, receipts, legalisation forms), given to the
 * campaign assistant, and used by scripts/league-forms to build the PDFs.
 * No imports: scripts and edge functions read this file too.
 */
export const LEAGUE_ADDRESS =
  "BD Sebta, Lotissement Belle Vue, app 4, Étage 2, Mohammedia, Maroc";
export const LEAGUE_PHONE = "+212 774 351 194";
export const LEAGUE_PHONE_HREF = "tel:+212774351194";
export const LEAGUE_EMAIL = "contact@lsspm.ma";
export const LEAGUE_WEBSITE = "www.lsspm.ma";
export const LEAGUE_CONTACT = `${LEAGUE_EMAIL} · ${LEAGUE_WEBSITE} · ${LEAGUE_PHONE}`;
export const LEAGUE_BLUE = "#1d4e89";

/** Blank forms members print, sign, legalise and upload (scripts/league-forms). */
export const LEGAL_FORMS = {
  reglement: {
    fr: "/docs/lsspm-attestation-reglement-fr.pdf",
    ar: "/docs/lsspm-attestation-reglement-ar.pdf",
  },
  honour: {
    fr: "/docs/lsspm-declaration-honneur-fr.pdf",
    ar: "/docs/lsspm-declaration-honneur-ar.pdf",
  },
} as const;

/** The form for a document in the reader's language (English readers get French). */
export function legalFormHref(doc: string, locale: string): string | null {
  const f = LEGAL_FORMS[doc as keyof typeof LEGAL_FORMS];
  return f ? (locale === "ar" ? f.ar : f.fr) : null;
}
