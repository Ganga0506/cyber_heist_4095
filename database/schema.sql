-- Cyber Heist table definitions.
--
-- This file is an executable SQLite script, not a dump of a live database.
-- It describes the same tables as backend/models.py.
--
-- The FastAPI app creates tables through SQLAlchemy when you run:
--   python seed.py
-- You can also apply this script yourself:
--   sqlite3 backend/cyberheist.db < database/schema.sql
--
-- SQLite type names here are TEXT. SQLAlchemy may create DATETIME or VARCHAR
-- for the same columns. SQLite stores the values the same way either way.
-- Timestamp strings are UTC.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS missions (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    topic TEXT NOT NULL,
    mission_order INTEGER NOT NULL UNIQUE,
    is_mvp INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (mission_order >= 1)
);

CREATE TABLE IF NOT EXISTS puzzles (
    id INTEGER PRIMARY KEY,
    mission_id INTEGER NOT NULL REFERENCES missions (id),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    puzzle_type TEXT NOT NULL,
    instructions TEXT NOT NULL,
    solution_hash TEXT NOT NULL,
    points INTEGER NOT NULL,
    puzzle_order INTEGER NOT NULL,
    UNIQUE (mission_id, puzzle_order),
    CHECK (points >= 0),
    CHECK (puzzle_order >= 1)
);

CREATE TABLE IF NOT EXISTS puzzle_attempts (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id),
    puzzle_id INTEGER NOT NULL REFERENCES puzzles (id),
    is_correct INTEGER NOT NULL,
    points_earned INTEGER NOT NULL DEFAULT 0,
    attempted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (points_earned >= 0),
    CHECK (is_correct = 1 OR points_earned = 0)
);

CREATE TABLE IF NOT EXISTS daily_puzzles (
    day DATE PRIMARY KEY NOT NULL,
    content JSON NOT NULL,
    reward INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS daily_puzzle_progress (
    user_id INTEGER NOT NULL REFERENCES users(id),
    day DATE NOT NULL REFERENCES daily_puzzles(day),
    hint_used BOOLEAN NOT NULL DEFAULT 0,
    coins_awarded INTEGER,
    PRIMARY KEY (user_id, day)
);

CREATE TABLE IF NOT EXISTS hint_purchases (
    user_id INTEGER NOT NULL REFERENCES users (id),
    puzzle_id INTEGER NOT NULL REFERENCES puzzles (id),
    hint_index INTEGER NOT NULL,
    price INTEGER NOT NULL,
    PRIMARY KEY (user_id, puzzle_id, hint_index)
);

CREATE TABLE IF NOT EXISTS lesson_drafts (
    user_id INTEGER NOT NULL REFERENCES users (id),
    puzzle_id INTEGER NOT NULL REFERENCES puzzles (id),
    code TEXT NOT NULL,
    PRIMARY KEY (user_id, puzzle_id)
);

CREATE TABLE IF NOT EXISTS user_progress (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id),
    mission_id INTEGER NOT NULL REFERENCES missions (id),
    status TEXT NOT NULL,
    completed_at TEXT,
    UNIQUE (user_id, mission_id),
    CHECK (status IN ('locked', 'available', 'in_progress', 'completed'))
);

CREATE INDEX IF NOT EXISTS idx_puzzles_mission_id ON puzzles (mission_id);
CREATE INDEX IF NOT EXISTS idx_attempts_user_id ON puzzle_attempts (user_id);
CREATE INDEX IF NOT EXISTS idx_attempts_puzzle_id ON puzzle_attempts (puzzle_id);
CREATE INDEX IF NOT EXISTS idx_progress_user_id ON user_progress (user_id);
CREATE INDEX IF NOT EXISTS idx_progress_mission_id ON user_progress (mission_id);

CREATE TABLE IF NOT EXISTS auth_sessions (
    token_hash TEXT PRIMARY KEY NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id),
    expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_auth_sessions_user_id ON auth_sessions(user_id);

CREATE TABLE IF NOT EXISTS google_identities (
    subject TEXT PRIMARY KEY NOT NULL,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS google_flows (
    token_hash TEXT PRIMARY KEY NOT NULL,
    verifier TEXT NOT NULL,
    nonce TEXT NOT NULL,
    expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS google_handoffs (
    token_hash TEXT PRIMARY KEY NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users (id),
    expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS password_resets (
    token_hash TEXT PRIMARY KEY NOT NULL,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users (id),
    expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS account_mfa (
    user_id INTEGER PRIMARY KEY REFERENCES users (id),
    secret TEXT,
    pending TEXT,
    pending_expires_at TEXT,
    last_step INTEGER NOT NULL DEFAULT -1,
    recovery_hashes JSON NOT NULL DEFAULT '[]',
    failures INTEGER NOT NULL DEFAULT 0,
    blocked_until TEXT
);
