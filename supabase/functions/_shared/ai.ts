// One door to the language model for every edge function.
//
// Claude when ANTHROPIC_API_KEY is set (the default from now on); otherwise
// the Lovable AI gateway (LOVABLE_API_KEY) the functions were first built
// on. Neither set: AiError 503, which callers turn into "not configured".
//
// Open-weight models: a call that names its `task` can be answered by any
// OpenAI-compatible endpoint (Groq, a self-hosted vLLM/Ollama, the Headroom
// proxy) set with AI_OPEN_BASE_URL + AI_OPEN_KEY [+ AI_OPEN_MODEL,
// AI_OPEN_PROXY_TOKEN]; the CAMPAIGN_AI_* secrets are used when those are
// unset. AI_OPEN_TASKS lists the tasks sent there (comma-separated); unset,
// the non-clinical OPEN_DEFAULT_TASKS go. Tasks that read patient data
// (CLINICAL_TASKS) stay on Claude unless AI_OPEN_CLINICAL=approved, to be set
// only once scripts/ai-eval shows the open model is as safe. If the open
// endpoint fails and Claude is configured, Claude answers instead.
//
// Each call names a tier. "deep" is for work a professional reads and that
// runs a few times a day (clinical briefs, session summaries, protocols):
// Fable, the most capable model, at medium effort. "fast" is for the patient
// chat and anything frequent: Opus at low effort. The tier picks the model
// and the default effort; a caller can still set `effort`.
//
//   aiText   one answer as text
//   aiJson   one answer validated against a JSON schema
//   aiStream a chat answer as OpenAI-style server-sent events
//            (`data: {"choices":[{"delta":{"content":"..."}}]}` … `data: [DONE]`),
//            the shape the app's chat client already reads.
import Anthropic from "npm:@anthropic-ai/sdk@0.133.0";

export type Tier = "deep" | "fast";
const MODELS: Record<Tier, string> = {
  deep: "claude-fable-5-2",
  fast: "claude-opus-5-5",
};
const DEFAULT_EFFORT: Record<Tier, Effort> = { deep: "medium", fast: "low" };
const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const GATEWAY_MODEL = "google/gemini-2.5-flash";

export const OPEN_DEFAULT_TASKS = [
  "academy-draft-module",
  "ops-director",
  "ops-generate-protocol",
];
export const CLINICAL_TASKS = [
  "ai-assistant",
  "journal-synthesize",
  "session-summary",
  "generate-clinical-brief",
];
const OPEN_DEFAULT_MODEL = "openai/gpt-oss-120b";

type Endpoint = {
  url: string;
  key: string;
  model: string;
  headers?: Record<string, string>;
};
const env = (name: string, legacy: string) =>
  Deno.env.get(name) || Deno.env.get(legacy) || undefined;

function openEndpoint(): Endpoint | null {
  const base = env("AI_OPEN_BASE_URL", "CAMPAIGN_AI_BASE_URL");
  const key = env("AI_OPEN_KEY", "CAMPAIGN_AI_KEY");
  if (!base || !key) return null;
  const token = env("AI_OPEN_PROXY_TOKEN", "CAMPAIGN_AI_PROXY_TOKEN");
  return {
    url: `${base.replace(/\/+$/, "")}/chat/completions`,
    key,
    model: env("AI_OPEN_MODEL", "CAMPAIGN_AI_MODEL") ?? OPEN_DEFAULT_MODEL,
    headers: token ? { "x-proxy-token": token } : undefined,
  };
}

export type Provider = "claude" | "open" | "gateway";

/** Who answers a call: the open model for a routed task, else Claude, else the gateway. */
export function providerFor(task?: string): Provider {
  if (task && openEndpoint()) {
    const listed = Deno.env.get("AI_OPEN_TASKS");
    const tasks =
      listed === undefined
        ? OPEN_DEFAULT_TASKS
        : listed.split(",").map((t) => t.trim());
    const clinicalOk = Deno.env.get("AI_OPEN_CLINICAL") === "approved";
    if (tasks.includes(task) && (clinicalOk || !CLINICAL_TASKS.includes(task)))
      return "open";
  }
  return Deno.env.get("ANTHROPIC_API_KEY") ? "claude" : "gateway";
}
// Routes a declined request to another model instead of failing it.
const FALLBACK = {
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default",
} as const;

