# Cyber Heist API contract

This is the implemented local MVP contract. All endpoints below are connected
to the React interface. FastAPI `/docs` and `/openapi.json` provide the executable
request/response schemas.

## Connection and conventions

- Backend development URL: `http://127.0.0.1:8000`.
- Frontend uses relative `/api/...` URLs; Vite proxies them to the backend.
- JSON request bodies use `Content-Type: application/json`.
- IDs and points are integers; booleans are JSON booleans. Mission IDs must come
  from the API; do not assume they equal `mission_order`.
- Successful reads return 200. Current lists are unpaginated.
- Never send passwords in query strings or return passwords, password hashes,
  or solution hashes. Public puzzle details omit answers. An authenticated
  player's progress includes a reference solution and explanation only after
  that player has solved the puzzle. Registration and recovery accept an email;
  user responses omit it.

## Endpoint inventory

| Method | Path | Status | Authentication | Frontend purpose |
| --- | --- | --- | --- | --- |
| GET | `/api/health` | Current | None | Connection check |
| GET | `/api/missions` | Current | None | Mission cards |
| GET | `/api/missions/{mission_id}` | Current | Bearer | Metadata and puzzle instructions |
| GET | `/api/leaderboard` | Current | Bearer in production | Leaderboard |
| GET | `/api/me/progress` | Current | Bearer | Saved mission statuses |
| POST | `/api/auth/register` | Current | None | Create account |
| POST | `/api/auth/login` | Current | None | Create session |
| GET | `/api/me` | Current | Bearer | Identify signed-in player |
| POST | `/api/auth/logout` | Current | Bearer | Revoke session |
| POST | `/api/auth/logout-all` | Current | Bearer | Revoke every session for the current user |
| GET | `/api/auth/google/start` | Configured | None | Start Google sign-in |
| GET | `/api/auth/google/callback` | Configured | Browser-bound state | Verify Google identity |
| POST | `/api/auth/google/session` | Configured | Same-origin one-time cookie | Exchange completed sign-in for a bearer session |
| POST | `/api/auth/recovery/request` | Configured | None | Request a recovery email |
| POST | `/api/auth/recovery/complete` | Configured | One-time recovery token | Set a new password and revoke all sessions |
| GET | `/api/auth/mfa` | Current | Bearer | Read authenticator availability and enrollment status |
| POST | `/api/auth/mfa/start` | Configured | Bearer and password | Generate a temporary authenticator setup key |
| POST | `/api/auth/mfa/confirm` | Configured | Bearer and authenticator code | Confirm enrollment and return one-time backup codes |
| POST | `/api/auth/mfa/disable` | Configured | Bearer, password and code | Remove authenticator enrollment |
| POST | `/api/missions/{mission_id}/start` | Current | Bearer | Start/resume mission |
| POST | `/api/puzzles/{puzzle_id}/attempts` | Current | Bearer | Submit a text answer for a non-coding puzzle |
| POST | `/api/puzzles/{puzzle_id}/code` | Current | Bearer | Save, run, or submit coding-puzzle source |
| POST | `/api/puzzles/{puzzle_id}/hints/{number}` | Current | Bearer | Buy a numbered puzzle hint and return it with the updated balance |

Also current: `GET /` returns API name and health/docs links; `/docs` serves the
interactive reference. Separate puzzle-detail, score-update, and mission-complete
endpoints are unnecessary for this MVP: mission detail contains the puzzles and
the backend calculates scores and completion from submitted answers.

## Current response shapes

The notation below lists exact field names and types, rather than sample records.

