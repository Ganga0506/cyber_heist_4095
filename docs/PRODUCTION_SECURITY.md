# Production security and release checks

## Threat model

The public browser, API, identity callback, recovery email, and lesson inputs
cross separate trust boundaries. Treat every client value as untrusted.
Protect account credentials, session and recovery tokens, private drafts,
scores, and database backups. The game exposes public usernames and scores.

| Priority | Threat | Control |
| --- | --- | --- |
| Critical | Account takeover, callback replay, credential stuffing | Argon2id, breached-password corpus, rate limits, optional TOTP, one-time recovery links, Google state/nonce and PKCE, hashed bearer sessions |
| Critical | Injection or cross-account reads and score manipulation | Strict request schemas, bound queries, per-account authorization, server-authoritative scoring, restricted lesson expressions |
| High | Cross-site scripting, request forgery, or interception | React text rendering, CSP and TLS at the proxy, strict same-origin cookie exchange, secure temporary cookies |
| High | Availability loss or data exposure | Bounded requests and concurrent authentication, restricted service identities and egress, private verified backups, dependency scans, and operational alerts |

The application rate limiter is local to each process and IP-based. Distributed
traffic and multiple instances require limits at the edge. Argon2id is currently
configured for 64 MiB, three passes, and one lane. Measure login latency and
memory use under load on the deployment host. Browser bearer tokens are
in memory and remain exposed to any script that executes in the page origin.
Mailbox or Google account compromise can also compromise the corresponding
account. Google account recovery and MFA are managed by Google. Password
accounts can enroll an authenticator, and email password recovery preserves
an enrolled factor. Authenticator codes remain susceptible to phishing, and
players need a backup code if they lose the authenticator.
Never link an existing account from an email match alone. A future linking
flow must require fresh proof of control of both accounts.

The API has no URL-fetch, file-upload, or user-supplied filesystem endpoints.
Google requests use fixed provider URLs and disable redirects. SMTP and database
destinations are controlled by operator configuration. Keep Phase 8's broader
execution approval independent of these release criteria.

## Persistent browser session evaluation