export type ChatMessage = { role: "user" | "assistant"; content: string };
type Effort = "low" | "medium" | "high";

/** The Claude model a tier uses (what `aiModel` reports when Claude answers). */
export const modelFor = (tier: Tier) => MODELS[tier];
export const effortFor = (tier: Tier, effort?: Effort): Effort =>
  effort ?? DEFAULT_EFFORT[tier];

export class AiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** The model that answers a tier (and task), for audit columns. */
export const aiModel = (tier: Tier = "fast", task?: string) => {
  const p = providerFor(task);
  return p === "open"
    ? openEndpoint()!.model
    : p === "claude"
      ? MODELS[tier]
      : GATEWAY_MODEL;
};

export const aiConfigured = (task?: string) =>
  providerFor(task) === "open" ||
  !!(Deno.env.get("ANTHROPIC_API_KEY") || Deno.env.get("LOVABLE_API_KEY"));

function claude(): Anthropic | null {
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  return apiKey ? new Anthropic({ apiKey }) : null;
}

function gatewayKey(): string {
  const key = Deno.env.get("LOVABLE_API_KEY");
  if (!key)
    throw new AiError(
      503,
      "AI is not configured: set ANTHROPIC_API_KEY in the function secrets",
    );
  return key;
}

/** Claude needs the conversation to open with the user and alternate. */
function tidy(messages: ChatMessage[]): ChatMessage[] {
  const out: ChatMessage[] = [];
  for (const m of messages) {
    const content = String(m.content ?? "").trim();
    if (!content || (m.role !== "user" && m.role !== "assistant")) continue;
    if (!out.length && m.role === "assistant") continue;
    const last = out[out.length - 1];
    if (last?.role === m.role) last.content += `\n\n${content}`;
    else out.push({ role: m.role, content });
  }
  return out;
}

function fromApiError(e: unknown): never {
  if (e instanceof AiError) throw e;
  if (e instanceof Anthropic.RateLimitError)
    throw new AiError(429, "AI rate limit reached, try again in a moment");
  if (e instanceof Anthropic.APIError)
    throw new AiError(502, `AI error ${e.status ?? ""}`.trim());
  throw new AiError(502, "AI request failed");
}

/** Reasoning models (Qwen3, DeepSeek-R1) may prefix `<think>…</think>`. */
const visible = (text: string) =>
  text.replace(/<think>[\s\S]*?<\/think>\s*/g, "").trim();

