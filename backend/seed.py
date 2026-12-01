"""Create the Cyber Heist tables and insert fictional demo records.

Running this file twice does not duplicate rows. The built-in catalog is refreshed
in place so progress and attempts keep their puzzle IDs. Demo passwords are
development-only. See README.md.

The plaintext puzzle answers below are used only to compute solution_hash.
They are not written to the database.
"""

from datetime import datetime

from sqlalchemy.orm import Session

from database import Base, SessionLocal, get_engine
from models import Mission, Puzzle, PuzzleAttempt, User, UserProgress
from security import hash_password, hash_solution

CATALOG_TIME = datetime(2026, 2, 1, 8, 0, 0)

# Development-only passwords. They are hashed before insert.
DEMO_USERS = [
    {
        "id": 1,
        "username": "nova.agent",
        "email": "nova.agent@example.com",
        "password": "dev-only-nova",
        "created_at": datetime(2026, 2, 1, 9, 0, 0),
    },
    {
        "id": 2,
        "username": "pixel.fox",
        "email": "pixel.fox@example.com",
        "password": "dev-only-pixel",
        "created_at": datetime(2026, 2, 1, 9, 15, 0),
    },
    {
        "id": 3,
        "username": "cipher.owl",
        "email": "cipher.owl@example.com",
        "password": "dev-only-cipher",
        "created_at": datetime(2026, 2, 1, 9, 30, 0),
    },
    {
        "id": 4,
        "username": "byte.lynx",
        "email": "byte.lynx@example.com",
        "password": "dev-only-byte",
        "created_at": datetime(2026, 2, 1, 9, 45, 0),
    },
    {
        "id": 5,
        "username": "glitch.moth",
        "email": "glitch.moth@example.com",
        "password": "dev-only-glitch",
        "created_at": datetime(2026, 2, 1, 10, 0, 0),
    },
]

# Hash once at import so repeated seeds and tests stay fast.
for _demo_user in DEMO_USERS:
    _demo_user["password_hash"] = hash_password(
        _demo_user["password"],
        salt=f"devsalt-{_demo_user['username']}",
    )

DEMO_MISSIONS = [
    {
        "id": 1,
        "title": "THE SETUP",
        "description": (
            "Investigate fictional leaked files and hidden clues to locate "
            "the first access point. This mission introduces encoding and "
            "digital forensics."
        ),
        "topic": "Encoding and Digital Forensics",
        "mission_order": 1,
        "is_mvp": True,
    },
    {
        "id": 2,
        "title": "THE PERIMETER",
        "description": (
            "Follow HTTP redirects and reconstruct a login sequence from sample logs."
        ),
        "topic": "Networking and HTTP",
        "mission_order": 2,
        "is_mvp": True,
    },
    {
        "id": 3,
        "title": "THE ENCRYPTION LAYER",
        "description": (
            "Reverse a letter shift and compare fingerprints to identify a file."
        ),
        "topic": "Cryptography and Hashing",
        "mission_order": 3,
        "is_mvp": True,
    },
    {
        "id": 4,
        "title": "INSIDE THE SYSTEM",
        "description": (
            "Apply an entry policy and choose the narrowest role for a task."
        ),
        "topic": "Access Control and Least Privilege",
        "mission_order": 4,
        "is_mvp": True,
    },
    {
        "id": 5,
        "title": "THE FINAL HEIST",
        "description": (
            "Combine cipher and HTTP clues to trace a vault route, then build a response timeline."
        ),
        "topic": "Integrated Cybersecurity Challenges",
        "mission_order": 5,
        "is_mvp": True,
    },
]