Recommend a same-origin session cookie for the browser. It lets players refresh
without signing in again and keeps the session identifier out of JavaScript.
Cookies are sent automatically, so cookie-authenticated writes need CSRF
protection. Script running in the game origin could still act as the user, so
CSP and safe rendering remain important.
[OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

- **Cookie and expiry.** After password or Google sign-in, issue a new random
  session identifier and store its digest in the existing session table. Set
  `__Host-cyberheist_session` with `Secure`, `HttpOnly`, `SameSite=Lax`,
  `Path=/`, no `Domain`, and `Max-Age=28800`. Enforce the existing eight-hour
  absolute expiry in the database. Refreshing or making requests does not
  extend it. Use a same-origin HTTPS proxy for staging and browser acceptance.
  [MDN Set-Cookie reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie)
- **Refresh and revocation.** Restore the UI session with a same-origin
  `GET /api/me` on startup. Return account and CSRF data with `Cache-Control:
  no-store` and keep the session identifier out of response bodies and logs.
  Issue a fresh identifier on sign-in and revoke any session being replaced.
  Logout revokes the current row before clearing its cookie. Logout-all and
  password reset revoke every session for that account. Preserve existing MFA
  session revocation rules. A protected request with an expired or revoked
  cookie returns 401 and clears it.
- **CSRF.** Return a random token bound to the session in the sign-in response
  and session bootstrap. Keep it in frontend memory and require it in
  `X-CSRF-Token` on every cookie-authenticated state-changing request. In
  addition, require an exact match to the configured public `Origin` on unsafe
  browser requests, including login, registration, recovery and Google session
  exchange. Reject missing or mismatched origins before changing state. Keep
  credentialed cross-origin CORS disabled. Preserve the narrowly scoped Google
  callback with its existing one-time state, PKCE and nonce checks.
  [OWASP CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- **Acceptance.** On same-origin HTTPS staging, test refresh and a new tab
  after both sign-in methods, absolute expiry, single-session and all-session
  logout, password-reset revocation, and cookie attributes. Check that a
  request from another origin or with a missing or incorrect CSRF token
  cannot buy hints, run or submit code, or change account state. Verify that
  the Google callback and handoff still work and that valid same-origin writes
  succeed.

## Deploy and verify

1. Use a fresh dedicated database path with environment variables
   `CYBERHEIST_ENV=production`, `CYBERHEIST_PUBLIC_ORIGIN=https://game.example`,
   and an explicit persistent SQLite `DATABASE_URL`. Use a distinct service
   identity with read/write access to that database directory only. Production
   refuses an existing database with development account email addresses and
   seeds only mission content.
2. Give the API read-only access to a vetted, regularly refreshed
   `CYBERHEIST_BREACHED_PASSWORD_DB`. This SQLite file must contain
   `breached_passwords(digest TEXT PRIMARY KEY)` populated with uppercase
   SHA-1 digests from the corpus. SHA-1 is used for corpus lookup only. Store
   live password verifiers with Argon2id. Production startup and registration
   fail closed when the corpus is unavailable. The Railway image builds this
   file at `/app/deploy/breached-passwords.db` from the NCSC 100k most-used
   list pinned in the Dockerfile. The plaintext list is not copied into the
   final image or stored on the game volume.
3. Configure an OAuth web client with the exact redirect URI
   `https://game.example/api/auth/google/callback`. Give the API
   `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` via secret storage and build
   React with `VITE_GOOGLE_SIGN_IN=1`. Verify a real sign-in, logout, state
   expiry, and account collision on staging. Provider verification follows
   [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect).
4. For email recovery, configure `SMTP_HOST`, `SMTP_FROM`, `SMTP_USER`, and
   `SMTP_PASSWORD` with an implicit TLS SMTP service on port 465. Build React
   with `VITE_PASSWORD_RECOVERY=1`. Test actual delivery without link tracking,
   expiry, single use, and session revocation in staging.
   For optional MFA, set `CYBERHEIST_MFA_KEYS` to a Fernet key stored in the
   secret manager and build the frontend with `VITE_MFA=1`. Verify enrollment,
   replay rejection, and backup-code use in staging. The API accepts a
   comma-separated list of keys with the active key first for staged rotation.
   Retain previous keys in protected storage until affected enrollments are
   replaced, including for retained database snapshots.
5. Build and serve the production frontend at the same origin as the API.
   `deploy/Caddyfile` listens on `:$PORT` with automatic HTTPS turned off,
   because Railway already terminates TLS. Set `CYBERHEIST_HOST` to the public
   hostname and `CYBERHEIST_WEB_ROOT` to the built frontend. Run one Uvicorn
   process on loopback behind that proxy using
   `uvicorn main:app --host 127.0.0.1 --port 8000 --proxy-headers --forwarded-allow-ips 127.0.0.1 --no-access-log`.
   Restrict API ingress to the proxy. Avoid logging callback query strings,
   request bodies, cookies, or authorization headers at every layer. Test
   redirects, certificate renewal, CSP and HSTS on the frontend, and API
   origin restrictions through the actual proxy. Configure host-wide and
   edge limits before public exposure.
6. Gate releases on backend and browser tests and passing dependency and
   history scans. Verify the production configuration and run restore and
   incident drills in staging. Record the chosen data retention policy,
   alert owners, residual risks, and approval before opening public access.

## Railway Free

Use one service built from the root `Dockerfile` on `deploy/railway`. Caddy
listens on Railway's `PORT` and proxies `/api` to the single Uvicorn process.
Mount the plan's one volume at `/data`. The game database is
`sqlite:////data/cyberheist.db`. Set:

- `CYBERHEIST_ENV=production`
- `CYBERHEIST_PUBLIC_ORIGIN=https://${{RAILWAY_PUBLIC_DOMAIN}}`
- `DATABASE_URL=sqlite:////data/cyberheist.db`
- `CYBERHEIST_BREACHED_PASSWORD_DB=/app/deploy/breached-passwords.db`

Leave Google, SMTP, and `CYBERHEIST_MFA_KEYS` unset. The image clears those
names at startup, and the frontend is built without their flags. Healthcheck
path is `/api/health`. Keep one replica so SQLite has a single writer. Free
plan limits are 0.5 GB RAM and 1 vCPU for the service, a 0.5 GB volume, and a
4 GB image. The service sleeps after several minutes without outbound traffic;
the volume keeps the database. Do not add a timer that calls out, or the
service stays awake and spends the monthly usage credit.

## Classroom launch

For a 60-player classroom, set `CYBERHEIST_CLASSROOM_NETWORKS` on the backend
to the school's confirmed public egress IPs or exact CIDRs, separated by commas,
and restart the API before rehearsal. The address must match the trusted client
address seen by Uvicorn through Caddy. If a CDN or another proxy is in front,
verify that chain before enabling the allowance. Remove the setting when the
classroom session ends. These allowances apply in production mode. Use a
single API worker for the classroom rehearsal so the measured limits apply
to the whole API process.

If the school's public IP cannot be confirmed before the demo, use private
access and stagger onboarding. Under the default shared-IP limit, start with
groups of eight new registrations per minute, including the automatic sign-in
and headroom for retries. Test the first group before opening the next.

Each configured address gets 300 authentication and 1,800 gameplay requests
per minute. Each username gets eight password sign-in attempts per minute
per configured address. Other addresses retain the 20 and 120 IP limits. The API keeps four
active authentication requests, four active console requests, and six other
active API requests per process when classroom mode is configured. Eligible
classroom requests can wait in bounded queues for up to 30 seconds.
The console's per-account safeguards still apply. Keep the edge limits and
test actual shared-network signup, login, and gameplay before students arrive.

Use private access for the classroom deployment. Leave the SMTP settings unset
and keep the recovery link disabled until users' email ownership and real
recovery delivery have been verified. Ask players to use aliases they are
comfortable sharing with the class. Production rankings require authentication
and show the first 100 entries.

## Data protection and incident response

- Keep secrets out of settings bundled into the browser. Rotate the Google
  and SMTP credentials through the provider and secret manager, then redeploy
  and verify sign-in or delivery. Restrict outbound access to approved provider
  destinations. Keep database and backup volumes encrypted and private.
- Use a private backup destination and copy a consistent snapshot with
  `python backend/snapshot.py /path/to/live.db /private/new-backup.db`.
  Restore to a fresh database path using the same command with the snapshot
  as source. The tool checks integrity and refuses to overwrite files.
  Periodically restore and verify sign-in, drafts, and scores using an
  isolated environment. Revoke all restored bearer sessions and discard
  pending Google and recovery transactions before promoting a restored copy.
- Define deletion windows for account data, backups, and logs before launch.
  Expire backups through the storage lifecycle policy, and include pending
  authentication transactions in database maintenance. Exclude player drafts
  and secrets from incident tickets.
- Route security events to restricted logging, then alert on bursts of
  rejected requests and authentication failures, missing password screening,
  or recovery delivery failures. Assign an on-call owner and test alert
  delivery. Aggregate allowed traffic and health at the edge without logging
  sensitive URLs or payloads.
- In an incident, disable the affected sign-in method or restrict service
  at the edge, revoke affected sessions, rotate exposed credentials, scope
  exposure using redacted events, restore from a verified snapshot if needed,
  and record the decision and evidence before reopening traffic.
