# Cyber Heist TODO

Use [the API contract](docs/API_CONTRACT.md) when building either side. Checked
items are implemented. API integration tests exercise the checked game flows;
manual browser/keyboard/mobile acceptance remains below.

## Foundation already present

- [x] FastAPI application, SQLite models, and repeatable demo seeding.
- [x] Mission list/detail, health, leaderboard, and demo progress endpoints.
- [x] React mission dashboard loads live records and reports connection failures.
- [x] Backend database/API tests.
- [x] One-command launcher: `python start.py` (Git Bash or PowerShell).

## 1. Agree on the contract and verify setup

- [x] Review the implemented endpoints and fields in `docs/API_CONTRACT.md` together.
- [x] Implement the original MVP route (1 -> 2 -> 5) and retain its unlocked Mission 5 access when upgrading existing players.
- [x] Implement the documented bearer-token authentication and validation limits.
- [ ] Verify `backend/requirements.txt` installs in a fresh environment; resolve any unavailable package names or versions.
- [ ] Run the launcher end to end; check both URLs and Ctrl+C cleanup.

## 2. Backend: authentication

- [x] Add request/response schemas for registration, login, current user, and logout (204 has no body).
- [x] Implement registration with unique username/email checks and random password salts.
- [x] Create initial mission progress when a user registers, in the same transaction.
- [x] Implement expiring, revocable bearer sessions and persistent session storage/migration.
- [x] Implement login, current-user lookup, and logout; authenticate protected routes with the session.
- [x] Replace demo HTTP Basic on progress after the frontend switches to bearer authentication.
- [x] Test duplicate registration, invalid login, expired sessions, and logout revocation.

## 3. Backend: playable game loop

- [x] Increase the difficulty of the Mission 3–5 coding puzzles. Compare two fingerprint sources, enforce conditional export approval, and validate both evidence-handling paths.
- [x] Update console guidance, solution reviews, and visible and submission-only cases for the revised puzzles.
- [x] Make the Mission 3–5 code editors grow as lines are added and shrink as lines are deleted.

Verified November 17, 2026: all items below are implemented. The backend suite
passes 33 tests, including partial-mission resume after logout/login, rejection
of client-controlled game state, player isolation, and concurrent scoring.

- [x] Enforce the agreed mission access rules on the server.
- [x] Add mission-start endpoint; allow resuming without resetting progress.
- [x] Add per-puzzle solved progress so the browser can resume after refresh.
- [x] Add answer-submission endpoint using the existing answer normalization/hash helper.
- [x] Reject client-supplied user IDs, correctness flags, scores, and completion statuses.
- [x] Save attempt, score effect, mission completion, and unlocks in one transaction.
- [x] Ensure repeated/concurrent correct submissions cannot increase total score twice.
- [x] Keep solutions, solution hashes, password hashes, and private account fields out of public responses.
- [x] Test wrong/correct/repeated answers, locked missions, missing resources, and user isolation.
- [x] Update CORS methods for POST when the mutation endpoints are added.

## 4. Frontend

Completed November 17, 2026: separate dashboard, login, registration, mission,
and leaderboard routes with a shared game lobby and interactive mission map.
Guests see a welcome screen; mission and leaderboard pages require login in the
frontend. Ten Playwright browser tests
pass across desktop and mobile using controlled API responses; screenshots were
reviewed at 1440px and 390px. Browser tests cover gameplay feedback, completion,
registration, logout, locked access, session expiry, offline retry, form labels,
keyboard skip navigation, guest route guards, map selection, and horizontal overflow.

- [x] Create a shared API client for JSON, auth headers, errors, and session expiry.
- [x] Add registration/login forms with pending, validation, and failure states.
- [x] Add session-aware navigation and logout; keep bearer tokens in memory for the proposed MVP.
- [x] Replace Begin Heist preview with login/start/resume navigation.
- [x] Build mission dashboard using mission metadata plus the player's progress.
- [x] Build mission/puzzle screens with answer submission and correct/incorrect feedback.
- [x] Refresh progress and score after successful submissions; show unlock/completion feedback.
- [x] Build leaderboard screen using the existing endpoint.
- [x] Handle loading, empty results, API failure, locked missions, and expired sessions.
- [x] Show a connection error and retry action when offline; gameplay requires the API.
- [x] Check keyboard navigation, form labels, and mobile layout.

## 5. Integration and acceptance

- [x] Register -> login -> start mission 1 -> wrong answer -> correct answers -> unlock mission 2.
- [x] Complete missions 2, 3, and 4 in order to unlock mission 5 for new players.
- [x] Refresh, log in again if needed, and verify saved puzzle/mission progress.
- [x] Verify repeat answers do not inflate leaderboard totals.
- [x] Verify a second account cannot read or modify another player's progress.
- [x] Run `python -m pytest` in `backend` and `npm run build` in `frontend` (November 16, 2026 snapshot: 26 backend tests passed).
- [x] Update README, progress notes, and contract to match the implemented behavior.