```text
Health = { status: string, database: string }
MissionSummary = {
  id: integer, title: string, description: string, topic: string,
  mission_order: integer, is_mvp: boolean, puzzle_count: integer
}
PuzzlePublic = {
  id: integer, title: string, description: string, puzzle_type: string,
  instructions: string, points: integer, puzzle_order: integer,
  lesson: Lesson | null
}
Lesson = {
  title: string, concept: string, objective: string, explanation: string,
  starter: string, hint_count: integer, recap: string
}
MissionDetail = MissionSummary + { puzzles: PuzzlePublic[] }
LeaderboardEntry = { rank: integer, username: string, puzzles_solved: integer }
LeaderboardMe = { rank: integer, total_players: integer, rank_up_message: string }
Leaderboard = { entries: LeaderboardEntry[], me: LeaderboardMe | null }
ProgressItem = {
  mission_id: integer, title: string, mission_order: integer,
  status: "locked" | "available" | "in_progress" | "completed",
  completed_at: datetime-string | null, puzzles: PuzzleProgress[]
}
PuzzleProgress = {
  puzzle_id: integer, solved: boolean, points_earned: integer,
  draft: string | null, purchased_hints: string[], hint_prices: integer[],
  coin_reward: integer, solution: SolutionReview | null
}
SolutionReview = { answer: string, explanation: string }
PlayerProgress = {
  username: string, missions: ProgressItem[], score: integer, puzzles_solved: integer,
  coins: integer, mission_coin_reward: integer
}
```

| Read | 200 body | Details/errors |
| --- | --- | --- |
| Health | `{"status":"ok","database":"connected"}` | 503: `{"detail":"Database unavailable"}` |
| Missions | `MissionSummary[]` | Ordered by `mission_order`; empty list allowed |
| Mission detail | `MissionDetail` | Puzzles ordered by `puzzle_order`; 404: `{"detail":"Mission not found"}` |
| Leaderboard | `Leaderboard` | Up to 100 public entries; the bearer-authenticated player's `me` rank covers all players. Internal order is net coins descending, then puzzles solved descending, then username ascending. Ranks start at 1. |
| My progress | `PlayerProgress` | Ordered by mission order; 401 for missing/invalid bearer session |

Player progress scores sum each player's best correct points per puzzle. Repeated
correct attempts do not add score. Protected routes require a bearer session; HTTP Basic
is no longer accepted. CORS permits GET/POST/OPTIONS from the two local
port-5173 origins. Progress timestamps use UTC with a `Z` suffix.

## Authentication contract

An opaque bearer token expires after 8 hours. The `auth_sessions` table stores
its hash, user ID, and expiry. Logout deletes the session. The frontend keeps
the token in memory; log in again after browser refresh. Game progress remains
in SQLite. Startup creates the new table without deleting existing game data.

Send `Authorization: Bearer <access_token>` on protected requests. Missing,
expired, revoked, or invalid tokens return 401. Logout revokes the token; the
frontend clears its local session even if the request fails. `GET /api/me/progress` uses the same bearer token.

```text
UserPublic = { id: integer, username: string }
Session = {
  access_token: string, token_type: "bearer", expires_in: 28800,
  user: UserPublic
}
```

| Endpoint | Request body | Success | Expected failures |
| --- | --- | --- | --- |
| Register | `{"username":"new.agent","email":"agent@example.com","password":"example-password"}` | 201 `UserPublic`; does not log in automatically | 409 duplicate username/email; 422 invalid fields |
| Login | `{"username":"new.agent","password":"example-password"}` | 200 `Session` | 401 invalid credentials; 422 invalid fields |
| Me | None | 200 `UserPublic` | 401 |
| Logout | None | 204, no body | 401 |
| Logout all | None | 204, no body | 401 |
| Recovery request | `{"email":"agent@example.com"}` | 202 with `{"accepted":true}` | 404 if unconfigured, 422 invalid fields |
| Recovery complete | `{"token":"<one-time token>","password":"new-example-password"}` | 204, no body | 400 invalid or expired token, 404 if unconfigured, 422 invalid fields or breached password |

Validation: usernames are trimmed, case-insensitive unique, 3-32 ASCII
letters/digits/dots/underscores/hyphens; emails are trimmed, checked for a basic local@domain.tld shape, and
case-insensitive unique; passwords are 12-128 characters and are never trimmed.
Login uses the same username normalization. Account lookup checks case-insensitively; new usernames/emails are normalized
before storage. Password accounts use randomly salted Argon2id. Existing
PBKDF2 hashes upgrade on successful login.
Registration creates all mission progress rows atomically with the user.

