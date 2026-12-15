# Cyber Heist

## Application Name and Purpose

**Cyber Heist** is Team 5's browser-based cybersecurity puzzle game for UConn's CSE 4095 Agentic Programming course. Players investigate fictional evidence across five missions, solve answer puzzles and small coding lessons, and save their progress.

The Silent City has gone quiet and its emergency archives are sealed in a vault. Relay, the last courier on the route, guides players through its districts to discover what happened. The game uses simulated systems and does not interact with real targets.

## Main Features

- **Accounts and progress:** Players can register a new account, sign in, and resume saved missions, attempts, coding drafts, and purchased hints. The registration form signs a new player in after account creation.
- **Story and navigation:** A three-scene prologue, Relay's mission cards and puzzle notes, and a world map connect the five districts. Completion messages show when the next mission unlocks.
- **Puzzles and hints:** Text puzzles accept written answers. Coding lessons provide an in-browser expression editor with tests, server-saved drafts, and practice resubmission. Every campaign puzzle offers three sequential hints bought with wallet coins.
- **Daily Puzzle:** Signed-in players can answer one shared multiple-choice puzzle per UTC day. Its optional hint reduces the possible coin reward; daily puzzles do not change campaign progress.

New players unlock these missions in order; each contains two puzzles:

| Mission | Cybersecurity topic | Player task |
| --- | --- | --- |
| 1. THE SETUP | Encoding and phishing triage | Decode an intercepted note and check message headers against a trusted directory. |
| 2. THE PERIMETER | HTTP routing and request correlation | Trace a request and match records from two service logs. |
| 3. THE ENCRYPTION LAYER | Ciphers and integrity checks | Recover a scrambled label and check a manifest fingerprint. |
| 4. INSIDE THE SYSTEM | Binary permissions and least privilege | Read a permission mask and apply an export access policy. |
| 5. THE FINAL HEIST | Incident response and evidence correlation | Compare earlier evidence with a vault record and check an incident-response timeline. |

### Scoring and leaderboard

Accounts start with **20 wallet coins**. A campaign puzzle awards its configured points and coins only on the first correct solve; completing a mission adds a **10-coin bonus once**. Campaign hints cost coins at the price paid, while retrying an owned hint or resubmitting a solved puzzle gives no extra charge or reward. The Daily Puzzle awards coins once per day; using its hint reduces that reward rather than spending wallet coins.

The leaderboard ranks players internally by **net coins**: first-solve campaign coins plus Daily Puzzle rewards and mission bonuses minus recorded campaign hint prices, excluding the 20 starting coins. Ties break by puzzles solved, then username. Players see ranks, usernames, puzzles solved, and their own rank guidance; the leaderboard does not show coin totals or puzzle points. Wallet coins and points remain visible in personal progress.

## Technologies Used

- **Frontend:** React, JavaScript, CSS, and Vite.
- **Backend:** Python and FastAPI.
- **Database:** SQLite accessed through SQLAlchemy.
- **Testing:** pytest, Playwright, and the Vite production build.

The frontend calls FastAPI's `/api` routes. FastAPI checks answers and controls rewards and unlocks; SQLAlchemy reads and writes the SQLite database.

## Running the Application Locally

Install **Python 3.11+** and **Node.js 20 or 22+ with npm**. From the repository root, start both servers with:

```bash
python start.py
```

On Windows PowerShell, use `.\start.cmd`. The launcher creates a backend virtual environment, installs missing dependencies, and starts both servers. Open **http://localhost:5173** for the app, **http://127.0.0.1:8000/api/health** for the API health check, and **http://127.0.0.1:8000/docs** for the local API reference. Press Ctrl+C in the launcher terminal to stop the servers. Register a new account from the app's welcome screen.

To start the servers manually, run these commands from `backend` on macOS or Linux:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python seed.py
python -m uvicorn main:app --reload
```

On Windows PowerShell, activate the environment with `.\.venv\Scripts\Activate.ps1`. In a second terminal, run these commands from `frontend`:

```bash
npm install
npm run dev
```

Vite serves port 5173 and proxies `/api` to FastAPI on port 8000. If a port is already in use, stop the existing project launcher before starting another. If dependencies are missing, rerun `python start.py --install` or use the manual installation commands above.

## Sample Data

`backend/seed.py` loads the five-mission, ten-puzzle catalog. In development mode, it also adds fictional demo accounts and sample progress; production startup seeds only the catalog. The Daily Puzzle is generated when requested, not seeded. **Register your own account** to play. Running the seed again refreshes catalog content without resetting existing player records. To start over locally, stop the servers, back up `backend/cyberheist.db` outside the repository, remove the local database file, and run the launcher again.

## Known Limitations

- The campaign currently has five missions and ten puzzles. Timers, a separate simulated terminal, and a player-facing attempt history are not implemented.
- Coding lessons accept a restricted expression grammar, not general Python. They support only the lesson inputs, approved functions, local assignments, printing, and limited Boolean comparisons.
- SQLite serializes writes; classroom-scale load and database contention still need verification on the deployment host.
- Password accounts do not verify email ownership at registration. Email password recovery requires SMTP configuration and a frontend feature flag; Google sign-in also requires provider configuration.
- Bearer sessions expire after eight hours and are kept in browser memory. Refreshing the page requires signing in again. The proposed persistent browser-session cookie has not been implemented.
- The leaderboard lists at most 100 players and deliberately hides coin totals. A signed-in player still receives their own rank outside that list.

## Project Structure

```text
backend/     FastAPI routes, game rules, SQLAlchemy models, seed, pytest tests
frontend/    React pages and components, story data, Playwright tests
database/    SQL schema, seed script, schema diagram
docs/        API contract, security notes, development progress
deploy/      Example Caddy configuration
start.py     Local launcher (start.cmd on Windows)
```

## Running Tests

From `backend`, with the virtual environment active:

```bash
python -m pytest
```

From `frontend`:

```bash
npm run build
npm run test:ui
```

Backend tests use disposable SQLite databases. Playwright checks browser flows at desktop and mobile widths and starts a separate Vite server on port 5178. If Chromium is missing on macOS or Linux, run `npx playwright install chromium` from `frontend`; Windows uses installed Microsoft Edge by default.

## Documentation links

- [API contract](docs/API_CONTRACT.md)
- [Console security](docs/CONSOLE_SECURITY.md)
- [Production security and release checks](docs/PRODUCTION_SECURITY.md)
- [Development progress](docs/DEVELOPMENT_PROGRESS.md)
- [Schema diagram](database/schema_diagram.md) and [TODO list](TODO.md)

## Deployment

- Deployed app: [https://cyberheist4095-production.up.railway.app/](https://cyberheist4095-production.up.railway.app/)
- Hosting platform: **Railway**

Visitors can open the deployed app and register a new account without local setup. Deployment configuration and release checks are described in [Production security and release checks](docs/PRODUCTION_SECURITY.md).

## Team and Course

**Team 5 — CSE 4095 Agentic Programming, University of Connecticut**

- Ganga Nomika Mahesh
- Eshita Srivastava
- Sushma Karri