## 6. Interactive coding and learning progression (Mission 1)

- [x] Sequence lessons from guided Base64 decoding to independent domain comparison.
- [x] Let players edit Python expressions, debug failed tests, and retry with fictional evidence.
- [x] Provide learning objectives, concept explanations, starter code, and progressive hints.
- [x] Add an in-game editor and a bounded interpreter for a small Python expression subset.
- [x] Restrict the interpreter to lesson inputs and predefined functions, with source and syntax limits. Expressions have no access to files, network, processes, or player records and cannot use loops.
- [x] Show test inputs, expected and actual outputs, and syntax or evaluation errors.
- [x] Check additional cases on submission and apply scoring and unlocks on the server.
- [x] Save per-account coding drafts and associate lesson concepts with solved puzzle progress.
- [x] Show solved-lesson explanations and a mission recap, with a Reset to starter expression action.
- [x] Verify editing, failed tests, draft resume, successful submissions, and Mission 2 unlock through automated tests.

## 7. Production security

See [Production security and release checks](docs/PRODUCTION_SECURITY.md) for the deployment settings and acceptance criteria.

- [x] Define the threat model, priorities, residual risks, and release criteria.
- [x] Implement Google OpenID Connect authorization code flow with PKCE, ID token validation, state and nonce checks, and one-time session exchange. Require fresh proof of both identities for any future linking workflow.
- [x] Add salted Argon2id with upgrade on login, local breached-password screening, one-time email recovery with all-session revocation, and optional authenticator MFA with one-time backup codes.
- [x] Review token storage and shorten session expiry. Issue fresh tokens on sign-in, support individual and all-session revocation, and protect temporary sign-in cookies with Secure, HttpOnly, SameSite, and origin checks.
- [x] Audit server-side ownership, protected draft access, and server-authoritative scores and unlocks. Exercise authorization in regression tests.
- [x] Keep database inputs parameterized, requests schema-validated, and the lesson interpreter restricted to supported expressions. Return sanitized validation errors.
- [x] Render user-controlled text through React and provide a restrictive production Content Security Policy.
- [x] Review SSRF, path traversal, unsafe uploads, and open redirects in supported flows. Keep provider destinations fixed and recovery URLs tied to the configured origin.
- [x] Add production HTTPS enforcement, HSTS, security headers, trusted-host checks, and origin restrictions.
- [x] Add single-process per-IP limits, authentication concurrency limits, request size and time caps, and recovery cooldowns.
- [x] Add dependency and Git history scans to CI, patch known advisory findings, and document the deployment configuration.
- [x] Add SQLite snapshot/restore verification and redacted security events. Document secret rotation, retention, alerting, and incident handling.
- [ ] Verify Google sign-in and recovery email with real providers in HTTPS staging. Configure and exercise edge quotas, private secret storage, retention, alerts, and incident and recovery drills there. Set recurring review ownership and approve residual risks before public release.

## 8. Code console injection defenses and execution isolation

- [x] Make the allowlisted expression interpreter the only console runtime. Validate the syntax tree, exact identifier spelling, per-lesson function names, argument types, and input and output bounds on the server.
- [x] Use fictional, inert fixtures. Teach that decoded markup remains untrusted text and keep credentials, player records, and real destinations out of evaluator inputs.
- [x] Bound source size, syntax depth and node count, intermediate text and output, and evaluation time. Cap per-account requests and concurrency, reject excess work without a console queue, and release admission slots on failure.
- [x] Authorize drafts and results per account. Render console data as text and keep grading, scoring, and unlocks outside the interpreter.
- [x] Verify rejected syntax, bounded work, account isolation, interrupted cleanup, deadline rollback, and plain-text rendering in defensive tests.
- [x] Add a fail-closed execution switch and redacted security events for repeated policy rejections and evaluation failures. Verify disabling and resuming simulation in tests.
- [x] Document the console threat model and the independent review and isolation requirements that gate any future broader runtime. The current release uses simulation.

Production alert routing and the live operator drill are covered by Phase 7.
See [the console security runbook](docs/CONSOLE_SECURITY.md).

## 9. Puzzle guides and answer console

- [x] Add three progressive hints to each Mission 3 and 4 puzzle after finalizing their content.
- [x] Add tutorial-style guides with prerequisites, steps, and worked examples for all seeded puzzles and both coding lessons.
- [x] Use one guide panel with clickable terms, related concepts, and a return to the puzzle overview.
- [x] Link to GeeksforGeeks and primary references that open in new tabs.
- [x] Keep the answer console visible beside an expandable Cyber guide, preserving pending answers, code drafts, and test results.
- [x] Replace the old robot narration with Relay's readable story prologue and puzzle notes.
- [x] Verify topic navigation and that console input and test results survive opening the guide in desktop and mobile browser tests.