Google sign-in and email recovery setup are described in
[Production security and release checks](PRODUCTION_SECURITY.md).
Password sign-in accepts `mfa_code` for accounts with an authenticator enrolled.
Use a fresh authenticator code or an unused backup code. Successful enrollment
or removal revokes other sessions. Email password recovery preserves MFA.

## Mission and puzzle contract

New players follow **mission orders 1 -> 2 -> 3 -> 4 -> 5**. They start with
Mission 1 available and unlock each next mission by solving every puzzle in
the current mission. Existing players with Mission 5 available, in progress, or
completed keep that access and any completion credit. Progress is reconciled
on login and progress reads. Puzzle details indicate whether a puzzle uses the coding endpoint.

Mission summaries remain public. Mission detail requires bearer auth and
returns 403 for locked missions. A player's progress is always derived
from their token, never a client-supplied user ID.

`PlayerProgress` includes `score: integer` and `puzzles_solved: integer`.
Every `ProgressItem` includes `puzzles: PuzzleProgress[]`, where:

```text
PuzzleProgress = {
  puzzle_id: integer, solved: boolean, points_earned: integer,
  draft: string | null, purchased_hints: string[], hint_prices: integer[],
  coin_reward: integer, solution: SolutionReview | null
}
```

`points_earned` is the best correct award for that puzzle, or zero. `draft` is
server-saved coding source, or null for a text puzzle or an unsaved lesson.
`purchased_hints` contains the authenticated player's unlocked hint text in
purchase order. `solution` is null until the puzzle is solved. Return all
mission statuses, but return an empty puzzle progress list for locked missions.
Progress responses use UTC RFC 3339 timestamps ending in `Z`. Mission and puzzle metadata fields retain their original names.

### Start/resume mission

`POST /api/missions/{mission_id}/start` has no body. Return 200 with the extended
`ProgressItem`. An available mission becomes `in_progress`; starting an
in-progress or completed mission returns its current progress without resetting
anything. Return 401 for invalid authentication, 403 for locked/non-MVP missions,
404 for an unknown mission, and 422 for an invalid path ID.

### Submit answer

`POST /api/puzzles/{puzzle_id}/attempts` accepts only the following body. Puzzles with a lesson use the coding endpoint below.

```json
{"answer":"the player's answer"}
```

The answer must be a string of 1-4096 characters and nonempty after trimming.
Normalize with the existing `strip().casefold()` hash helper. Require an
`in_progress` or `completed` parent mission; return 409 if an available mission
has not been started. A wrong answer is a successful request with
`is_correct: false`, not an HTTP error.

200 response shape:

```text
{
  attempt_id: integer,
  puzzle_id: integer,
  is_correct: boolean,
  already_solved: boolean,
  points_awarded: integer,
  total_score: integer,
  mission: ProgressItem,
  unlocked_mission_ids: integer[],
  coins_awarded: integer
}
```

Here `mission` is the extended progress item. `already_solved` describes the
puzzle before this attempt. `coins_awarded` includes the first-solve puzzle
coins and, when this attempt completes the mission, its one-time bonus. The
first correct submission awards the puzzle's configured points. Wrong or
repeated submissions award zero additional points and coins;
an incorrect retry never removes prior progress. `unlocked_mission_ids` lists
only missions newly unlocked by this request, otherwise `[]`.

Record the attempt and update completion/unlocks atomically. Completion happens
only when every puzzle in the mission is solved; set `completed_at` once and
preserve it on retries. A concurrent/retried correct answer must not duplicate
the effective award. Leaderboard aggregation must remain consistent with the
current best-per-puzzle scoring rule.

Expected errors: 401 unauthenticated, 403 locked/non-MVP parent mission, 404
unknown puzzle, 409 mission not started, 422 invalid answer/path/body. Reject
extra mutation fields such as `score`, `user_id`, or `is_correct` with 422.

## Errors and frontend behavior

Keep FastAPI's existing error convention for all routes:

```json
{"detail":"Human-readable error message"}
```

