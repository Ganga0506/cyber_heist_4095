# Cyber Heist

Cyber Heist is a browser-based cybersecurity puzzle game for CSE 4095 Agentic Programming at UConn. Players follow a five-mission route through a fictional city, investigate clues, write small Python expressions or submit answers, and save their progress.

The Silent City has gone quiet, and its emergency archives are sealed in a vault. Relay, the last courier on the route, guides you from district to district to find out what happened. The game uses fictional evidence and simulated systems; it does not connect to or attack real targets.

## Missions and what they teach

New players unlock these missions in order. Each has two puzzles.

| Mission | Cyber topic | What you do |
| --- | --- | --- |
| 1. THE SETUP | Encoding and phishing triage | Decode an intercepted note, then check message headers against a trusted directory. |
| 2. THE PERIMETER | HTTP routing and request correlation | Trace a request through the gate and match records from two service logs. |
| 3. THE ENCRYPTION LAYER | Ciphers and integrity checks | Recover a scrambled label, then check a manifest fingerprint against a trusted reference. |
| 4. INSIDE THE SYSTEM | Binary permissions and least privilege | Read a permission mask, then apply an export access policy. |
| 5. THE FINAL HEIST | Incident response and evidence correlation | Compare earlier evidence with a vault record, then check the order and reporting of incident-response actions. |

## Play and progress

- Create an account or use a **development-only** demo account. Mission access, puzzle attempts, coding drafts, purchased hints, and progress are saved on the server.
- Explore the world map. Relay's three-scene prologue appears once per account in that browser and can be replayed from the map. Mission cards and puzzle notes continue the story.
- Solve answer puzzles through a form. Coding lessons use an in-browser editor with **Run tests**, **Submit code**, **Save draft**, and **Reset to starter expression**. Completed puzzles allow practice resubmission without another reward.
- Every puzzle has three hints. Buy them in order with wallet coins; viewing a hint you already bought costs nothing. Completing a mission unlocks the next district and shows an unlock message. Finishing the last mission shows campaign completion.
- The guest welcome page includes a typed Relay terminal. The layout supports desktop and narrow screens and respects reduced-motion settings.

### Coins, points, and the leaderboard

Accounts start with **20 wallet coins**. The first correct solve of each puzzle awards its configured points and coins once; completing a mission adds a **10-coin bonus once**. Hint purchases subtract the price actually paid. Repeated correct submissions and repeat hint requests do not create another award or charge.

The leaderboard ranks players internally by **net coins**: first-solve puzzle coins plus mission bonuses minus recorded hint prices, excluding the 20 starting coins. Ties break by puzzles solved (more first), then username (alphabetical). It displays rank, username, and puzzles solved, **not coin totals or puzzle points**. Signed-in players also see their own rank and a server-generated message about moving up, even outside the first 100 entries. Wallet coins and puzzle points remain visible in personal progress.

## Technology and architecture

- **Frontend:** React and Vite, with hash routes, shared components, a world map, and a relative `/api` client.
- **Backend:** FastAPI routes for accounts, missions, coding lessons, hints, and rankings. The server grades answers and controls rewards and unlocks.
- **Storage:** SQLite through SQLAlchemy. The Python seed refreshes the mission catalog in place and adds fictional demo accounts in development; gameplay records stay in the database.
- **Checks:** pytest for backend behavior and Playwright for browser flows, plus a Vite production build.

```text
cyber_heist_4095/
├── start.py, start.cmd        one-command local launchers
├── backend/
│   ├── main.py, gameplay.py   API and game rules
│   ├── learning.py, console_expression.py, economy.py
│   ├── models.py, seed.py     database models and catalog
│   └── tests/                 pytest suite
├── frontend/
│   ├── src/                   pages, components, story, styles, API client
│   └── tests/                 Playwright suite
├── database/                  SQL scripts and schema diagram
├── docs/                      API, security, and progress notes
└── deploy/                    example Caddy configuration
```

**Security highlights:** New local passwords use salted Argon2id hashes; bearer sessions are stored as hashes and expire after eight hours. The server owns grading, coins, and unlocks. Coding lessons use a small validated expression grammar with no file, network, or process access. See the [API contract](docs/API_CONTRACT.md), [console security notes](docs/CONSOLE_SECURITY.md), and [production security checklist](docs/PRODUCTION_SECURITY.md) for details.

