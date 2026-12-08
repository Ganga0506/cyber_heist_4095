# Cyber Heist schema

The application stores accounts, missions, puzzles, attempts, mission
progress, hint purchases, coding drafts, and authentication records.
Leaderboard ranks are not stored in a table. The server ranks by first-solve
puzzle coin rewards plus completed-mission bonuses minus recorded hint prices,
then puzzles solved and username. It does not return coin totals in leaderboard
entries. Private progress points keep only the best correct award per puzzle.

`schema.sql` and `seed.sql` are executable SQLite scripts. They match the
SQLAlchemy models in `backend/models.py`. The running app creates and fills
the database through SQLAlchemy (`python seed.py`). You can also apply the
SQL files with the `sqlite3` command. They are maintained source files, not
exports taken from a live database file.

```mermaid
erDiagram
    USERS ||--o{ PUZZLE_ATTEMPTS : submits
    USERS ||--o{ USER_PROGRESS : has
    USERS ||--o{ AUTH_SESSIONS : authenticates
    USERS ||--o| GOOGLE_IDENTITIES : links
    USERS ||--o{ GOOGLE_HANDOFFS : receives
    USERS ||--o| PASSWORD_RESETS : requests
    USERS ||--o| ACCOUNT_MFA : enrolls
    USERS ||--o{ HINT_PURCHASES : buys
    USERS ||--o{ LESSON_DRAFTS : saves
    MISSIONS ||--o{ PUZZLES : contains
    MISSIONS ||--o{ USER_PROGRESS : tracks
    PUZZLES ||--o{ PUZZLE_ATTEMPTS : receives
    PUZZLES ||--o{ HINT_PURCHASES : offers
    PUZZLES ||--o{ LESSON_DRAFTS : stores

    USERS {
        int id PK
        string username UK
        string email UK
        string password_hash
        datetime created_at
    }

    AUTH_SESSIONS {
        string token_hash PK
        int user_id FK
        datetime expires_at
    }

    GOOGLE_IDENTITIES {
        string subject PK
        int user_id FK
    }

    GOOGLE_FLOWS {
        string token_hash PK
        string verifier
        string nonce
        datetime expires_at
    }

    GOOGLE_HANDOFFS {
        string token_hash PK
        int user_id FK
        datetime expires_at
    }

    PASSWORD_RESETS {
        string token_hash PK
        int user_id FK
        datetime expires_at
    }

    ACCOUNT_MFA {
        int user_id PK
        string secret
        string pending
        datetime pending_expires_at
        int last_step
        json recovery_hashes
        int failures
        datetime blocked_until
    }

    MISSIONS {
        int id PK
        string title
        string description
        string topic
        int mission_order UK
        bool is_mvp
        datetime created_at
    }

    PUZZLES {
        int id PK
        int mission_id FK
        string title
        string description
        string puzzle_type
        string instructions
        string solution_hash
        int points
        int puzzle_order
    }

    PUZZLE_ATTEMPTS {
        int id PK
        int user_id FK
        int puzzle_id FK
        bool is_correct
        int points_earned
        datetime attempted_at
    }

    HINT_PURCHASES {
        int user_id PK
        int puzzle_id PK
        int hint_index PK
        int price
    }

    LESSON_DRAFTS {
        int user_id PK
        int puzzle_id PK
        string code
    }

    USER_PROGRESS {
        int id PK
        int user_id FK
        int mission_id FK
        string status
        datetime completed_at
    }
```

Notes:

- `PUZZLES` has a unique pair of `mission_id` and `puzzle_order`.
- `USER_PROGRESS` has a unique pair of `user_id` and `mission_id`.
- `status` is one of `locked`, `available`, `in_progress`, or `completed`.
- `solution_hash` is a SHA-256 digest. The answer text is not stored.
- New `password_hash` values use salted Argon2id. Legacy PBKDF2 hashes upgrade
  after a successful login. The password text is not stored.
- Foreign keys are enforced with `PRAGMA foreign_keys = ON`.
- Deleting a mission that still has puzzles is rejected. The same is true for users or puzzles that still have attempts or progress rows.
- New players unlock all five MVP missions in order 1 -> 2 -> 3 -> 4 -> 5.
  Saved demo progress is reconciled from solved puzzles on login and progress reads.
- Hint purchases keep the price paid at purchase time. Coding drafts belong to
  a user and puzzle. `google_flows` stores short-lived browser sign-in state
  before an account is identified, so it has no user relationship.
- Sessions store only a hash of the bearer token, expire after 8 hours, and
  are deleted on logout.
