#!/bin/bash
# One Uvicorn process on loopback, then Caddy on Railway's PORT.
set -euo pipefail

cd /app/backend
export XDG_DATA_HOME=/tmp/caddy-data
export XDG_CONFIG_HOME=/tmp/caddy-config
mkdir -p "$XDG_DATA_HOME" "$XDG_CONFIG_HOME"

python -m uvicorn main:app \
  --host 127.0.0.1 \
  --port 8000 \
  --proxy-headers \
  --forwarded-allow-ips 127.0.0.1 \
  --no-access-log &
api_pid=$!

stopping=0
stop_children() {
  if [ "$stopping" = 1 ]; then
    return
  fi
  stopping=1
  kill -TERM "${api_pid:-}" "${caddy_pid:-}" 2>/dev/null || true
  wait "${api_pid:-}" "${caddy_pid:-}" 2>/dev/null || true
}
trap 'stop_children' EXIT
trap 'stop_children; exit 0' TERM INT

ready=0
for _ in $(seq 1 120); do
  if python -c '
import os
import sys
import urllib.request

request = urllib.request.Request(
    "http://127.0.0.1:8000/api/health",
    headers={
        "Host": os.environ["CYBERHEIST_HOST"],
        "X-Forwarded-Proto": "https",
    },
)
try:
    with urllib.request.urlopen(request, timeout=2) as response:
        sys.exit(0 if response.status == 200 else 1)
except Exception:
    sys.exit(1)
'; then
    ready=1
    break
  fi
  if ! kill -0 "$api_pid" 2>/dev/null; then
    echo "API exited during startup." >&2
    exit 1
  fi
  sleep 1
done

if [ "$ready" != 1 ]; then
  echo "API did not become ready." >&2
  exit 1
fi

caddy run --config /etc/caddy/Caddyfile --adapter caddyfile &
caddy_pid=$!

set +e
wait -n "$api_pid" "$caddy_pid"
status=$?
set -e
exit "$status"
