# Headroom: fewer tokens on every AI call

[Headroom](https://github.com/headroomlabs-ai/headroom) (Apache-2.0) compresses
chat history, tool outputs and JSON before they reach the model: same answers,
fewer input tokens. It runs as a proxy in front of the AI provider.

## 1. U.Psy's AI features (campaign assistant)

The campaign assistant (`supabase/functions/campaign-desk`) already talks to
any OpenAI-compatible endpoint through `CAMPAIGN_AI_BASE_URL`. Point it at this
proxy and every call is compressed, then forwarded to Groq.

Headroom has no authentication of its own, so this image puts Caddy in front:
a request without the right `X-Proxy-Token` header gets `401`. The token is
removed before the request goes to Groq; the Groq key still travels in the
`Authorization` header, as before.

### Deploy the proxy

Any host that builds a Dockerfile works (Fly.io, Render, Railway, a VPS).
Build from this folder and set:

| Variable       | Value                                                    |
| -------------- | -------------------------------------------------------- |
| `PROXY_TOKEN`  | a random secret, 32+ characters (`openssl rand -hex 32`) |
| `UPSTREAM_URL` | `https://api.groq.com/openai` (the default)              |
| `PORT`         | set by most hosts; defaults to `8080`                    |

The container refuses to start without `PROXY_TOKEN`. `/health` stays open
for the host's health checks.

### Point the campaign assistant at it

Supabase dashboard → Edge Functions → Secrets:

| Secret                    | Value                           |
| ------------------------- | ------------------------------- |
| `CAMPAIGN_AI_BASE_URL`    | `https://<your-proxy-host>/v1`  |
| `CAMPAIGN_AI_MODEL`       | `openai/gpt-oss-120b`           |
| `CAMPAIGN_AI_KEY`         | your Groq API key               |
| `CAMPAIGN_AI_PROXY_TOKEN` | the same value as `PROXY_TOKEN` |

To bypass the proxy, set `CAMPAIGN_AI_BASE_URL` back to
`https://api.groq.com/openai/v1`.

## 2. Claude Code on your computer

```bash
uv tool install --python 3.13 "headroom-ai[all]"   # or: pip install "headroom-ai[all]"
headroom wrap claude                               # Claude Code through Headroom
headroom doctor                                    # check routing works
headroom dashboard                                 # live savings (proxy running)
```

`headroom deploy` sets up a persistent local proxy and configures supported
agents in one step.
