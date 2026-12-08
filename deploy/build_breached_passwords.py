#!/usr/bin/env python3
"""Build the read-only breached-password corpus used in production.

The output matches docs/PRODUCTION_SECURITY.md: one SQLite table,
breached_passwords(digest TEXT PRIMARY KEY), filled with uppercase SHA-1
hex digests. The digest is SHA-1 of the exact UTF-8 password. The app
stores live passwords with Argon2id, not with this digest.

The wordlist is the NCSC 100k most-used list pinned by SHA-256 in the
Dockerfile. This script also blocks the development-only passwords
published in README.md so they cannot be registered on the public site.
Plaintext passwords are not written to the database.
"""

import hashlib
import sqlite3
import sys
from pathlib import Path

# Same published development-only passwords as README.md and backend/seed.py.
EXTRA_PASSWORDS = (
    "dev-only-nova",
    "dev-only-pixel",
    "dev-only-cipher",
    "dev-only-byte",
    "dev-only-glitch",
)

SCHEMA = "CREATE TABLE breached_passwords (digest TEXT PRIMARY KEY)"


def digest(password: str) -> str:
    return hashlib.sha1(password.encode("utf-8"), usedforsecurity=False).hexdigest().upper()


def load_passwords(source: Path) -> list[str]:
    passwords = []
    for line in source.read_text(encoding="utf-8").splitlines():
        if line == "" or line.startswith("#"):
            continue
        passwords.append(line)
    passwords.extend(EXTRA_PASSWORDS)
    return passwords


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit("usage: build_breached_passwords.py WORDLIST OUTPUT.db")
    source = Path(sys.argv[1])
    output = Path(sys.argv[2])
    if output.exists():
        raise SystemExit("refusing to overwrite the corpus")
    passwords = load_passwords(source)
    long_enough = sum(len(password) >= 12 for password in passwords)
    if len(passwords) < 1000 or long_enough < 1000:
        raise SystemExit("wordlist is too small to screen registration passwords")

    output.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(output) as db:
        db.execute("PRAGMA journal_mode=DELETE")
        db.execute(SCHEMA)
        db.executemany(
            "INSERT OR IGNORE INTO breached_passwords (digest) VALUES (?)",
            [(digest(password),) for password in passwords],
        )
        stored = db.execute(
            "SELECT sql FROM sqlite_master WHERE name = 'breached_passwords'"
        ).fetchone()
        if stored is None or stored[0] != SCHEMA:
            raise SystemExit("corpus schema does not match the production contract")
        malformed = db.execute(
            """
            SELECT COUNT(*) FROM breached_passwords
            WHERE digest != upper(digest) OR length(digest) != 40
               OR digest GLOB '*[^0-9A-F]*'
            """
        ).fetchone()[0]
        if malformed:
            raise SystemExit("corpus contains a digest that is not 40 uppercase hex characters")
        count = db.execute("SELECT COUNT(*) FROM breached_passwords").fetchone()[0]

    uri = output.resolve().as_uri() + "?mode=ro"
    with sqlite3.connect(uri, uri=True) as db:
        for password in ("password", "password1234", *EXTRA_PASSWORDS):
            row = db.execute(
                "SELECT 1 FROM breached_passwords WHERE digest = ?",
                (digest(password),),
            ).fetchone()
            if row is None:
                raise SystemExit("corpus is missing a required digest")
        probe = db.execute(
            "SELECT 1 FROM breached_passwords WHERE digest = ?",
            (digest("startup-corpus-probe"),),
        ).fetchone()
        if probe is not None:
            raise SystemExit("startup probe password must not be required for a corpus hit")
    print(f"wrote {count} uppercase SHA-1 digests")


if __name__ == "__main__":
    main()
