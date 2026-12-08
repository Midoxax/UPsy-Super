#!/bin/sh
set -eu
# An empty token would let every request through the gate.
if [ "${#PROXY_TOKEN}" -lt 32 ]; then
  echo "PROXY_TOKEN must be set (at least 32 characters)" >&2
  exit 1
fi
headroom proxy --host 127.0.0.1 --port 8787 --openai-api-url "$UPSTREAM_URL" &
exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
