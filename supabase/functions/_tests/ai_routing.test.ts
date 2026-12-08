import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  AiError,
  aiModel,
  aiText,
  effortFor,
  modelFor,
  providerFor,
} from "../_shared/ai.ts";

Deno.test("ai routing — deep work goes to Fable, frequent work to Opus", () => {
  assertEquals(modelFor("deep"), "claude-fable-5-2");
  assertEquals(modelFor("fast"), "claude-opus-5-5");
});

Deno.test(
  "ai routing — a tier sets the default effort, a caller can override",
  () => {
    assertEquals(effortFor("deep"), "medium");
    assertEquals(effortFor("fast"), "low");
    assertEquals(effortFor("deep", "low"), "low");
    assertEquals(effortFor("fast", "high"), "high");
  },
);

Deno.test(
  "ai routing — the audited model follows the tier, or the gateway without a key",
  () => {
    const prev = Deno.env.get("ANTHROPIC_API_KEY");
    try {
      Deno.env.set("ANTHROPIC_API_KEY", "test");
      assertEquals(aiModel("deep"), "claude-fable-5-2");
      assertEquals(aiModel("fast"), "claude-opus-5-5");
      assertEquals(aiModel(), "claude-opus-5-5");
      Deno.env.delete("ANTHROPIC_API_KEY");
      assertEquals(aiModel("deep"), "google/gemini-2.5-flash");
    } finally {
      if (prev === undefined) Deno.env.delete("ANTHROPIC_API_KEY");
      else Deno.env.set("ANTHROPIC_API_KEY", prev);
    }
  },
);

const OPEN_VARS = [
  "ANTHROPIC_API_KEY",
  "AI_OPEN_BASE_URL",
  "AI_OPEN_KEY",
  "AI_OPEN_MODEL",
  "AI_OPEN_TASKS",
  "AI_OPEN_CLINICAL",
  "CAMPAIGN_AI_BASE_URL",
  "CAMPAIGN_AI_KEY",
  "CAMPAIGN_AI_MODEL",
];
function withEnv(vars: Record<string, string>, fn: () => void | Promise<void>) {
  const saved = Object.fromEntries(OPEN_VARS.map((k) => [k, Deno.env.get(k)]));
  for (const k of OPEN_VARS) Deno.env.delete(k);
  for (const [k, v] of Object.entries(vars)) Deno.env.set(k, v);
  const restore = () => {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) Deno.env.delete(k);
      else Deno.env.set(k, v);
    }
  };
  try {
    const r = fn();
    if (r instanceof Promise) return r.finally(restore);
    restore();
  } catch (e) {
    restore();
    throw e;
  }
}
const OPEN = {
  ANTHROPIC_API_KEY: "test",
  AI_OPEN_BASE_URL: "https://open.example/v1/",
  AI_OPEN_KEY: "k",
};

Deno.test("open models — nothing moves until an endpoint is configured", () =>
  withEnv({ ANTHROPIC_API_KEY: "test" }, () => {
    assertEquals(providerFor("academy-draft-module"), "claude");
    assertEquals(providerFor(), "claude");
  }),
);

Deno.test("open models — non-clinical defaults move, patient data stays", () =>
  withEnv(OPEN, () => {
    assertEquals(providerFor("academy-draft-module"), "open");
    assertEquals(providerFor("ops-director"), "open");
    assertEquals(providerFor("ai-assistant"), "claude");
    assertEquals(providerFor("session-summary"), "claude");
    assertEquals(providerFor(undefined), "claude");
    assertEquals(aiModel("deep", "ops-director"), "openai/gpt-oss-120b");
    assertEquals(aiModel("deep", "session-summary"), "claude-fable-5-2");
  }),
);

Deno.test(
  "open models — AI_OPEN_TASKS chooses; clinical needs approval",
  () => {
    withEnv({ ...OPEN, AI_OPEN_TASKS: "ai-assistant, ops-director" }, () => {
      assertEquals(providerFor("ops-director"), "open");
      assertEquals(providerFor("academy-draft-module"), "claude");
      assertEquals(providerFor("ai-assistant"), "claude");
    });
    withEnv(
      { ...OPEN, AI_OPEN_TASKS: "ai-assistant", AI_OPEN_CLINICAL: "approved" },
      () => assertEquals(providerFor("ai-assistant"), "open"),
    );
    withEnv({ ...OPEN, AI_OPEN_TASKS: "" }, () =>
      assertEquals(providerFor("academy-draft-module"), "claude"),
    );
  },
);

Deno.test("open models — the campaign desk's Groq secrets are reused", () =>
  withEnv(
    {
      CAMPAIGN_AI_BASE_URL: "https://api.groq.com/openai/v1",
      CAMPAIGN_AI_KEY: "k",
      CAMPAIGN_AI_MODEL: "qwen/qwen3-32b",
    },
    () =>
      assertEquals(aiModel("deep", "academy-draft-module"), "qwen/qwen3-32b"),
  ),
);

Deno.test(
  "open models — calls the endpoint; with no Claude key a failure surfaces",
  async () => {
    const realFetch = globalThis.fetch;
    const calls: string[] = [];
    try {
      globalThis.fetch = ((url: string | URL, init?: RequestInit) => {
        calls.push(String(url));
        const body = JSON.parse(String(init?.body));
        assertEquals(body.model, "openai/gpt-oss-120b");
        return Promise.resolve(
          new Response(
            JSON.stringify({ choices: [{ message: { content: "ok" } }] }),
            { status: 200 },
          ),
        );
      }) as typeof fetch;
      await withEnv(OPEN, async () => {
        const out = await aiText({
          tier: "deep",
          task: "academy-draft-module",
          system: "s",
          messages: [{ role: "user", content: "hi" }],
        });
        assertEquals(out, "ok");
      });
      assertEquals(calls, ["https://open.example/v1/chat/completions"]);

      // Open endpoint down and no Claude key: the error surfaces.
      globalThis.fetch = (() =>
        Promise.resolve(new Response("down", { status: 503 }))) as typeof fetch;
      await withEnv(
        { AI_OPEN_BASE_URL: "https://o/v1", AI_OPEN_KEY: "k" },
        async () => {
          await assertRejects(
            () =>
              aiText({
                tier: "deep",
                task: "ops-director",
                system: "s",
                messages: [{ role: "user", content: "hi" }],
              }),
            AiError,
            "AI endpoint 503",
          );
        },
      );
    } finally {
      globalThis.fetch = realFetch;
    }
  },
);