## 10. Demo readiness and security acceptance

### Form handling and code execution

- [x] Trace the gameplay and sign-in forms through their API and storage paths. Record validation, hashing, draft storage, and the two interpreter entry points in [Console security](docs/CONSOLE_SECURITY.md#threat-model-and-enforcement).
- [x] Verify that ordinary answers, usernames, passwords, and saved drafts are handled as data. Verify that running tests and submitting a coding answer evaluate the player's actual expression against server-provided cases using the bounded interpreter. Verify that only a passing submission can change score, progress, or unlocks.
- [x] Review the browser and API for paths that could execute or interpret ordinary form input. Check parameterized database operations, request schemas and length limits, plain-text rendering, and sanitized errors.
- [x] Reject malformed Unicode and null characters at the API form boundary. Preserve valid password punctuation. Exercise inert SQL-, JavaScript-, and markup-like values in account and answer fields and verify that account records, sessions, and scores stay consistent.

### Console demo limits

- [x] Recheck the interpreter's allowed syntax, names, functions, data types, and input/output boundaries. Verify that only fictional lesson inputs reach the interpreter and that it exposes no host files, network, process controls, secrets, or player records.
- [x] Test rejection and recovery with inert boundary cases such as unsupported syntax, malformed Unicode, nested expressions, oversized input, and markup-like text. Check that rejected work leaves scoring and other accounts' data intact and that the next valid submission succeeds.
- [x] Verify that SQL-like statements, JavaScript-like statements, and multiple bare result expressions are rejected by the lesson console, then submit a valid expression and check that it still passes.
- [x] Verify request, runtime, output, rate, and concurrency limits locally, including a 24-student admission burst. Check draft ownership, repeat submissions, and cleanup after failed or interrupted evaluation. Verify that execution can be disabled and restored locally.
- [ ] Verify classroom load, edge quotas, and alerts on the actual demo deployment. Drill disabling and restoring execution with worker restarts, assign an operator, and record any unresolved release blockers before enabling the console for students.

### Authentication and credential storage

- [x] Inspect test database records, logs, API responses, and the local frontend build for credential exposure. Verify new local passwords use salted Argon2id hashes and legacy hashes upgrade on successful sign-in.
- [x] Check username and password fields on registration and login for correct validation, parameterized access, bounded input, generic failure responses, and throttling. Verify that unusual input cannot authenticate another account.
- [x] Review Google sign-in's PKCE, state and nonce validation, token issuer and audience checks, expiry, one-time exchange, redirect restrictions, and session revocation. Exercise the sign-in and recovery paths with isolated provider fixtures.
- [x] Review storage and lifetime requirements for password-reset tokens, backup codes, session credentials, and MFA secrets. Exercise expiry, replay rejection, logout, recovery, and MFA in local regression tests.
- [ ] Verify Google sign-in and recovery mail over HTTPS with approved test accounts and real provider configuration. Confirm provider credentials are held in the deployment's secret store. Inspect staging logs, responses, and deployed assets for credential exposure.

### Demo gameplay decisions

- [x] Keep the existing hint shop and bounded lesson console for the demo. Defer timers, a separate simulated terminal, and a player-facing attempt history until after the demo. Keep existing scoring and progress records.
- [x] Verify that hints unlock and charge coins correctly, purchased hints survive refresh, and players can move between the guide, hints, and console without losing current work.

### Four automated test entry points

- [x] **Security — `backend/tests/test_demo_security.py`.** Cover authentication and form-input defenses, console rejection and resource limits, plain-text output at the API boundary, cross-account access controls, and score integrity. Use inert test inputs and assert safe responses and unchanged state on rejection.
- [x] **API and puzzles — `backend/tests/test_demo_api.py`.** Exercise application endpoints, including disabled feature responses, and use the existing provider fixture tests for enabled flows. Cover correct, wrong, unusual, and oversized submissions on every playable puzzle. Verify mission progression, scoring, and the newly playable Mission 3 and 4 fixtures.
- [x] **User experience — `frontend/tests/demo-journeys.spec.js`.** Follow two independent demo users through registration, sign-in, all playable missions, hints, guide/console switching, completion, refresh/resume, and logout. Check feedback, keyboard use, and desktop/mobile layouts against a live local API.
- [x] **Leaderboard — `backend/tests/test_demo_leaderboard.py`.** Start with an empty leaderboard. Register multiple fresh users, earn different scores via the normal gameplay endpoints, and verify ranks, ties, and private rank guidance without exposing coin totals. Confirm wrong answers, repeats, and concurrent submissions cannot inflate scores or expose private account fields.
- [x] Run all four suites with disposable databases, synthetic accounts, and isolated browser state. Fixture teardown removes temporary accounts, scores, and databases, including after failures.
- [x] Document the test commands in [README.md](README.md#running-tests). December 1, 2026 snapshot: 84 backend tests, 22 browser tests, and the frontend production build passed.
- [ ] Record a final acceptance run against the deployed demo configuration once staging is available.

## 11. Classroom launch and production review

- [x] Add a school-network allowance for a class of 60. Preserve the normal public limits, bound authentication and console concurrency, and test shared-IP registration, login, and console use against a disposable database.
- [ ] Configure the confirmed school public IP addresses in `CYBERHEIST_CLASSROOM_NETWORKS`. Rehearse 60 students through the actual HTTPS proxy, verify that the API sees the school addresses, and check peak login latency, retries, console use, and SQLite contention. Remove the allowance after the demo.
- [ ] Before open registration, verify email ownership before recovery or letting an address reserve a Google identity. Plan migration for existing accounts and reverify changed addresses. For the classroom demo, restrict entry to the class and keep recovery disabled until ownership and mail delivery are verified.
- [x] Require sign-in for the production leaderboard API and limit the response to 100 ordered entries. Keep email addresses and private account fields out of rankings.
- [ ] Confirm which student aliases may appear on the authenticated leaderboard. The private personal-rank view already works beyond the first 100 entries; consider pagination and measure query performance on representative data.
- [x] Run CI after pushes to `main` and add the desktop and mobile Playwright suite to the existing frontend, backend, dependency, and secret checks.
- [ ] Set required checks on the release branch in GitHub and confirm a green workflow run on the release commit.
- [ ] Deploy to private HTTPS staging first. Serve only the built frontend, keep the API and database private, confirm the proxy trust chain and limits, and enable only the identity features tested with approved provider credentials.
- [ ] Verify Caddy TLS and security headers, real Google sign-in and recovery mail if enabled, MFA if enabled, log redaction, backup restore, retention, alert delivery, and the console shutdown and restart drill. Assign a demo operator.
- [ ] Add versioned database migrations and rehearse them on a restored copy before the first schema upgrade. Start this deployment with a fresh production database.

## 12. Campaign challenge and console update

- [x] Make Missions 1 and 2 more challenging with defensive phishing analysis and correlated API routing evidence.
- [x] Add a text puzzle and a coding challenge to each of Missions 3 through 5, including binary permission flags.
- [x] Teach a named concept in every mission and update guides and existing hints to match.
- [x] Refresh existing catalogs while preserving progress, scores, and drafts.
- [x] Review parameter binding, evaluator limits and isolation, draft ownership, and scoring for the expanded console.
- [x] Verify the refreshed campaign and its console controls through the API and browser journeys. December 5, 2026 snapshot: 95 backend tests, 30 desktop and mobile browser tests, and the production frontend build passed.
- [x] Remove ready-to-submit answers from mission briefings. Require players to derive answers from evidence and verify that the public puzzle text omits the accepted strings.

The deployment checks for edge quotas, alerts, and the live console shutdown drill remain tracked in Sections 7, 10, and 11.

- [x] Support bounded multiline code and per-test print output in the lesson console. Verify public debug output, private-case isolation, and grading.

## 13. Honors conversion: Daily Puzzle

- [x] Give signed-in players a Daily Puzzle dashboard button that opens a dismissible popup over a blurred background. Include the puzzle, answer submission, and one optional hint. No guide or coding required.
- [x] Rotate through rules for beginner CS and cybersecurity concepts. Generate and save randomized clues and answer choices in FastAPI so everyone gets the same puzzle for the UTC day, including after a restart.
- [x] Award 5 coins on regular days or 10 on randomly selected bonus days. Using the single hint reduces the respective rewards to 2 or 5 coins.
- [x] Allow unlimited wrong answers and persist hint use and completion by account across devices. Keep solutions on the server and block replay and duplicate awards after completion.
- [x] Verify daily rollover, answer feedback, hint penalties, and account-wide completion through the normal game flow.

## Later

- [x] Make missions 3 and 4 playable, update existing catalogs, and require both before Mission 5 for new players.
- [ ] Decide whether timers, a separate simulated terminal, or attempt history are needed.
- [x] Evaluate persistent sign-in and document expiry, revocation, and CSRF protections in [Production security](docs/PRODUCTION_SECURITY.md#persistent-browser-session-evaluation).
- [ ] Implement and verify the documented same-origin browser session cookie on HTTPS staging.
- [ ] Complete deployment configuration, HTTPS, abuse controls, and production authentication before publishing.