Validation errors use FastAPI's `{"detail":[...]}` shape with field locations and
messages. The frontend must handle both a string and an array; do not assume all
errors have the same detail type. Unexpected failures return a generic 500
without internal traces. Authentication failures use `WWW-Authenticate: Bearer`.

| Screen/action | Calls |
| --- | --- |
| Landing page | GET health; show connection errors |
| Register | POST register, then show login |
| Login | POST login, then GET me/progress |
| Dashboard | GET missions + GET me/progress |
| Open/start/resume mission | POST mission/start, then GET mission detail |
| Submit puzzle | POST puzzle/code for a puzzle with a lesson or puzzle/attempts for a text puzzle, then refresh me/progress |
| Leaderboard | GET leaderboard with bearer; refresh after solving or buying a hint; show loading and errors |
| Logout | POST logout, clear token and private UI state |

Disable duplicate submission buttons while a request is pending. On a network
failure, refresh progress before assuming an answer was not saved. On 401,
clear the session and show login; on 403, refresh progress and explain the lock.
Use backend-provided correctness, status, and scores for all gameplay decisions.

## Coordinating changes

Keep schemas, backend tests, frontend calls, this document, and TODO statuses
in sync when changing a route. Keep optional features
(timers, a separate terminal, and attempt-history APIs) outside this MVP contract
until their behavior is agreed.

## Coding lessons

Mission details include a `lesson` object for both Mission 1 puzzles and the second puzzle in Missions 3 through 5 with its title,
concept, objective, explanation, starter expression, hint count, and recap.
Authenticated puzzle progress includes a nullable `draft` and
`purchased_hints` for the signed-in player.
For solved catalog puzzles, the same progress response includes a `solution`
with a reference answer or example code and an explanation. Public mission
details omit the solution.

Send `{"action":"save|run|submit","code":"..."}` to the coding endpoint with one
action from the list and up to 512 characters of source. Start the mission first
and solve earlier puzzles in the mission. All three actions save the draft. Save returns
`{"saved":true}`. Run returns `passed`, `status`, `error`, and public test cases
with inputs, expected output, actual output or an error, and a `debug` array when the case printed text. Invalid syntax
and disallowed constructs have distinct statuses and visibly skip each test.
Submit also checks additional
cases on the server and returns the usual scoring result under `attempt`. Running
tests after completion allows practice without affecting score.

The coding endpoint has these response shapes (the private submission cases
are never returned):

```text
Save = { saved: true }
CodeCase = {
  inputs: object, expected: string | boolean, passed: boolean,
  status: "passed" | "failed" | "error" | "skipped",
  output?: string | boolean, error?: string, debug?: string[]
}
CodeReport = {
  error: string | null, status: "passed" | "failed" | "syntax_error" | "blocked",
  passed: boolean, cases: CodeCase[]
}
Run = CodeReport
Submit = CodeReport + { attempt: AttemptResponse }
```

`Submit.attempt` is present when a submission finishes evaluation, including
a failed set of tests. Save returns 200 `Save`; run and submit return 200 with
their respective shapes. Invalid actions, source, or extra fields return 422;
an unknown lesson returns 404. A locked mission or unfinished earlier coding
puzzle returns 403, and a mission not started returns 409. Console admission
limits return 429; disabled execution, a deadline, or an evaluator failure
returns 503. Protected requests return 401 for a missing or invalid session.

The interpreter accepts local assignments, standalone `print(value)` calls, and a final expression or `return` value. Existing single expressions also work. Printing alone produces a debug log and no gradeable result. Printed values from private cases stay on the server. Expressions support lesson inputs,
text and Boolean literals, equality, Boolean `and` and lesson-enabled `or`, and the predefined text
functions allowed by the lesson (`decode64`, `lower`, or `prefix8`). It evaluates the permitted syntax with fixed limits on source length
and expression size, without executing arbitrary Python.

Requests are also limited to 1,024 UTF-8 source bytes. Excess console traffic
returns 429. Disabled execution, an expired evaluation deadline, or an internal
evaluator failure returns 503 without overwriting a draft or awarding points.
The [console security runbook](CONSOLE_SECURITY.md) documents the limits and the
operator switch.

