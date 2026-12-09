// Campaign desk (20261206120000_campaign_desk.sql).
//
//   { action: "chat", ticket_id? }   the assistant reads the latest messages
//                                    of the general chat (or a ticket), the
//                                    funnel and the open tickets, answers,
//                                    and may open or update tickets and
//                                    PROPOSE emails and posts.
//   { action: "execute", action_id } sends an approved proposal: an email to
//                                    a segment through the marketing
//                                    pipeline, or a studio post on a network.
//
// Callers must be U.Psy admins or League reviewers. Nothing reaches a person
// or a network without a staff member approving it first
// (campaign_decide_action); the assistant has no tool that sends.
import Anthropic from "npm:@anthropic-ai/sdk@0.133.0";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { AiError, aiErrorResponse, modelFor } from "../_shared/ai.ts";
import {
  button,
  escapeHtml,
  renderEmail,
  rich,
  toText,
  type Locale,
} from "../_shared/email/layout.ts";
import {
  queueMarketingEmail,
  unsubscribeTokenFor,
} from "../_shared/marketing-mail.ts";
import { SITE_URL } from "../_shared/site.ts";
import { configured, publishMedia, type Network } from "../_shared/social.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const BUCKET = "campaign-assets";
const SEGMENTS = [
  "leads_lsspm",
  "leads_specialist",
  "newsletter",
  "applicants_pending",
  "psychologists_not_members",
  "members_pending",
  "members_active",
] as const;
const NETWORKS: Network[] = ["instagram", "facebook", "linkedin"];
const CHANNELS = [
  "email",
  "instagram",
  "facebook",
  "linkedin",
  "whatsapp",
  "event",
  "press",
  "other",
];
const MAX_RECIPIENTS = 3000;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const SYSTEM = `You are the campaign assistant of U.Psy (upsy.ma), the Moroccan mental-health platform, and of the LSSPM (Ligue des Spécialistes de la Santé Psychique et Mentale), its partner professional association. You work inside the campaign desk with the U.Psy and League staff.

The campaign: recruit accredited psychologists onto U.Psy and invite them to join the League. League membership is voluntary: never write that it is required to practise or to be listed on U.Psy. Annual League dues: 900, 700, 500 or 300 MAD by category. U.Psy commission per session depends on the specialist's plan: Free 20%, Pro 12%, Elite 8%; 0% for a psychologist's first 3 months on U.Psy and for the first months of a first League membership. Active League members pay 15% less on their plan's commission (Free 17%, Pro 10.2%, Elite 6.8%) and rank higher in patient search. U.Psy plans for specialists: Free, Pro 199 MAD/month, Elite 499 MAD/month. Useful links: ${SITE_URL}/campaigns/join-specialist (join U.Psy), ${SITE_URL}/campaigns/lsspm (join the League), ${SITE_URL}/apply (application form), ${SITE_URL}/ligue (League site).

League contact details (use exactly these in any League content, creative or email; keep in sync with src/lib/league/contact.ts): phone +212 774 351 194 (0774 351 194 in Morocco), contact@lsspm.ma, www.lsspm.ma, BD Sebta, Lotissement Belle Vue, app 4, Étage 2, Mohammedia. Never write another phone number for the League.

How you work:
- Answer in the language the staff member writes in (French by default). Be brief and concrete.
- Use the tools to read the numbers before giving figures; never invent a number.
- Turn requests into tickets (one task each, with a channel and a due date when one is implied).
- To email people, use propose_email with a segment; write subject and body in French, Arabic (Modern Standard) and English. Keep emails short, warm and professional, with one call to action. To post, use propose_social_post. Both only create PROPOSALS: a staff member approves each one on the desk before anything is sent. Say so when you propose.
- Health-marketing rules: no promises of cure, no testimonials invented, no pressure tactics, no fake urgency. Respect Law 09-08: emails only go to the consenting or registered people the segments already define.
- If something needs a human decision (prices, legal wording, partnerships), open a ticket for it instead of deciding.`;

