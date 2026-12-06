"""Create the Cyber Heist tables and insert fictional demo records.

Running this file twice does not duplicate rows. Catalog content is refreshed
in place so existing puzzle and mission references stay valid. Demo passwords are development-only. See README.md.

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
        "description": "Decode an intercepted clue, then compare two message headers with a trusted directory to flag a suspicious reply destination.",
        "topic": "Encoding and Phishing Triage",
        "mission_order": 1,
        "is_mvp": True,
    },
    {
        "id": 2,
        "title": "THE PERIMETER",
        "description": "Trace simulated gateway requests using method, path, service, and request ID across independent logs.",
        "topic": "API Routing and Request Correlation",
        "mission_order": 2,
        "is_mvp": True,
    },
    {
        "id": 3,
        "title": "THE ENCRYPTION LAYER",
        "description": "Recover a label from a two-part cipher, then write a verifier for fictional manifest fingerprints.",
        "topic": "Ciphers and Integrity Verification",
        "mission_order": 3,
        "is_mvp": True,
    },
    {
        "id": 4,
        "title": "INSIDE THE SYSTEM",
        "description": "Interpret a binary permission mask and write a policy that checks both role and permissions.",
        "topic": "Binary Permissions and Least Privilege",
        "mission_order": 4,
        "is_mvp": True,
    },
    {
        "id": 5,
        "title": "THE FINAL HEIST",
        "description": "Correlate earlier evidence with a vault manifest, then verify a response timeline and its reporting record.",
        "topic": "Incident Response and Evidence Correlation",
        "mission_order": 5,
        "is_mvp": True,
    },
]

# answer is hashing input only. It is removed before the row is saved.
DEMO_PUZZLES = [
    {
        "id": 1,
        "mission_id": 1,
        "title": "Demo: Base64 Access Note",
        "description": "Demo puzzle. Decode one Base64 clue from a fictional note.",
        "puzzle_type": "encoding",
        "instructions": (
            "A fictional incident note contains this Base64 text: "
            "QUNDRVNTLVBPSU5ULUEx. Decode it and submit the plaintext exactly, "
            "using capital letters and hyphens."
        ),
        "answer": "ACCESS-POINT-A1",
        "points": 100,
        "puzzle_order": 1,
    },
    {
        "id": 2,
        "mission_id": 1,
        "title": "Demo: Message Header Cross-check",
        "description": "Compare two fictional message headers with a trusted directory.",
        "puzzle_type": "forensics",
        "instructions": (
            "Use the console to check both header domains for an exact, case-insensitive match."
        ),
        "answer": "LOOKALIKE-DOMAIN",
        "points": 80,
        "puzzle_order": 2,
    },
    {
        "id": 3,
        "mission_id": 2,
        "title": "Demo: Follow the Gateway Route",
        "description": "Identify the matching route and join the gateway and upstream records by request ID.",
        "puzzle_type": "http",
        "instructions": (
            "Route table (first exact method and path match wins):\n"
            "GET /vault/status -> preview\n"
            "POST /vault/status -> vault-core\n"
            "POST /vault/check -> diagnostics\n"
            "\n"
            "Gateway (request ID | method | path | scope):\n"
            "r17 | POST | /vault/status | PERIM\n"
            "r18 | GET | /vault/status | PREVIEW\n"
            "r19 | POST | /vault/check | CHECK\n"
            "\n"
            "Upstream (request ID | service | status | X-Key-Series | X-Key-Serial):\n"
            "r19 | diagnostics | 200 | PROBE | 19\n"
            "r18 | preview | 200 | CACHE | 18\n"
            "r17 | vault-core | 200 | KEY | 17\n"
            "\n"
            "Trace the POST to /vault/status, confirm the service and successful response, "
            "then assemble the access key as SCOPE-SERIES-SERIAL."
        ),
        "answer": "PERIM-KEY-17",
        "points": 100,
        "puzzle_order": 1,
    },
    {
        "id": 4,
        "mission_id": 2,
        "title": "Demo: Reconstruct the Successful Request",
        "description": "Correlate response and request logs and check the route's method and service.",
        "puzzle_type": "networking",
        "instructions": (
            "Routing policy: GET /status -> vault-core. POST /status -> diagnostics. GET /health -> monitor.\n"
            "\n"
            "Gateway (request ID | route | span):\n"
            "a1 | GET /health | OPS2\n"
            "a2 | POST /status | M81D\n"
            "a3 | GET /status | C82F\n"
            "a4 | GET /status | D44A\n"
            "a5 | GET /status | L99Q\n"
            "\n"
            "Upstream (request ID | service | status | receipt):\n"
            "a5 | vault-core | 403 | D3NH\n"
            "a1 | monitor | 200 | 8YRG\n"
            "a4 | preview | 200 | FJ25\n"
            "a2 | diagnostics | 200 | C6WA\n"
            "a3 | vault-core | 200 | 7K2M\n"
            "\n"
            "Find the request that reached vault-core with status 200 and followed the routing policy. "
            "Build its trace reference as REQUEST-ID:SPAN:RECEIPT."
        ),
        "answer": "a3:C82F:7K2M",
        "points": 90,
        "puzzle_order": 2,
    },
    {
        "id": 5,
        "mission_id": 3,
        "title": "Demo: Recover the Cipher Label",
        "description": "Undo a keyed Caesar shift and reverse a recorded transformation.",
        "puzzle_type": "cryptography",
        "instructions": (
            "The encoder reversed a six-letter label, then shifted each letter forward by a binary key.\n"
            "Key: 0011 (place values 8, 4, 2, 1). Ciphertext: GLKFUR.\n"
            "Undo the shift with alphabet wraparound, then undo the reversal. Submit the original label."
        ),
        "answer": "ORCHID",
        "points": 100,
        "puzzle_order": 1,
    },
    {
        "id": 6,
        "mission_id": 3,
        "title": "Demo: Manifest Fingerprint",
        "description": "Check a case-insensitive prefix in a fictional digest.",
        "puzzle_type": "hashing",
        "instructions": (
            "Use the console to compare precomputed fingerprint prefixes against a reference."
        ),
        "answer": "vault",
        "points": 120,
        "puzzle_order": 2,
    },
    {
        "id": 7,
        "mission_id": 4,
        "title": "Demo: Decode the Permission Mask",
        "description": "Apply a role and a least-privilege permission rule to four records.",
        "puzzle_type": "access-control",
        "instructions": (
            "The four bits from left to right represent admin, export, write, read. A 1 grants that permission.\n"
            "Find the auditor with read and export access and with neither admin nor write access.\n"
            "\n"
            "Role | permissions | encoded record tag\n"
            "auditor | 0111 | 0001 0011 0101 0111\n"
            "auditor | 0101 | 0010 0100 0110 1000\n"
            "analyst | 0101 | 0011 0101 0111 1001\n"
            "auditor | 1101 | 0100 0110 1000 0000\n"
            "\n"
            "Decode the matching tag. Each group is one decimal digit with place values 8, 4, 2, 1. "
            "Submit the four digits in order without spaces."
        ),
        "answer": "2468",
        "points": 100,
        "puzzle_order": 1,
    },
    {
        "id": 8,
        "mission_id": 4,
        "title": "Demo: Export Policy",
        "description": "Check the role and two decoded permission flags.",
        "puzzle_type": "access-control",
        "instructions": (
            "Use the console to enforce a role and permission policy against fictional records."
        ),
        "answer": "auditor",
        "points": 90,
        "puzzle_order": 2,
    },
    {
        "id": 9,
        "mission_id": 5,
        "title": "Demo: Reconcile the Vault Manifest",
        "description": "Match a decoded note and a routed response to separate manifest fields.",
        "puzzle_type": "integrated",
        "instructions": (
            "Recover the access note from Mission 1 and assemble the vault-core POST key from Mission 2. "
            "The manifest stores their final segments as checksums.\n"
            "\n"
            "KEY SERIAL | NOTE SUFFIX | ARCHIVE BAY\n"
            "18 | A1 | west\n"
            "17 | B1 | east\n"
            "17 | A1 | north\n"
            "\n"
            "Use both checksums to identify the archive bay. Submit the bay, full access note, "
            "and full response key in that order, separated by colons."
        ),
        "answer": "north:ACCESS-POINT-A1:PERIM-KEY-17",
        "points": 150,
        "puzzle_order": 1,
    },
    {
        "id": 10,
        "mission_id": 5,
        "title": "Demo: Incident Timeline",
        "description": "Verify response stage order and confirm the reporting record.",
        "puzzle_type": "integrated",
        "instructions": (
            "Use the console to validate the order and reporting flag of fictional response records."
        ),
        "answer": "ISOLATE-PRESERVE-REPORT",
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
        else:
            exists.title = row["title"]
            exists.description = row["description"]
            exists.topic = row["topic"]
            exists.is_mvp = row["is_mvp"]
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
        else:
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
            f"UPDATE missions SET title = {_quote(row['title'])}, "
            f"description = {_quote(row['description'])}, topic = {_quote(row['topic'])}, "
            f"is_mvp = {int(row['is_mvp'])} WHERE mission_order = {row['mission_order']};"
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

        lines.append(
            f"UPDATE puzzles SET title = {_quote(row['title'])}, "
            f"description = {_quote(row['description'])}, puzzle_type = {_quote(row['puzzle_type'])}, "
            f"instructions = {_quote(row['instructions'])}, solution_hash = {_quote(hash_solution(row['answer']))} "
            f"WHERE mission_id = {row['mission_id']} AND puzzle_order = {row['puzzle_order']};"
        )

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