/** POST to an OpenAI-compatible chat endpoint (the gateway or an open model). */
async function compat(
  ep: Endpoint,
  body: Record<string, unknown>,
): Promise<Response> {
  const res = await fetch(ep.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ep.key}`,
      "Content-Type": "application/json",
      ...ep.headers,
    },
    body: JSON.stringify({ model: ep.model, ...body }),
  });
  if (res.status === 429) throw new AiError(429, "AI rate limit reached");
  if (res.status === 402) throw new AiError(402, "AI credits exhausted");
  if (!res.ok) throw new AiError(502, `AI endpoint ${res.status}`);
  return res;
}

const gatewayEndpoint = (): Endpoint => ({
  url: GATEWAY,
  key: gatewayKey(),
  model: GATEWAY_MODEL,
});

/**
 * The OpenAI-compatible endpoint for a call, or null for Claude. An open-model
 * failure falls back to Claude when it is configured.
 */
async function viaCompat(
  task: string | undefined,
  body: Record<string, unknown>,
): Promise<Response | null> {
  const p = providerFor(task);
  if (p === "claude") return null;
  if (p === "gateway") return compat(gatewayEndpoint(), body);
  try {
    return await compat(openEndpoint()!, body);
  } catch (e) {
    if (!Deno.env.get("ANTHROPIC_API_KEY")) throw e;
    console.warn(
      `open model failed for ${task}, Claude answers:`,
      e instanceof Error ? e.message : e,
    );
    return null;
  }
}

export async function aiText(o: {
  tier: Tier;
  /** The calling function's name, for open-model routing. */
  task?: string;
  system: string;
  messages: ChatMessage[];
  maxTokens?: number;
  effort?: Effort;
}): Promise<string> {
  const res = await viaCompat(o.task, {
    messages: [{ role: "system", content: o.system }, ...o.messages],
    max_tokens: o.maxTokens ?? 8000,
  });
  if (res)
    return visible((await res.json()).choices?.[0]?.message?.content ?? "");
  const client = claude()!;
  try {
    const msg = await client.beta.messages.create({
      ...FALLBACK,
      model: MODELS[o.tier],
      max_tokens: o.maxTokens ?? 8000,
      output_config: { effort: effortFor(o.tier, o.effort) },
      system: o.system,
      messages: tidy(o.messages),
    } as never);
    if (msg.stop_reason === "refusal")
      throw new AiError(422, "The request was declined");
    return msg.content
      .flatMap((b) => (b.type === "text" ? [b.text] : []))
      .join("");
  } catch (e) {
    fromApiError(e);
  }
}

export async function aiJson<T>(o: {
  tier: Tier;
  /** The calling function's name, for open-model routing. */
  task?: string;
  system: string;
  messages: ChatMessage[];
  /** JSON Schema: every object needs additionalProperties: false. */
  schema: Record<string, unknown>;
  maxTokens?: number;
  effort?: Effort;
}): Promise<T> {
  let text: string;
  const res = await viaCompat(o.task, {
    messages: [
      {
        role: "system",
        content: `${o.system}\n\nAnswer with one JSON object matching this JSON Schema, and nothing else:\n${JSON.stringify(o.schema)}`,
      },
      ...o.messages,
    ],
    response_format: { type: "json_object" },
    max_tokens: o.maxTokens ?? 16000,
  });
  if (res) {
    text = visible(
      (await res.json()).choices?.[0]?.message?.content ?? "",
    ).replace(/^```(?:json)?\s*|\s*```$/g, "");
  } else {
    const client = claude()!;
    try {
      const msg = await client.beta.messages.create({
        ...FALLBACK,
        model: MODELS[o.tier],
        max_tokens: o.maxTokens ?? 16000,
        output_config: {
          effort: effortFor(o.tier, o.effort),
          format: { type: "json_schema", schema: o.schema },
        },
        system: o.system,
        messages: tidy(o.messages),
      } as never);
      if (msg.stop_reason === "refusal")
        throw new AiError(422, "The request was declined");
      if (msg.stop_reason === "max_tokens")
        throw new AiError(502, "The AI answer was cut off");
      text = msg.content
        .flatMap((b) => (b.type === "text" ? [b.text] : []))
        .join("");
    } catch (e) {
      fromApiError(e);
    }
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AiError(502, "The AI answer was not valid JSON");
  }
}

export async function aiStream(o: {
  tier: Tier;
  /** The calling function's name, for open-model routing. */
  task?: string;
  system: string;
  messages: ChatMessage[];
  maxTokens?: number;
  effort?: Effort;
}): Promise<ReadableStream<Uint8Array>> {
  const res = await viaCompat(o.task, {
    messages: [{ role: "system", content: o.system }, ...o.messages],
    max_tokens: o.maxTokens ?? 8000,
    stream: true,
  });
  if (res) return res.body!;
  const client = claude()!;
  const enc = new TextEncoder();
  const sse = (data: string) => enc.encode(`data: ${data}\n\n`);
  const stream = client.beta.messages.stream({
    ...FALLBACK,
    model: MODELS[o.tier],
    max_tokens: o.maxTokens ?? 8000,
    output_config: { effort: effortFor(o.tier, o.effort) },
    system: o.system,
    messages: tidy(o.messages),
  } as never);
  return new ReadableStream({
    async start(controller) {
      try {
        for await (const ev of stream) {
          if (
            ev.type === "content_block_delta" &&
            ev.delta.type === "text_delta"
          )
            controller.enqueue(
              sse(
                JSON.stringify({
                  choices: [{ delta: { content: ev.delta.text } }],
                }),
              ),
            );
        }
      } catch (e) {
        console.error("aiStream:", e instanceof Error ? e.message : e);
      }
      controller.enqueue(sse("[DONE]"));
      controller.close();
    },
    cancel() {
      stream.abort();
    },
  });
}

/** JSON error response for an AiError (or anything else). */
export function aiErrorResponse(
  e: unknown,
  headers: Record<string, string>,
): Response {
  const status = e instanceof AiError ? e.status : 500;
  const message = e instanceof Error ? e.message : "AI error";
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}