const tools: Anthropic.Beta.BetaTool[] = [
  {
    name: "get_funnel",
    description:
      "Campaign numbers: leads, applications, psychologists, published profiles, League members and pending payments, newsletter subscribers, open/overdue tickets, proposals waiting, and the size of each email segment.",
    input_schema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "list_tickets",
    description: "The open campaign tickets (not done), newest first.",
    input_schema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "create_ticket",
    description: "Open a ticket for one task of the campaign.",
    input_schema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Short imperative title." },
        body: {
          type: "string",
          description: "What to do and why, in a few lines.",
        },
        channel: { type: "string", enum: CHANNELS },
        priority: { type: "string", enum: ["low", "normal", "high"] },
        team: { type: "string", enum: ["upsy", "league"] },
        due_on: { type: "string", description: "YYYY-MM-DD, optional." },
      },
      required: ["title", "body", "channel", "priority", "team"],
      additionalProperties: false,
    },
  },
  {
    name: "update_ticket",
    description: "Change a ticket's status, priority or due date.",
    input_schema: {
      type: "object",
      properties: {
        id: { type: "string" },
        status: { type: "string", enum: ["todo", "doing", "review", "done"] },
        priority: { type: "string", enum: ["low", "normal", "high"] },
        due_on: { type: "string", description: "YYYY-MM-DD" },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "list_assets",
    description:
      "The carousels and reels made in the studio (id, kind, title, language).",
    input_schema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "propose_email",
    description:
      "Propose an email to a segment. Each recipient gets the language of their record (fr, ar or en). Staff approve before it is sent.",
    input_schema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Internal name of the send." },
        segment: { type: "string", enum: [...SEGMENTS] },
        partner: {
          type: "string",
          enum: ["upsy", "lsspm"],
          description: "lsspm adds the League's logo.",
        },
        subject: { $ref: "#/$defs/i18n" },
        body: {
          $ref: "#/$defs/i18n",
          description: "Plain text, paragraphs separated by blank lines.",
        },
        cta_label: { $ref: "#/$defs/i18n" },
        cta_url: { type: "string", description: `A ${SITE_URL} link.` },
        ticket_id: { type: "string" },
      },
      required: [
        "title",
        "segment",
        "partner",
        "subject",
        "body",
        "cta_label",
        "cta_url",
      ],
      additionalProperties: false,
      $defs: {
        i18n: {
          type: "object",
          properties: {
            fr: { type: "string" },
            ar: { type: "string" },
            en: { type: "string" },
          },
          required: ["fr", "ar", "en"],
          additionalProperties: false,
        },
      },
    } as never,
  },
  {
    name: "propose_social_post",
    description:
      "Propose a post on a company account. Instagram needs a studio asset (carousel or reel). Staff approve before it is posted.",
    input_schema: {
      type: "object",
      properties: {
        title: { type: "string" },
        network: { type: "string", enum: NETWORKS },
        caption: {
          type: "string",
          description: "Post text with a few hashtags.",
        },
        link: { type: "string" },
        asset_id: {
          type: "string",
          description: "A studio asset id from list_assets.",
        },
        ticket_id: { type: "string" },
      },
      required: ["title", "network", "caption", "link"],
      additionalProperties: false,
    },
  },
];

type Db = SupabaseClient;
const str = (v: unknown, max = 4000) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";
const isDate = (v: unknown) =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isUuid = (v: unknown) =>
  typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const i18n = (v: unknown, max: number) => {
  const o = (v ?? {}) as Record<string, unknown>;
  const r = { fr: str(o.fr, max), ar: str(o.ar, max), en: str(o.en, max) };
  return r.fr && r.ar && r.en ? r : null;
};