# answer is hashing input only. It is removed before the row is saved.
DEMO_PUZZLES = [
    {
        "id": 1,
        "mission_id": 1,
        "title": "Signal Spool",
        "description": "Decode a recovered label from three five-bit groups.",
        "puzzle_type": "encoding",
        "instructions": """A label maker numbered the alphabet A=1 through Z=26 and stored each number as five bits.
Bit weights from left to right: 16  8  4  2  1

10011   01011   11001

Decode the label and submit the three letters together.""",
        "answer": "SKY",
        "points": 100,
        "puzzle_order": 1,
    },
    {
        "id": 2,
        "mission_id": 1,
        "title": "Mailbox Triage",
        "description": "Compare sender details with a trusted directory.",
        "puzzle_type": "forensics",
        "instructions": """The trusted directory lists two sender domains: relay.example and alerts.example.
A suspicious message uses a sender domain outside the directory and asks for a sign-in code.

J7 | ops@RELAY.EXAMPLE    | Send your one-time code.
K4 | ops@relay.example    | The weekly schedule is ready.
L2 | ops@re1ay.example    | Send your one-time code.
M8 | ops@alerts.example   | Send your one-time code.
N5 | ops@alerts-example.net | The weekly schedule is ready.

Which message meets both criteria? Submit its ID.""",
        "answer": "L2",
        "points": 80,
        "puzzle_order": 2,
    },
    {
        "id": 3,
        "mission_id": 2,
        "title": "Follow the Redirects",
        "description": "Trace a route using HTTP response headers.",
        "puzzle_type": "http",
        "instructions": """Start at /lobby. For each 302 response, follow its Location header to the next path.
When a response returns 200, submit its X-Trace value.

Path       Status   Headers
/archive   200      X-Trace: V5
/relay     302      Location: /observatory, X-Trace: R2
/lobby     302      Location: /relay, X-Trace: P4
/observatory 200    X-Trace: T9
/backup    200      X-Trace: B6""",
        "answer": "T9",
        "points": 100,
        "puzzle_order": 1,
    },
    {
        "id": 4,
        "mission_id": 2,
        "title": "Two Strikes",
        "description": "Reconstruct a sequence from a short access log.",
        "puzzle_type": "networking",
        "instructions": """Find the first successful login that comes after two failed logins from the same device in this log.
The device IDs identify sources. Only POST /login entries count.

09:10  D4  POST /login  401
09:11  J6  POST /login  401
09:12  B7  POST /login  401
09:13  D4  GET  /status 200
09:14  J6  POST /login  200
09:15  B7  POST /login  401
09:16  D4  POST /login  401
09:17  D4  POST /login  200
09:18  B7  POST /login  200

Submit the device ID.""",
        "answer": "D4",
        "points": 90,
        "puzzle_order": 2,
    },
    {
        "id": 5,
        "mission_id": 3,
        "title": "Caesar Shift",
        "description": "Reverse a three-letter Caesar shift.",
        "puzzle_type": "cryptography",
        "instructions": """The ciphertext FDHVDU was shifted forward by 3 letters.
Submit the original word.

ABCDEFGHIJKLMNOPQRSTUVWXYZ""",
        "answer": "CAESAR",
        "points": 100,
        "puzzle_order": 1,
    },
    {
        "id": 6,
        "mission_id": 3,
        "title": "Fingerprint Match",
        "description": "Identify an unchanged file using recorded digest fragments.",
        "puzzle_type": "hashing",
        "instructions": """The first and last four characters of the trusted SHA-256 digest were saved on separate cards.

Start: e6f0
End:   9c12

Tag   Start  End
PINE  e6f0   9c21
MOSS  e60f   9c12
FERN  e6f0   9c12
REED  e6f0   c912

Which file matches both recorded fragments? Submit its tag.""",
        "answer": "FERN",
        "points": 120,
        "puzzle_order": 2,
    },
    {
        "id": 7,
        "mission_id": 4,
        "title": "The Entry Check",
        "description": "Apply a plain-language access rule to a badge roster.",
        "puzzle_type": "access-control",
        "instructions": """The archive admits a badge only when it is active AND either its holder is a custodian or it is before 18:00 and the holder is a researcher. Visitors cannot enter. It is 18:10.

Badge  State      Holder
H6     active     researcher
Q2     inactive   custodian
W5     active     visitor
C9     active     custodian

Which badge gets in? Submit its ID.""",
        "answer": "C9",
        "points": 100,
        "puzzle_order": 1,
    },
    {
        "id": 8,
        "mission_id": 4,
        "title": "Minimum Clearance",
        "description": "Pick the least-privileged role for a specific task.",
        "puzzle_type": "access-control",
        "instructions": """A responder must read logs and export a report. They should receive the fewest permissions that let them do both tasks.

Relay  | read logs, export reports, edit alerts
Scout  | read logs
Beacon | read logs, export reports, manage users
Scribe | read logs, export reports
Signal | export reports, edit alerts

Submit the role name.""",
        "answer": "SCRIBE",
        "points": 90,
        "puzzle_order": 2,
    },
    {
        "id": 9,
        "mission_id": 5,
        "title": "Vault Route",
        "description": "Combine a letter shift with a routing rule.",
        "puzzle_type": "integrated",
        "instructions": """The vault route starts with an encrypted tag: HDVW.
Its letters were shifted forward by 3. Recover the original tag, then find the route for that tag with a 200 response.
Submit the route ID.

Route  Tag    Status
V2     EAST   302
K8     WEST   200
N3     EAST   200
L7     WEST   401

ABCDEFGHIJKLMNOPQRSTUVWXYZ""",
        "answer": "N3",
        "points": 150,
        "puzzle_order": 1,
    },
    {
        "id": 10,
        "mission_id": 5,
        "title": "Containment Clock",
        "description": "Build a response timeline from actions and dependencies.",
        "puzzle_type": "integrated",
        "instructions": """At 14:00 an alert flags a fictional lab workstation. Order the four response cards by when their actions first start.

V | Verify restoration. Start after evidence capture is complete.
I | Isolate the workstation. Start once the initial report is sent.
R | Send the initial report. Start as soon as the alert arrives.
E | Capture evidence. Start after the workstation is isolated.

Submit the four card letters together in order.""",
        "answer": "RIEV",
        "points": 150,
        "puzzle_order": 2,
    },
]

