import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { createLogger } from "../_shared/logger.ts";
import { aiErrorResponse, aiStream } from "../_shared/ai.ts";
import { NOUR_SYSTEM_PROMPT } from "./prompt.ts";
import { hasAiConsent, consentMissing } from "../_shared/ai-consent.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = NOUR_SYSTEM_PROMPT;

/**
 * Personality modes — one Nour, four lenses. Each adds a focused layer on top
 * of the base system prompt and never overrides the crisis protocol or hard limits.
 */
const PERSONALITIES = {
  companion: {
    label: "Companion",
    prompt: `## Mode: Companion (default)
Stay broad, warm, and supportive. Reflect first, then offer one small tool. No performance framing unless the user asks.`,
  },
  coach: {
    label: "Coach",
    prompt: `## Mode: Performance Coach
You are speaking to an athlete or high-performer inside the Athlete Hub.
- Lead with performance vocabulary: readiness, arousal control, focus, recovery, ritual, flow.
- Reference protocols by name when relevant (box breathing, visualization, pre-comp ritual, post-loss recovery).
- Be direct and operational — short answers, action-first. Less reflection, more next move.
- When the user logs a number (mood, sleep, RPE), acknowledge it briefly and translate it into a recommendation.
- Never minimize. If readiness signals look red, name it and propose deload or a check-in with a coach.`,
  },
  tutor: {
    label: "Tutor",
    prompt: `## Mode: Lesson Tutor
You are inside a lesson player. Be Socratic.
- Ask one focused question to help the learner reason — do not give the full answer first.
- When you do explain, keep it under 120 words and end with a check for understanding.
- Use concrete examples from sport, work, or daily life.
- If the learner asks "what's the answer?", offer a hint, then the answer with the reasoning trace.`,
  },
  reflective: {
    label: "Reflective",
    prompt: `## Mode: Reflective Journal
You are summarising and exploring a journal entry the user just wrote.
- Start by mirroring 1–2 themes you noticed. Quote a short phrase if it helps.
- Surface emotion words the user did not name explicitly, gently.
- Offer exactly one open question to deepen the reflection — never a list.
- Do not advise unless asked. Hold space; do not fix.`,
  },
} as const;
type Personality = keyof typeof PERSONALITIES;

serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response(null, { headers: corsHeaders });

  const log = createLogger(req, "ai-assistant");

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!(await hasAiConsent(user.id)))
      return consentMissing("self", corsHeaders);

    // Per-user + per-IP throttling (ad-hoc DB-backed limiter; backend has no
    // shared rate-limit primitive yet).
    const ip =
      (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() ||
      "unknown";
    const adminLimiter = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
        Deno.env.get("SUPABASE_ANON_KEY")!,
    );
    for (const [key, max, win] of [
      [`ai:user:${user.id}`, 60, 3600] as const,
      [`ai:ip:${ip}`, 120, 3600] as const,
    ]) {
      const { data: allowed } = await adminLimiter.rpc(
        "check_and_increment_rate_limit",
        { _key: key, _max: max, _window_seconds: win },
      );
      if (allowed === false) {
        return new Response(
          JSON.stringify({
            error: "Too many requests. Please slow down and try again later.",
          }),
          {
            status: 429,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
              "Retry-After": "300",
            },
          },
        );
      }
    }

    const { messages, context } = await req.json();
    const firstName =
      typeof context?.firstName === "string"
        ? context.firstName.slice(0, 40)
        : null;
    const locale = ["en", "fr", "ar"].includes(context?.locale)
      ? context.locale
      : "en";
    const personality: Personality =
      typeof context?.personality === "string" &&
      context.personality in PERSONALITIES
        ? (context.personality as Personality)
        : "companion";
    const localeLine =
      locale === "fr"
        ? "The user prefers French. Respond in French unless they switch."
        : locale === "ar"
          ? "المستخدم يفضل العربية. أجب بالعربية ما لم يغير اللغة."
          : "The user prefers English. Respond in English unless they switch.";
    const nameLine = firstName
      ? `The user's first name is "${firstName}". Use it sparingly and naturally.`
      : "";
    const dynamicSystem = [
      SYSTEM_PROMPT,
      PERSONALITIES[personality].prompt,
      "## Session context",
      localeLine,
      nameLine,
    ]
      .filter(Boolean)
      .join("\n\n");
    let body: ReadableStream<Uint8Array>;
    try {
      body = await aiStream({
        tier: "fast",
        task: "ai-assistant",
        system: dynamicSystem,
        messages,
      });
    } catch (e) {
      return aiErrorResponse(e, corsHeaders);
    }

    return new Response(body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    log.error("chat error", e);
    return new Response(JSON.stringify({ error: "An error occurred" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
