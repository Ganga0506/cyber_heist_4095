# One Railway service: built React app and FastAPI on the same public origin.
# Railway injects PORT and terminates HTTPS. The game database is not in this image.

FROM node:22-alpine AS frontend
WORKDIR /src
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# Same-origin /api. Do not set VITE_GOOGLE_SIGN_IN, VITE_PASSWORD_RECOVERY, or VITE_MFA.
RUN npm run build \
  && ! grep -R -F "Sign in with Google" dist \
  && ! grep -R -F "Forgot your password" dist \
  && ! grep -R -F "dev-only-nova" dist

FROM python:3.11-slim AS corpus
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /build
COPY deploy/build_breached_passwords.py /build/build_breached_passwords.py
# NCSC 100k most-used passwords via SecLists commit 3c739ce9a4d12916fad711ff0ec2dedbce0d12a1.
# The plaintext list is deleted in this stage and is not copied into the runtime image.
ARG WORDLIST_URL=https://raw.githubusercontent.com/danielmiessler/SecLists/3c739ce9a4d12916fad711ff0ec2dedbce0d12a1/Passwords/Common-Credentials/100k-most-used-passwords-NCSC.txt
ARG WORDLIST_SHA256=c2e5696882c603b76bb67a47ee970897e5a76fc4c3f5547abe3d0ca340c576e0
RUN curl -fsSL "$WORDLIST_URL" -o /tmp/common-passwords.txt \
  && echo "${WORDLIST_SHA256}  /tmp/common-passwords.txt" | sha256sum -c - \
  && python /build/build_breached_passwords.py /tmp/common-passwords.txt /out/breached-passwords.db \
  && rm /tmp/common-passwords.txt

FROM caddy:2.10.2 AS caddy

FROM python:3.11-slim AS runtime
RUN useradd --system --create-home --home-dir /home/cyberheist --shell /usr/sbin/nologin cyberheist
COPY --from=caddy /usr/bin/caddy /usr/local/bin/caddy
WORKDIR /app
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/requirements.txt
COPY backend /app/backend
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY deploy/railway-entrypoint.sh deploy/railway-start.sh /app/deploy/
COPY --from=frontend /src/dist /app/frontend/dist
COPY --from=corpus /out/breached-passwords.db /app/deploy/breached-passwords.db
RUN chmod 755 /app/deploy/railway-entrypoint.sh /app/deploy/railway-start.sh \
  && chmod 444 /app/deploy/breached-passwords.db \
  && PORT=8080 CYBERHEIST_HOST=example.up.railway.app CYBERHEIST_WEB_ROOT=/app/frontend/dist \
    caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile \
  && python -c "import sqlite3; uri='file:/app/deploy/breached-passwords.db?mode=ro'; db=sqlite3.connect(uri, uri=True); row=db.execute('select count(*) from breached_passwords').fetchone(); assert row[0] >= 1000, row"

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    MALLOC_ARENA_MAX=2 \
    CYBERHEIST_ENV=production \
    DATABASE_URL=sqlite:////data/cyberheist.db \
    CYBERHEIST_WEB_ROOT=/app/frontend/dist \
    CYBERHEIST_CONSOLE_MODE=simulation

ENTRYPOINT ["/bin/bash", "/app/deploy/railway-entrypoint.sh"]