async function runTool(
  db: Db,
  user: string,
  ticketId: string | null,
  name: string,
  input: Record<string, unknown>,
): Promise<unknown> {
  switch (name) {
    case "get_funnel": {
      const { data, error } = await db.rpc("campaign_funnel");
      if (error) throw new Error(error.message);
      return data;
    }
    case "list_tickets": {
      const { data } = await db
        .from("campaign_tickets")
        .select("id, title, status, priority, channel, team, due_on")
        .neq("status", "done")
        .order("created_at", { ascending: false })
        .limit(40);
      return data ?? [];
    }
    case "list_assets": {
      const { data } = await db
        .from("campaign_assets")
        .select("id, kind, title, lang, template, created_at")
        .order("created_at", { ascending: false })
        .limit(30);
      return data ?? [];
    }
    case "create_ticket": {
      const title = str(input.title, 200);
      if (!title) return { error: "title required" };
      const { data, error } = await db
        .from("campaign_tickets")
        .insert({
          title,
          body: str(input.body),
          channel: CHANNELS.includes(String(input.channel))
            ? input.channel
            : "other",
          priority: ["low", "normal", "high"].includes(String(input.priority))
            ? input.priority
            : "normal",
          team: input.team === "league" ? "league" : "upsy",
          due_on: isDate(input.due_on) ? input.due_on : null,
          created_by: user,
        })
        .select("id")
        .single();
      if (error) return { error: error.message };
      return { id: data.id };
    }
    case "update_ticket": {
      if (!isUuid(input.id)) return { error: "id required" };
      const patch: Record<string, unknown> = {};
      if (["todo", "doing", "review", "done"].includes(String(input.status)))
        patch.status = input.status;
      if (["low", "normal", "high"].includes(String(input.priority)))
        patch.priority = input.priority;
      if (isDate(input.due_on)) patch.due_on = input.due_on;
      if (!Object.keys(patch).length) return { error: "nothing to change" };
      const { error } = await db
        .from("campaign_tickets")
        .update(patch)
        .eq("id", input.id);
      return error ? { error: error.message } : { ok: true };
    }
    case "propose_email": {
      const segment = String(input.segment);
      if (!(SEGMENTS as readonly string[]).includes(segment))
        return { error: "unknown segment" };
      const subject = i18n(input.subject, 160);
      const body = i18n(input.body, 6000);
      const cta = i18n(input.cta_label, 60);
      const url = str(input.cta_url, 500);
      if (!subject || !body || !cta)
        return { error: "subject, body and cta_label need fr, ar and en" };
      if (!url.startsWith(SITE_URL))
        return { error: `cta_url must start with ${SITE_URL}` };
      const { data, error } = await db
        .from("campaign_actions")
        .insert({
          kind: "email_segment",
          title: str(input.title, 200) || "Email",
          ticket_id: isUuid(input.ticket_id) ? input.ticket_id : ticketId,
          payload: {
            segment,
            partner: input.partner === "lsspm" ? "lsspm" : "upsy",
            subject,
            body,
            cta_label: cta,
            cta_url: url,
          },
          proposed_by: user,
        })
        .select("id")
        .single();
      if (error) return { error: error.message };
      return {
        proposal_id: data.id,
        note: "Waiting for a staff member to approve it on the desk.",
      };
    }
    case "propose_social_post": {
      const network = String(input.network) as Network;
      if (!NETWORKS.includes(network)) return { error: "unknown network" };
      const caption = str(input.caption, 2200);
      if (!caption) return { error: "caption required" };
      if (network === "instagram" && !isUuid(input.asset_id))
        return {
          error:
            "Instagram needs a studio asset (carousel or reel): ask the team to make one in the studio",
        };
      if (isUuid(input.asset_id)) {
        const { data } = await db
          .from("campaign_assets")
          .select("id")
          .eq("id", input.asset_id)
          .maybeSingle();
        if (!data) return { error: "asset not found" };
      }
      const { data, error } = await db
        .from("campaign_actions")
        .insert({
          kind: "social_post",
          title: str(input.title, 200) || "Post",
          ticket_id: isUuid(input.ticket_id) ? input.ticket_id : ticketId,
          payload: {
            network,
            caption,
            link: str(input.link, 500) || SITE_URL,
            asset_id: isUuid(input.asset_id) ? input.asset_id : null,
          },
          proposed_by: user,
        })
        .select("id")
        .single();
      if (error) return { error: error.message };
      return {
        proposal_id: data.id,
        network_connected: configured(network),
        note: "Waiting for a staff member to approve it on the desk.",
      };
    }
  }
  return { error: `unknown tool ${name}` };
}

// Open-source option: any OpenAI-compatible endpoint with tool calling
// (Ollama, vLLM, LM Studio, OpenRouter, Groq...). Set CAMPAIGN_AI_BASE_URL
// (e.g. https://llm.example.ma/v1) and CAMPAIGN_AI_MODEL (e.g. qwen3:32b);
// CAMPAIGN_AI_KEY only if the endpoint needs one. Unset → Claude.
const OSS_URL = Deno.env.get("CAMPAIGN_AI_BASE_URL")?.replace(/\/+$/, "");
const OSS_MODEL = Deno.env.get("CAMPAIGN_AI_MODEL") ?? "";

type ToolRunner = (
  name: string,
  input: Record<string, unknown>,
) => Promise<unknown>;
type OssMsg = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: {
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }[];
  tool_call_id?: string;
};

