# Headroom compression proxy for U.Psy's AI calls, behind a token gate.
# Headroom has no authentication of its own: Caddy refuses any request
# without the X-Proxy-Token header, so the proxy is not an open relay.
FROM caddy:2.8 AS caddy

FROM python:3.13-slim
RUN pip install --no-cache-dir "headroom-ai[proxy]==0.45.0"
COPY --from=caddy /usr/bin/caddy /usr/bin/caddy
COPY Caddyfile /etc/caddy/Caddyfile
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
ENV PORT=8080 UPSTREAM_URL=https://api.groq.com/openai
EXPOSE 8080
ENTRYPOINT ["/entrypoint.sh"]