Accounts start with 20 coins. First solves award the puzzle's coin reward,
including solves already on record. Each completed MVP mission also earns a
10-coin bonus. Every campaign puzzle offers three sequential hints:

| Mission · puzzle | First-solve coins | Hint 1 | Hint 2 | Hint 3 |
| --- | ---: | ---: | ---: | ---: |
| 1 · 1 | 6 | 3 | 5 | 8 |
| 1 · 2 | 9 | 4 | 7 | 10 |
| 2 · 1 | 12 | 5 | 9 | 13 |
| 2 · 2 | 15 | 6 | 11 | 16 |
| 3 · 1 | 16 | 6 | 11 | 17 |
| 3 · 2 | 16 | 6 | 12 | 17 |
| 4 · 1 | 17 | 6 | 12 | 18 |
| 4 · 2 | 17 | 6 | 12 | 19 |
| 5 · 1 | 18 | 7 | 13 | 19 |
| 5 · 2 | 21 | 8 | 15 | 22 |

The signed-in progress response returns the wallet and each accessible puzzle's
`coin_reward`, `hint_prices`, and purchased hint text. Hint prices strictly rise
within each puzzle and never decrease at the same tier in later puzzles.
Purchase numbers start at 1. Hint purchase requests have no fields; unexpected
JSON fields return 422. Retrying a purchase returns the previously unlocked hint
at no additional cost. Previously recorded purchase prices apply.
On success, the hint endpoint returns 200
`{ hint: string, coins: integer }`, where `coins` is the updated wallet balance.
It returns 401 without a valid session, 403 for a locked mission or an
unfinished earlier coding puzzle, 404 for an unknown puzzle or hint number,
409 if the mission has not started, the previous hint is unowned, or the
wallet cannot cover the price, and 422 for invalid path IDs or unexpected
request fields. The API's request guard may return 429 under rate limits.
The server ranks by net coins: campaign and daily puzzle rewards plus completed-mission bonuses
minus the prices recorded for purchased hints, excluding the 20 starting
coins. Net coins may be zero or negative. Ties break by puzzles solved
(descending), then username. Neither net coins nor puzzle points appear in
leaderboard entries. The signed-in player's `me` is derived only from the
bearer session, including when their rank is outside the top 100. In local
development a request without a bearer gets public entries and `me: null`;
production requires authentication. Rank guidance uses the next player above
and the next accessible unsolved puzzle. A solve is recommended only when that
puzzle's reward alone guarantees passing the next player. Players with no
solves receive an invitation to solve; a solved #1 receives a stay-on-top
message.

## Daily Puzzle

Signed-in players share one generated puzzle per UTC date. The backend saves the
first generated puzzle for each date so its prompt, choices, and reward stay
consistent across accounts and restarts. Daily rewards count toward wallet and
ranking totals. Campaign progress and points are tracked separately.

| Method and path | Request body | Result |
| --- | --- | --- |
| `GET /api/daily-puzzle` | None | Today's puzzle and the signed-in account's state. |
| `POST /api/daily-puzzle/hint` | `{ day }` | Reveal the one hint and reduce the potential reward. |
| `POST /api/daily-puzzle/answer` | `{ day, choice }` | Check the zero-based choice index and award coins on the first correct submission. |

Responses include `day` (YYYY-MM-DD), `prompt`, `choices`, `bonus`, `reward`,
`hint_reward`, `hint`, `coins_awarded`, and `explanation`. The hint is `null`
until revealed. `coins_awarded` and `explanation` are `null` until completion.
POST responses also include `correct`, which is true for the submission that
first completes the puzzle. Wrong answers can be retried. A completed account's
record is returned unchanged on subsequent submissions. A stale date returns
409 so the client can fetch the new puzzle. All three routes require authentication.

Regular days offer 5 coins and bonus days offer 10. A random draw assigns bonus
days a one-in-five chance. The hint reduces those rewards to 2 and 5 coins,
respectively.