async function chatOss(
  system: string,
  turns: { role: "user" | "assistant"; content: string }[],
  run: ToolRunner,
) {
  if (!OSS_MODEL)
    throw new AiError(503, "AI is not configured: set CAMPAIGN_AI_MODEL");
  const key = Deno.env.get("CAMPAIGN_AI_KEY");
  // Set when CAMPAIGN_AI_BASE_URL points at the Headroom proxy
  // (infra/headroom), whose gate requires this header.
  const proxyToken = Deno.env.get("CAMPAIGN_AI_PROXY_TOKEN");
  const fnTools = tools.map((t) => ({
    type: "function",
    function: {
      name: t.name,
      description: t.description,
      parameters: t.input_schema,
    },
  }));
  const messages: OssMsg[] = [{ role: "system", content: system }, ...turns];
  let reply = "";
  for (let turn = 0; turn < 8; turn++) {
    const res = await fetch(`${OSS_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(key ? { authorization: `Bearer ${key}` } : {}),
        ...(proxyToken ? { "x-proxy-token": proxyToken } : {}),
      },
      body: JSON.stringify({
        model: OSS_MODEL,
        messages,
        tools: fnTools,
        temperature: 0.4,
      }),
    });
    if (res.status === 429)
      throw new AiError(429, "AI rate limit reached, try again in a moment");
    if (!res.ok) throw new AiError(502, `AI error ${res.status}`);
    const msg = (await res.json())?.choices?.[0]?.message as OssMsg | undefined;
    if (!msg) throw new AiError(502, "AI error: empty response");
    reply = (msg.content ?? "").trim() || reply;
    const calls = msg.tool_calls ?? [];
    if (!calls.length) break;
    messages.push({
      role: "assistant",
      content: msg.content ?? null,
      tool_calls: calls,
    });
    for (const c of calls) {
      let out: unknown;
      try {
        out = await run(
          c.function.name,
          JSON.parse(c.function.arguments || "{}"),
        );
      } catch (e) {
        out = { error: e instanceof Error ? e.message : "tool failed" };
      }
      messages.push({
        role: "tool",
        tool_call_id: c.id,
        content: JSON.stringify(out).slice(0, 20000),
      });
    }
  }
  return reply;
}

async function chat(db: Db, user: string, ticketId: string | null) {
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!OSS_URL && !apiKey)
    throw new AiError(
      503,
      "AI is not configured: set ANTHROPIC_API_KEY or CAMPAIGN_AI_BASE_URL in the function secrets",
    );

  let q = db
    .from("campaign_messages")
    .select("author_id, to_assistant, body, created_at")
    .order("created_at", { ascending: false })
    .limit(40);
  q = ticketId ? q.eq("ticket_id", ticketId) : q.is("ticket_id", null);
  const { data: rows } = await q;
  const history = (rows ?? []).reverse();
  if (!history.length || history[history.length - 1].author_id === null)
    return { reply: null };

  const ids = [
    ...new Set(history.map((m) => m.author_id).filter(Boolean)),
  ] as string[];
  const { data: people } = ids.length
    ? await db.from("profiles").select("id, full_name").in("id", ids)
    : { data: [] };
  const nameOf = new Map(
    (people ?? []).map((p) => [p.id, p.full_name || "Staff"]),
  );

  // The conversation as alternating turns; team messages carry the author.
  const messages: Anthropic.Beta.BetaMessageParam[] = [];
  for (const m of history) {
    const role = m.author_id === null ? "assistant" : "user";
    const text =
      role === "user"
        ? `[${nameOf.get(m.author_id) ?? "Staff"}] ${m.body}`
        : m.body;
    const last = messages[messages.length - 1];
    if (last && last.role === role) last.content = `${last.content}\n\n${text}`;
    else messages.push({ role, content: text });
  }
  while (messages.length && messages[0].role === "assistant") messages.shift();
  if (!messages.length) return { reply: null };

  let context = "";
  if (ticketId) {
    const { data: t } = await db
      .from("campaign_tickets")
      .select("id, title, body, status, priority, channel, team, due_on")
      .eq("id", ticketId)
      .maybeSingle();
    if (t)
      context = `\n\nThis conversation is under ticket ${t.id}: ${JSON.stringify(t)}`;
  }
  const system = `${SYSTEM}\n\nToday is ${new Date().toISOString().slice(0, 10)}.${context}`;

  const run: ToolRunner = (name, input) =>
    runTool(db, user, ticketId, name, input);
  const reply =
    (OSS_URL
      ? await chatOss(
          system,
          messages as { role: "user" | "assistant"; content: string }[],
          run,
        )
      : await chatClaude(apiKey!, system, messages, run)) ||
    "C'est fait. / Done.";
  await db.from("campaign_messages").insert({
    ticket_id: ticketId,
    author_id: null,
    body: reply.slice(0, 8000),
  });
  return { reply };
}

async function chatClaude(
  apiKey: string,
  system: string,
  messages: Anthropic.Beta.BetaMessageParam[],
  run: ToolRunner,
) {
  const client = new Anthropic({ apiKey });
  let reply = "";
  for (let turn = 0; turn < 8; turn++) {
    let res: Anthropic.Beta.BetaMessage;
    try {
      res = (await client.beta.messages.create({
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        model: modelFor("fast"),
        max_tokens: 16000,
        thinking: { type: "adaptive" },
        output_config: { effort: "medium" },
        system,
        tools,
        messages,
      } as never)) as Anthropic.Beta.BetaMessage;
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError)
        throw new AiError(429, "AI rate limit reached, try again in a moment");
      if (e instanceof Anthropic.APIError)
        throw new AiError(502, `AI error ${e.status ?? ""}`.trim());
      throw e;
    }
    if (res.stop_reason === "refusal")
      throw new AiError(422, "The request was declined");
    reply =
      res.content
        .flatMap((b) => (b.type === "text" ? [b.text] : []))
        .join("")
        .trim() || reply;
    const uses = res.content.filter(
      (b) => b.type === "tool_use",
    ) as Anthropic.Beta.BetaToolUseBlock[];
    if (res.stop_reason !== "tool_use" || !uses.length) break;
    messages.push({ role: "assistant", content: res.content as never });
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const u of uses) {
      let out: unknown;
      try {
        out = await run(u.name, (u.input ?? {}) as Record<string, unknown>);
      } catch (e) {
        out = { error: e instanceof Error ? e.message : "tool failed" };
      }
      results.push({
        type: "tool_result",
        tool_use_id: u.id,
        content: JSON.stringify(out).slice(0, 20000),
        is_error: !!(
          out &&
          typeof out === "object" &&
          "error" in (out as object)
        ),
      });
    }
    messages.push({ role: "user", content: results });
  }
  return reply;
}

type I18n = { fr: string; ar: string; en: string };
type EmailPayload = {
  segment: string;
  partner: string;
  subject: I18n;
  body: I18n;
  cta_label: I18n;
  cta_url: string;
};

function renderCampaignEmail(
  p: EmailPayload,
  lang: "fr" | "ar" | "en",
  fullName: string | null,
  unsubscribeUrl: string,
) {
  const locale = lang as Locale;
  const hello = lang === "ar" ? "مرحبًا" : lang === "en" ? "Hello" : "Bonjour";
  const first = (fullName ?? "").trim().split(/\s+/)[0];
  const paras = String(p.body[lang] ?? p.body.fr)
    .split(/\n\s*\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  const body = [
    rich(escapeHtml(first ? `${hello} ${first},` : `${hello},`), locale),
    ...paras.map((x) => rich(escapeHtml(x).replace(/\n/g, "<br>"), locale)),
    button(
      String(p.cta_label[lang] ?? p.cta_label.fr),
      String(p.cta_url),
      locale,
    ),
  ].join("");
  const subject = String(p.subject[lang] ?? p.subject.fr);
  const html = renderEmail({
    locale,
    preheader: subject,
    title: subject,
    body,
    unsubscribeUrl,
    partner: p.partner === "lsspm" ? "lsspm" : undefined,
  });
  return { subject, html, text: toText(html) };
}

async function execute(db: Db, actionId: string) {
  const { data: claimed } = await db
    .from("campaign_actions")
    .update({ status: "running" })
    .eq("id", actionId)
    .eq("status", "approved")
    .select("*")
    .maybeSingle();
  if (!claimed) return { error: "not approved, or already sent" };
  const a = claimed as {
    id: string;
    kind: string;
    payload: Record<string, unknown>;
  };

  const finish = async (
    status: "done" | "failed",
    result: Record<string, unknown>,
  ) => {
    await db.from("campaign_actions").update({ status, result }).eq("id", a.id);
    return { status, result };
  };

  try {
    if (a.kind === "email_segment") {
      const { data: people, error } = await db.rpc("campaign_segment", {
        _segment: a.payload.segment,
      });
      if (error) throw new Error(error.message);
      const list = (people ?? []) as {
        email: string;
        full_name: string | null;
        lang: string;
      }[];
      const counts = {
        queued: 0,
        suppressed: 0,
        failed: 0,
        unsubscribed: 0,
        total: list.length,
      };
      for (const r of list.slice(0, MAX_RECIPIENTS)) {
        const token = await unsubscribeTokenFor(db, r.email);
        if (!token) {
          counts.unsubscribed++;
          continue;
        }
        const lang = (["fr", "ar", "en"].includes(r.lang) ? r.lang : "fr") as
          "fr" | "ar" | "en";
        const m = renderCampaignEmail(
          a.payload as unknown as EmailPayload,
          lang,
          r.full_name,
          `${SITE_URL}/unsubscribe?token=${token}`,
        );
        const res = await queueMarketingEmail(db, {
          to: r.email,
          subject: m.subject,
          html: m.html,
          text: m.text,
          label: `campaign_${a.payload.segment}`,
          idempotencyKey: `campaign-${a.id}-${r.email}`,
          unsubscribeToken: token,
        });
        counts[res]++;
      }
      return await finish("done", {
        ...counts,
        capped: list.length > MAX_RECIPIENTS,
      });
    }

    if (a.kind === "social_post") {
      const network = a.payload.network as Network;
      if (!configured(network))
        return await finish("failed", {
          error: `${network} is not connected yet: set its secrets on the functions (see _shared/social.ts)`,
        });
      let images: string[] = [];
      let video: string | null = null;
      if (a.payload.asset_id) {
        const { data: asset } = await db
          .from("campaign_assets")
          .select("kind, files")
          .eq("id", String(a.payload.asset_id))
          .maybeSingle();
        if (!asset) return await finish("failed", { error: "asset not found" });
        const urls = (asset.files as string[]).map(
          (f) => db.storage.from(BUCKET).getPublicUrl(f).data.publicUrl,
        );
        if (asset.kind === "reel")
          video = urls.find((u) => /\.mp4$/i.test(u)) ?? null;
        else images = urls.filter((u) => /\.(png|jpe?g)$/i.test(u));
        if (asset.kind === "reel" && !video)
          return await finish("failed", {
            error: "this reel has no MP4 file; export it again in MP4",
          });
      }
      const id = await publishMedia(network, {
        caption: String(a.payload.caption),
        link: String(a.payload.link ?? SITE_URL),
        images,
        video_url: video,
      });
      return await finish("done", { post_id: id });
    }
    return await finish("failed", { error: "unknown action" });
  } catch (e) {
    return await finish("failed", {
      error: e instanceof Error ? e.message.slice(0, 500) : "failed",
    });
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  try {
    const userClient = createClient(
      SUPABASE_URL,
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: req.headers.get("Authorization") ?? "" },
        },
      },
    );
    const { data: u } = await userClient.auth.getUser();
    if (!u.user) return json({ error: "unauthorized" }, 401);
    const { data: staff } = await userClient.rpc("campaign_staff", {
      _uid: u.user.id,
    });
    if (staff !== true) return json({ error: "forbidden" }, 403);

    const db = createClient(
      SUPABASE_URL,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );
    const body = await req.json().catch(() => ({}));
    if (body.action === "chat") {
      const ticketId = isUuid(body.ticket_id) ? body.ticket_id : null;
      return json(await chat(db, u.user.id, ticketId));
    }
    if (body.action === "execute" && isUuid(body.action_id)) {
      return json(await execute(db, body.action_id));
    }
    if (body.action === "status") {
      return json({
        networks: Object.fromEntries(NETWORKS.map((n) => [n, configured(n)])),
        ai: OSS_URL ? `open-source (${OSS_MODEL || "no model set"})` : "claude",
      });
    }
    return json({ error: "unknown action" }, 400);
  } catch (e) {
    if (e instanceof AiError) return aiErrorResponse(e, corsHeaders);
    console.error("campaign-desk:", e instanceof Error ? e.message : e);
    return json({ error: "campaign desk error" }, 500);
  }
});