## Quick start

Install **Python 3.11+** and **Node.js 20 or 22+ with npm**. From the repository root:

```bash
python start.py
```

On Windows, use `./start.cmd` in a compatible shell or `.\start.cmd` in PowerShell. The launcher creates `backend/.venv`, installs missing dependencies, and starts the API and Vite. Open **http://localhost:5173** to play; **http://127.0.0.1:8000/api/health** checks the API, and **http://127.0.0.1:8000/docs** shows its interactive reference. Press Ctrl+C in the launcher terminal to stop both servers. After changing dependency files, run `python start.py --install`.

**Development-only demo login:** `nova.agent` / `dev-only-nova`. These fictional credentials are for local development only; never deploy the demo accounts. You can also register a new account.

### Start each server manually

From `backend` on macOS or Linux:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python seed.py
python -m uvicorn main:app --reload
```

On Windows PowerShell, activate the environment with `.\.venv\Scripts\Activate.ps1`. In another terminal, from `frontend`:

```bash
npm install
npm run dev
```

Vite serves port 5173 and proxies `/api` to the API on port 8000. Start the API first for gameplay; the frontend reports a connection error if it is unavailable.

### Reseed or reset local data

With the servers stopped, run `python seed.py` from `backend` to create missing tables and demo rows and refresh the current mission and puzzle catalog. This preserves existing accounts and gameplay records; it is **not** a progress reset.

For a completely fresh **local development** game, first back up `backend/cyberheist.db` outside the repository, then remove that file while the servers are stopped. Start the launcher or run `python seed.py` again to create a new database. This removes local accounts and progress, so keep the backup if you need either. The database file is gitignored. Use a separate `DATABASE_URL` for tests or experiments.

### Troubleshooting

- **Address already in use:** The launcher needs ports 8000 and 5173. Check for an existing Cyber Heist server before starting another copy; stop the old launcher with Ctrl+C. Leave unrelated processes alone.
- **Missing dependencies:** Check Python and Node versions, then rerun `python start.py --install`, or use the manual install commands above.
- **Playwright browser missing:** From `frontend`, run `npx playwright install chromium` on macOS/Linux. The default on Windows is installed Microsoft Edge. `PLAYWRIGHT_CHANNEL` can select another installed channel.

## Running tests

Backend tests use disposable SQLite databases, not `backend/cyberheist.db`. From `backend` with the virtual environment active:

```bash
python -m pytest
```

From `frontend`:

```bash
npm run build
npm run test:ui
```

The backend suite covers API behavior, mission progression, security boundaries, scoring, hints, and account isolation. Playwright checks desktop and 390px mobile layouts, accessibility and story flows, puzzle actions, hints, leaderboard behavior, and full demo journeys. It starts its own Vite server on port 5178 and uses temporary backend databases for live journeys. Set `DEMO_TEST_PYTHON` to the absolute path of the backend Python executable if the journeys cannot find it. To run only the live demo journeys, use `npm run test:ui -- tests/demo-journeys.spec.js`.

## Documentation

- [API contract](docs/API_CONTRACT.md) — routes, payloads, scoring, and errors.
- [Console security](docs/CONSOLE_SECURITY.md) — allowed grammar, limits, and operator drill.
- [Production security](docs/PRODUCTION_SECURITY.md) — deployment and release checks.
- [Development progress](docs/DEVELOPMENT_PROGRESS.md) — current status and historical milestones.
- [Schema diagram](database/schema_diagram.md) and [TODO list](TODO.md) — database relationships and remaining work.

## Repository and deployment

This folder is already the Git repository root; `git rev-parse --show-toplevel` shows its location on your machine. Do not run `git init` inside it. Keep `.env` files, SQLite databases, virtual environments, and `node_modules` out of commits.

For deployment planning and release verification, use [Production security and release checks](docs/PRODUCTION_SECURITY.md).

## Team and course

**Team 5 — CSE 4095 Agentic Programming, UConn**

- Ganga Nomika Mahesh
- Eshita Srivastava
- Sushma Meghana Karri