# user_id, puzzle_id, is_correct, points_earned, attempted_at
# nova solves puzzle 1 twice so the leaderboard can show that repeats do not stack.
DEMO_ATTEMPTS = [
    (1, 1, True, 100, datetime(2026, 3, 1, 10, 0, 0)),
    (1, 1, True, 100, datetime(2026, 3, 1, 10, 5, 0)),
    (1, 2, True, 80, datetime(2026, 3, 1, 10, 10, 0)),
    (1, 3, False, 0, datetime(2026, 3, 1, 11, 0, 0)),
    (1, 3, True, 100, datetime(2026, 3, 1, 11, 6, 0)),
    (2, 1, True, 100, datetime(2026, 3, 2, 9, 0, 0)),
    (2, 2, True, 80, datetime(2026, 3, 2, 9, 20, 0)),
    (2, 3, True, 100, datetime(2026, 3, 2, 10, 0, 0)),
    (2, 4, True, 90, datetime(2026, 3, 2, 10, 30, 0)),
    (3, 1, False, 0, datetime(2026, 3, 3, 12, 0, 0)),
    (4, 1, False, 0, datetime(2026, 3, 4, 15, 0, 0)),
    (4, 2, False, 0, datetime(2026, 3, 4, 15, 12, 0)),
    (5, 1, True, 100, datetime(2026, 3, 5, 8, 0, 0)),
    (5, 2, True, 80, datetime(2026, 3, 5, 8, 25, 0)),
    (5, 3, True, 100, datetime(2026, 3, 5, 8, 40, 0)),
    (5, 9, True, 150, datetime(2026, 3, 5, 9, 10, 0)),
]

# Sample snapshots: pixel.fox is on the full route, and glitch.moth
# retains their Mission 5 access from the original route.
DEMO_PROGRESS = [
    (1, 1, "completed", datetime(2026, 3, 1, 10, 10, 0)),
    (1, 2, "in_progress", None),
    (1, 3, "locked", None),
    (1, 4, "locked", None),
    (1, 5, "locked", None),
    (2, 1, "completed", datetime(2026, 3, 2, 9, 20, 0)),
    (2, 2, "completed", datetime(2026, 3, 2, 10, 30, 0)),
    (2, 3, "available", None),
    (2, 4, "locked", None),
    (2, 5, "locked", None),
    (3, 1, "available", None),
    (3, 2, "locked", None),
    (3, 3, "locked", None),
    (3, 4, "locked", None),
    (3, 5, "locked", None),
    (4, 1, "in_progress", None),
    (4, 2, "locked", None),
    (4, 3, "locked", None),
    (4, 4, "locked", None),
    (4, 5, "locked", None),
    (5, 1, "completed", datetime(2026, 3, 5, 8, 25, 0)),
    (5, 2, "completed", datetime(2026, 3, 5, 8, 40, 0)),
    (5, 3, "locked", None),
    (5, 4, "locked", None),
    (5, 5, "in_progress", None),
]


def _stamp(value: datetime) -> str:
    return value.strftime("%Y-%m-%d %H:%M:%S")


