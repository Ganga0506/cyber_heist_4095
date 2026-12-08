#!/bin/bash
# Prepare the Railway container, then drop privileges and start Caddy.
set -euo pipefail

if [ "$(id -u)" = 0 ]; then
  if [ ! -d /data ] || [ ! -w /data ]; then
    echo "Mount the Railway volume at /data before starting." >&2
    exit 1
  fi
  chown -R cyberheist:cyberheist /data
  chmod 700 /data
  exec setpriv --reuid=cyberheist --regid=cyberheist --init-groups --inh-caps=-all \
    /bin/bash /app/deploy/railway-entrypoint.sh
fi

export CYBERHEIST_BREACHED_PASSWORD_DB="${CYBERHEIST_BREACHED_PASSWORD_DB:-/app/deploy/breached-passwords.db}"

if [ "${CYBERHEIST_ENV:-}" != "production" ]; then
  echo "CYBERHEIST_ENV must be production." >&2
  exit 1
fi
if [ "${DATABASE_URL:-}" != "sqlite:////data/cyberheist.db" ]; then
  echo "DATABASE_URL must be sqlite:////data/cyberheist.db" >&2
  exit 1
fi
if [ "${CYBERHEIST_BREACHED_PASSWORD_DB:-}" != "/app/deploy/breached-passwords.db" ]; then
  echo "CYBERHEIST_BREACHED_PASSWORD_DB must be /app/deploy/breached-passwords.db" >&2
  exit 1
fi
if [ -z "${PORT:-}" ]; then
  echo "PORT is required." >&2
  exit 1
fi
if [ ! -w /data ]; then
  echo "The service user cannot write /data." >&2
  exit 1
fi

# This launch is password accounts only. Ignore dashboard values for the
# optional providers so they cannot turn on without a new image.
unset GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET \
  SMTP_HOST SMTP_FROM SMTP_USER SMTP_PASSWORD \
  CYBERHEIST_MFA_KEYS \
  VITE_GOOGLE_SIGN_IN VITE_PASSWORD_RECOVERY VITE_MFA VITE_API_BASE

if [ -z "${CYBERHEIST_PUBLIC_ORIGIN:-}" ]; then
  if [ -z "${RAILWAY_PUBLIC_DOMAIN:-}" ]; then
    echo "Generate a Railway public domain before production can start." >&2
    exit 1
  fi
  domain="${RAILWAY_PUBLIC_DOMAIN#https://}"
  domain="${domain#http://}"
  export CYBERHEIST_PUBLIC_ORIGIN="https://${domain}"
fi

cd /app/backend
python - <<'PY'
from pathlib import Path
from urllib.parse import urlsplit

from google_signin import public_origin

try:
    origin = public_origin()
except ValueError as exc:
    raise SystemExit(str(exc))
host = urlsplit(origin).hostname
if not host:
    raise SystemExit("CYBERHEIST_PUBLIC_ORIGIN must be a bare HTTPS origin")
Path("/tmp/cyberheist-origin").write_text(f"{origin}\n{host}\n", encoding="utf-8")
PY
CYBERHEIST_PUBLIC_ORIGIN="$(sed -n '1p' /tmp/cyberheist-origin)"
CYBERHEIST_HOST="$(sed -n '2p' /tmp/cyberheist-origin)"
rm -f /tmp/cyberheist-origin
export CYBERHEIST_PUBLIC_ORIGIN CYBERHEIST_HOST

python -c '
import os
import sqlite3
from pathlib import Path

path = Path(os.environ["CYBERHEIST_BREACHED_PASSWORD_DB"])
uri = path.resolve().as_uri() + "?mode=ro"
with sqlite3.connect(uri, uri=True) as db:
    schema = db.execute(
        "SELECT sql FROM sqlite_master WHERE name = ?",
        ("breached_passwords",),
    ).fetchone()
    if schema is None or schema[0] != "CREATE TABLE breached_passwords (digest TEXT PRIMARY KEY)":
        raise SystemExit("breached-password corpus schema is invalid")
    count = db.execute("SELECT COUNT(*) FROM breached_passwords").fetchone()[0]
    if count < 1000:
        raise SystemExit("breached-password corpus is too small")
print(f"password corpus digests={count}", flush=True)
'

echo "Google sign-in, email recovery, and MFA are off."
echo "Public host: ${CYBERHEIST_HOST}"
exec /bin/bash /app/deploy/railway-start.sh
