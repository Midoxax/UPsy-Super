import { createClient } from "npm:@supabase/supabase-js@2";
import { Resend } from "npm:resend@2.0.0";
import {
  buildCohortAccessEmail,
  type CohortRole,
} from "../_shared/email/cohortAccess.ts";
import { sender } from "../_shared/sender.ts";
import { SITE_URL } from "../_shared/site.ts";

/**
 * Give someone access to a training cohort and email them a one-click
 * sign-in link. POST {programId, email, role, locale?}.
 *
 * The caller must manage the programme: membership goes through
 * cohort_add_member with the caller's own token, so the database decides.
 * People without an account get one (Supabase invite link) and the pending
 * invite becomes a membership at creation; people with an account get a
 * magic link. Trainers and coordinators land on the trainer dashboard,
 * participants on the programme page. Also used to resend the link.
 */

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const ROLES: CohortRole[] = ["coordinator", "trainer", "participant"];
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);
  const asCaller = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const { data: claims } = await asCaller.auth.getClaims(auth.slice(7));
  if (!claims?.claims?.sub) return json({ error: "unauthorized" }, 401);

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    /* validated below */
  }
  const programId = String(body.programId ?? "");
  const email = String(body.email ?? "")
    .trim()
    .toLowerCase();
  const role = String(body.role ?? "") as CohortRole;
  const locale = ["fr", "en", "ar"].includes(String(body.locale))
    ? String(body.locale)
    : "fr";
  if (!/^[0-9a-f-]{36}$/i.test(programId)) {
    return json({ error: "invalid programId" }, 400);
  }
  if (!ROLES.includes(role)) return json({ error: "unknown role" }, 400);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return json({ error: "invalid email" }, 400);
  }

  // Permission and membership: the database checks the caller manages it.
  const { data: status, error: addErr } = await asCaller.rpc(
    "cohort_add_member",
    { _program: programId, _email: email, _role: role, _notify: false },
  );
  if (addErr) {
    const msg = addErr.message;
    return json({ error: msg }, msg === "not allowed" ? 403 : 400);
  }

  const db = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false },
  });
  const { data: program } = await db
    .from("cohort_programs")
    .select("title, title_ar, organizer, partner")
    .eq("id", programId)
    .maybeSingle();
  if (!program) return json({ error: "no programme" }, 404);

  const prefix = locale === "fr" ? "" : `/${locale}`;
  const landing =
    role === "participant"
      ? `/learn/programmes/${programId}`
      : "/learn/formateur";
  const redirectTo = `${SITE_URL}${prefix}${landing}`;

  // An invite link creates the account; if it exists already (a race, or an
  // account made between the two calls) fall back to a magic link.
  let link = await db.auth.admin.generateLink({
    type: status === "invited" ? "invite" : "magiclink",
    email,
    options: { redirectTo },
  });
  if (link.error && status === "invited") {
    link = await db.auth.admin.generateLink({
      type: "magiclink",
      email,
      options: { redirectTo },
    });
  }
  const actionUrl = link.data?.properties?.action_link;
  if (link.error || !actionUrl) {
    return json({ error: "link failed", status }, 502);
  }

  const { subject, html, text } = buildCohortAccessEmail({
    locale,
    role,
    programTitle:
      locale === "ar" && program.title_ar ? program.title_ar : program.title,
    organizer: program.organizer,
    partner: program.partner,
    actionUrl,
    signInUrl: `${SITE_URL}${prefix}/auth?redirect=${encodeURIComponent(landing)}`,
  });
  const resend = new Resend(Deno.env.get("RESEND_API_KEY"));
  const { error: sendErr } = await resend.emails.send({
    from: sender(),
    to: [email],
    subject,
    html,
    text,
  });
  if (sendErr) return json({ error: "send failed", status }, 502);
  return json({ status, sent: true });
});