def _quote(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def init_db() -> None:
    """Create any missing tables. Does not insert demo rows."""
    get_engine()
    Base.metadata.create_all(bind=get_engine())


def seed(session: Session, *, demo: bool = True) -> None:
    """Insert the mission catalog and optionally the local demo accounts."""
    for row in DEMO_USERS if demo else ():
        exists = session.query(User).filter_by(username=row["username"]).one_or_none()
        if exists is None:
            session.add(
                User(
                    id=row["id"],
                    username=row["username"],
                    email=row["email"],
                    password_hash=row["password_hash"],
                    created_at=row["created_at"],
                )
            )
    session.flush()

    for row in DEMO_MISSIONS:
        exists = (
            session.query(Mission)
            .filter_by(mission_order=row["mission_order"])
            .one_or_none()
        )
        if exists is None:
            session.add(
                Mission(
                    id=row["id"],
                    title=row["title"],
                    description=row["description"],
                    topic=row["topic"],
                    mission_order=row["mission_order"],
                    is_mvp=row["is_mvp"],
                    created_at=CATALOG_TIME,
                )
            )
        elif exists.id == row["id"] and exists.title == row["title"]:
            exists.is_mvp = row["is_mvp"]
            exists.description = row["description"]
            exists.topic = row["topic"]
    session.flush()

    for row in DEMO_PUZZLES:
        exists = (
            session.query(Puzzle)
            .filter_by(mission_id=row["mission_id"], puzzle_order=row["puzzle_order"])
            .one_or_none()
        )
        if exists is None:
            session.add(
                Puzzle(
                    id=row["id"],
                    mission_id=row["mission_id"],
                    title=row["title"],
                    description=row["description"],
                    puzzle_type=row["puzzle_type"],
                    instructions=row["instructions"],
                    solution_hash=hash_solution(row["answer"]),
                    points=row["points"],
                    puzzle_order=row["puzzle_order"],
                )
            )
        elif exists.id == row["id"] and exists.title.startswith("Demo: "):
            exists.title = row["title"]
            exists.description = row["description"]
            exists.puzzle_type = row["puzzle_type"]
            exists.instructions = row["instructions"]
            exists.solution_hash = hash_solution(row["answer"])
    session.flush()

    for user_id, mission_id, status, completed_at in DEMO_PROGRESS if demo else ():
        exists = (
            session.query(UserProgress)
            .filter_by(user_id=user_id, mission_id=mission_id)
            .one_or_none()
        )
        if exists is None:
            session.add(
                UserProgress(
                    user_id=user_id,
                    mission_id=mission_id,
                    status=status,
                    completed_at=completed_at,
                )
            )
    session.flush()

    for user_id, puzzle_id, is_correct, points_earned, attempted_at in DEMO_ATTEMPTS if demo else ():
        exists = (
            session.query(PuzzleAttempt)
            .filter_by(
                user_id=user_id,
                puzzle_id=puzzle_id,
                attempted_at=attempted_at,
            )
            .one_or_none()
        )
        if exists is None:
            session.add(
                PuzzleAttempt(
                    user_id=user_id,
                    puzzle_id=puzzle_id,
                    is_correct=is_correct,
                    points_earned=points_earned,
                    attempted_at=attempted_at,
                )
            )

    session.commit()


def render_seed_sql() -> str:
    """Build database/seed.sql from the same records seed() inserts."""
    lines = [
        "-- Executable demo data for Cyber Heist.",
        "-- This is a source script, not a dump of a live database.",
        "-- It inserts the same fictional records as backend/seed.py.",
        "-- Running it again does not add duplicate rows.",
        "--",
        "-- Demo passwords are development-only and are stored as",
        "-- PBKDF2-HMAC-SHA256 hashes. See README.md.",
        "-- Puzzle answers are stored only as SHA-256 hashes.",
        "",
        "PRAGMA foreign_keys = ON;",
        "",
        "-- Fictional demo players",
    ]

    for row in DEMO_USERS:
        lines.extend(
            [
                "INSERT INTO users (id, username, email, password_hash, created_at)",
                "SELECT "
                f"{row['id']}, {_quote(row['username'])}, {_quote(row['email'])}, "
                f"{_quote(row['password_hash'])}, {_quote(_stamp(row['created_at']))}",
                f"WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = {_quote(row['username'])});",
                "",
            ]
        )

    lines.append("-- Five playable missions.")
    for row in DEMO_MISSIONS:
        lines.extend(
            [
                "INSERT INTO missions (id, title, description, topic, mission_order, is_mvp, created_at)",
                "SELECT "
                f"{row['id']}, {_quote(row['title'])}, {_quote(row['description'])}, "
                f"{_quote(row['topic'])}, {row['mission_order']}, "
                f"{1 if row['is_mvp'] else 0}, {_quote(_stamp(CATALOG_TIME))}",
                "WHERE NOT EXISTS ("
                f"SELECT 1 FROM missions WHERE mission_order = {row['mission_order']}"
                ");",
                "",
            ]
        )

    for row in DEMO_MISSIONS:
        lines.append(
            f"UPDATE missions SET is_mvp = {int(row['is_mvp'])}, "
            f"description = {_quote(row['description'])}, topic = {_quote(row['topic'])} "
            f"WHERE id = {row['id']} AND mission_order = {row['mission_order']} "
            f"AND title = {_quote(row['title'])};"
        )
    lines.extend(["", "-- Two demo puzzles for every mission."])
    for row in DEMO_PUZZLES:
        lines.extend(
            [
                "INSERT INTO puzzles "
                "(id, mission_id, title, description, puzzle_type, instructions, "
                "solution_hash, points, puzzle_order)",
                "SELECT "
                f"{row['id']}, {row['mission_id']}, {_quote(row['title'])}, "
                f"{_quote(row['description'])}, {_quote(row['puzzle_type'])}, "
                f"{_quote(row['instructions'])}, {_quote(hash_solution(row['answer']))}, "
                f"{row['points']}, {row['puzzle_order']}",
                "WHERE NOT EXISTS ("
                "SELECT 1 FROM puzzles "
                f"WHERE mission_id = {row['mission_id']} AND puzzle_order = {row['puzzle_order']}"
                ");",
                "",
            ]
        )

    for row in DEMO_PUZZLES:
        lines.extend([
            f"UPDATE puzzles SET title = {_quote(row['title'])}, "
            f"description = {_quote(row['description'])}, "
            f"puzzle_type = {_quote(row['puzzle_type'])}, "
            f"instructions = {_quote(row['instructions'])}, "
            f"solution_hash = {_quote(hash_solution(row['answer']))}",
            f"WHERE id = {row['id']} AND mission_id = {row['mission_id']} "
            f"AND puzzle_order = {row['puzzle_order']} AND title LIKE 'Demo: %';",
            "",
        ])

    lines.extend(
        [
            "-- Sample progress. These statuses are hand-written snapshots.",
            "-- They are not produced by a finished unlock rule.",
            "-- One sample follows mission order. Another leaves missions 3 and 4",
            "-- locked while mission 5 is in progress. The team still needs to",
            "-- choose the real rule.",
        ]
    )
    for user_id, mission_id, status, completed_at in DEMO_PROGRESS:
        completed_sql = "NULL" if completed_at is None else _quote(_stamp(completed_at))
        lines.extend(
            [
                "INSERT INTO user_progress (user_id, mission_id, status, completed_at)",
                f"SELECT {user_id}, {mission_id}, {_quote(status)}, {completed_sql}",
                "WHERE NOT EXISTS ("
                "SELECT 1 FROM user_progress "
                f"WHERE user_id = {user_id} AND mission_id = {mission_id}"
                ");",
                "",
            ]
        )

    lines.extend(
        [
            "-- Sample attempts. Player 1 submits a correct answer for puzzle 1 twice.",
            "-- Leaderboard scoring keeps the best correct attempt per puzzle.",
        ]
    )
    for user_id, puzzle_id, is_correct, points_earned, attempted_at in DEMO_ATTEMPTS:
        stamp = _quote(_stamp(attempted_at))
        lines.extend(
            [
                "INSERT INTO puzzle_attempts "
                "(user_id, puzzle_id, is_correct, points_earned, attempted_at)",
                "SELECT "
                f"{user_id}, {puzzle_id}, {1 if is_correct else 0}, {points_earned}, {stamp}",
                "WHERE NOT EXISTS ("
                "SELECT 1 FROM puzzle_attempts "
                f"WHERE user_id = {user_id} AND puzzle_id = {puzzle_id} "
                f"AND attempted_at = {stamp}"
                ");",
                "",
            ]
        )

    return "\n".join(lines).rstrip() + "\n"


def main() -> None:
    init_db()
    session = SessionLocal()
    try:
        seed(session)
        print("Cyber Heist demo database is ready.")
        print(f"location: {get_engine().url}")
        print(f"users: {session.query(User).count()}")
        print(f"missions: {session.query(Mission).count()}")
        print(f"puzzles: {session.query(Puzzle).count()}")
        print(f"puzzle_attempts: {session.query(PuzzleAttempt).count()}")
        print(f"user_progress: {session.query(UserProgress).count()}")
        print("Demo passwords are documented in README.md. They are development-only.")
    finally:
        session.close()


if __name__ == "__main__":
    main()
