-- Executable demo data for Cyber Heist.
-- This is a source script, not a dump of a live database.
-- It inserts the same fictional records as backend/seed.py.
-- Running it again does not add duplicate rows.
--
-- Demo passwords are development-only and are stored as
-- PBKDF2-HMAC-SHA256 hashes. See README.md.
-- Puzzle answers are stored only as SHA-256 hashes.

PRAGMA foreign_keys = ON;

-- Fictional demo players
INSERT INTO users (id, username, email, password_hash, created_at)
SELECT 1, 'nova.agent', 'nova.agent@example.com', 'pbkdf2_sha256$260000$devsalt-nova.agent$63b2bc1c7cdad6b282656596e45e17e68a0481866d31684bcb4760ecb5357509', '2026-02-01 09:00:00'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'nova.agent');

INSERT INTO users (id, username, email, password_hash, created_at)
SELECT 2, 'pixel.fox', 'pixel.fox@example.com', 'pbkdf2_sha256$260000$devsalt-pixel.fox$dec37620139605f74570be89124db58272146c84128822c4de8eb8f866a9096a', '2026-02-01 09:15:00'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'pixel.fox');

INSERT INTO users (id, username, email, password_hash, created_at)
SELECT 3, 'cipher.owl', 'cipher.owl@example.com', 'pbkdf2_sha256$260000$devsalt-cipher.owl$dcd21489c74a3899a7c2a03d9602e20bf94235ca1ea2b026038d44b3714b5c23', '2026-02-01 09:30:00'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'cipher.owl');

INSERT INTO users (id, username, email, password_hash, created_at)
SELECT 4, 'byte.lynx', 'byte.lynx@example.com', 'pbkdf2_sha256$260000$devsalt-byte.lynx$5cd7f7629bdff3d46bbbe71d3c54d8f485d4c1b0b06e5dae9d741471af5b870d', '2026-02-01 09:45:00'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'byte.lynx');

INSERT INTO users (id, username, email, password_hash, created_at)
SELECT 5, 'glitch.moth', 'glitch.moth@example.com', 'pbkdf2_sha256$260000$devsalt-glitch.moth$a80e51b926db5d6aeef9b74b5c69641e652316e94395d0b11d46c65825808552', '2026-02-01 10:00:00'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'glitch.moth');

-- Five playable missions.
INSERT INTO missions (id, title, description, topic, mission_order, is_mvp, created_at)
SELECT 1, 'THE SETUP', 'Investigate fictional leaked files and hidden clues to locate the first access point. This mission introduces encoding and digital forensics.', 'Encoding and Digital Forensics', 1, 1, '2026-02-01 08:00:00'
WHERE NOT EXISTS (SELECT 1 FROM missions WHERE mission_order = 1);

INSERT INTO missions (id, title, description, topic, mission_order, is_mvp, created_at)
SELECT 2, 'THE PERIMETER', 'Follow HTTP redirects and reconstruct a login sequence from sample logs.', 'Networking and HTTP', 2, 1, '2026-02-01 08:00:00'
WHERE NOT EXISTS (SELECT 1 FROM missions WHERE mission_order = 2);

INSERT INTO missions (id, title, description, topic, mission_order, is_mvp, created_at)
SELECT 3, 'THE ENCRYPTION LAYER', 'Reverse a letter shift and compare fingerprints to identify a file.', 'Cryptography and Hashing', 3, 1, '2026-02-01 08:00:00'
WHERE NOT EXISTS (SELECT 1 FROM missions WHERE mission_order = 3);

INSERT INTO missions (id, title, description, topic, mission_order, is_mvp, created_at)
SELECT 4, 'INSIDE THE SYSTEM', 'Apply an entry policy and choose the narrowest role for a task.', 'Access Control and Least Privilege', 4, 1, '2026-02-01 08:00:00'
WHERE NOT EXISTS (SELECT 1 FROM missions WHERE mission_order = 4);

INSERT INTO missions (id, title, description, topic, mission_order, is_mvp, created_at)
SELECT 5, 'THE FINAL HEIST', 'Combine cipher and HTTP clues to trace a vault route, then build a response timeline.', 'Integrated Cybersecurity Challenges', 5, 1, '2026-02-01 08:00:00'
WHERE NOT EXISTS (SELECT 1 FROM missions WHERE mission_order = 5);

UPDATE missions SET is_mvp = 1, description = 'Investigate fictional leaked files and hidden clues to locate the first access point. This mission introduces encoding and digital forensics.', topic = 'Encoding and Digital Forensics' WHERE id = 1 AND mission_order = 1 AND title = 'THE SETUP';
UPDATE missions SET is_mvp = 1, description = 'Follow HTTP redirects and reconstruct a login sequence from sample logs.', topic = 'Networking and HTTP' WHERE id = 2 AND mission_order = 2 AND title = 'THE PERIMETER';
UPDATE missions SET is_mvp = 1, description = 'Reverse a letter shift and compare fingerprints to identify a file.', topic = 'Cryptography and Hashing' WHERE id = 3 AND mission_order = 3 AND title = 'THE ENCRYPTION LAYER';
UPDATE missions SET is_mvp = 1, description = 'Apply an entry policy and choose the narrowest role for a task.', topic = 'Access Control and Least Privilege' WHERE id = 4 AND mission_order = 4 AND title = 'INSIDE THE SYSTEM';
UPDATE missions SET is_mvp = 1, description = 'Combine cipher and HTTP clues to trace a vault route, then build a response timeline.', topic = 'Integrated Cybersecurity Challenges' WHERE id = 5 AND mission_order = 5 AND title = 'THE FINAL HEIST';

-- Two demo puzzles for every mission.
INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 1, 1, 'Signal Spool', 'Decode a recovered label from three five-bit groups.', 'encoding', 'A label maker numbered the alphabet A=1 through Z=26 and stored each number as five bits.
Bit weights from left to right: 16  8  4  2  1

10011   01011   11001

Decode the label and submit the three letters together.', '05f514fae7ca5710f9e9289a20a5c9b372af781bfc94dd23d9cb8a044122460f', 100, 1
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 1 AND puzzle_order = 1);

INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 2, 1, 'Mailbox Triage', 'Compare sender details with a trusted directory.', 'forensics', 'The trusted directory lists two sender domains: relay.example and alerts.example.
A suspicious message uses a sender domain outside the directory and asks for a sign-in code.

J7 | ops@RELAY.EXAMPLE    | Send your one-time code.
K4 | ops@relay.example    | The weekly schedule is ready.
L2 | ops@re1ay.example    | Send your one-time code.
M8 | ops@alerts.example   | Send your one-time code.
N5 | ops@alerts-example.net | The weekly schedule is ready.

Which message meets both criteria? Submit its ID.', '8a1cee436cbac1489a1883c9d886fcfc46f302c55ed4106ae31729e4f4eb9041', 80, 2
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 1 AND puzzle_order = 2);

INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 3, 2, 'Follow the Redirects', 'Trace a route using HTTP response headers.', 'http', 'Start at /lobby. For each 302 response, follow its Location header to the next path.
When a response returns 200, submit its X-Trace value.

Path       Status   Headers
/archive   200      X-Trace: V5
/relay     302      Location: /observatory, X-Trace: R2
/lobby     302      Location: /relay, X-Trace: P4
/observatory 200    X-Trace: T9
/backup    200      X-Trace: B6', 'ef46a230cfb0c087fdd8883bc989a3eaa253428f9f6033335e0cee7173c42a92', 100, 1
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 2 AND puzzle_order = 1);

INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 4, 2, 'Two Strikes', 'Reconstruct a sequence from a short access log.', 'networking', 'Find the first successful login that comes after two failed logins from the same device in this log.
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

Submit the device ID.', 'af327a6478537246e0d9f0c589986d5f067d2e2351a1ca5a0a4962424da0e408', 90, 2
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 2 AND puzzle_order = 2);

INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 5, 3, 'Caesar Shift', 'Reverse a three-letter Caesar shift.', 'cryptography', 'The ciphertext FDHVDU was shifted forward by 3 letters.
Submit the original word.

ABCDEFGHIJKLMNOPQRSTUVWXYZ', '203b8ade4aaee21728c5ecc2b53aadbe0cd25c7337c205da91f0686542ad3478', 100, 1
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 3 AND puzzle_order = 1);

INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 6, 3, 'Fingerprint Match', 'Identify an unchanged file using recorded digest fragments.', 'hashing', 'The first and last four characters of the trusted SHA-256 digest were saved on separate cards.

Start: e6f0
End:   9c12

Tag   Start  End
PINE  e6f0   9c21
MOSS  e60f   9c12
FERN  e6f0   9c12
REED  e6f0   c912

Which file matches both recorded fragments? Submit its tag.', 'f0a5da17e0ffa3a21c2b07c964d465799eb0deb62905ccb1b271ce7716614746', 120, 2
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 3 AND puzzle_order = 2);

INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 7, 4, 'The Entry Check', 'Apply a plain-language access rule to a badge roster.', 'access-control', 'The archive admits a badge only when it is active AND either its holder is a custodian or it is before 18:00 and the holder is a researcher. Visitors cannot enter. It is 18:10.

Badge  State      Holder
H6     active     researcher
Q2     inactive   custodian
W5     active     visitor
C9     active     custodian

Which badge gets in? Submit its ID.', '95144b44f2a5ff5aa796af152bc61f599db54b2d1b7ecbc5c593ed4aeb47ba13', 100, 1
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 4 AND puzzle_order = 1);

INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 8, 4, 'Minimum Clearance', 'Pick the least-privileged role for a specific task.', 'access-control', 'A responder must read logs and export a report. They should receive the fewest permissions that let them do both tasks.

Relay  | read logs, export reports, edit alerts
Scout  | read logs
Beacon | read logs, export reports, manage users
Scribe | read logs, export reports
Signal | export reports, edit alerts

Submit the role name.', 'ffb301e28a65f3046dd636ef12d04f8d2fc2e2b3b0001b0d88ce5e770dbca2da', 90, 2
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 4 AND puzzle_order = 2);

INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 9, 5, 'Vault Route', 'Combine a letter shift with a routing rule.', 'integrated', 'The vault route starts with an encrypted tag: HDVW.
Its letters were shifted forward by 3. Recover the original tag, then find the route for that tag with a 200 response.
Submit the route ID.

Route  Tag    Status
V2     EAST   302
K8     WEST   200
N3     EAST   200
L7     WEST   401

ABCDEFGHIJKLMNOPQRSTUVWXYZ', '8721d664ef60096aa559e1aa6c72caf1facf5ce08b03aa6921ed9af5645d5466', 150, 1
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 5 AND puzzle_order = 1);

INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 10, 5, 'Containment Clock', 'Build a response timeline from actions and dependencies.', 'integrated', 'At 14:00 an alert flags a fictional lab workstation. Order the four response cards by when their actions first start.

V | Verify restoration. Start after evidence capture is complete.
I | Isolate the workstation. Start once the initial report is sent.
R | Send the initial report. Start as soon as the alert arrives.
E | Capture evidence. Start after the workstation is isolated.

Submit the four card letters together in order.', 'c65ccc500cb60f9b7c75e88153f1748362f1dd1f811f0b7501559b7bd83c752d', 150, 2
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 5 AND puzzle_order = 2);

UPDATE puzzles SET title = 'Signal Spool', description = 'Decode a recovered label from three five-bit groups.', puzzle_type = 'encoding', instructions = 'A label maker numbered the alphabet A=1 through Z=26 and stored each number as five bits.
Bit weights from left to right: 16  8  4  2  1

10011   01011   11001

Decode the label and submit the three letters together.', solution_hash = '05f514fae7ca5710f9e9289a20a5c9b372af781bfc94dd23d9cb8a044122460f'
WHERE id = 1 AND mission_id = 1 AND puzzle_order = 1 AND title LIKE 'Demo: %';

UPDATE puzzles SET title = 'Mailbox Triage', description = 'Compare sender details with a trusted directory.', puzzle_type = 'forensics', instructions = 'The trusted directory lists two sender domains: relay.example and alerts.example.
A suspicious message uses a sender domain outside the directory and asks for a sign-in code.

J7 | ops@RELAY.EXAMPLE    | Send your one-time code.
K4 | ops@relay.example    | The weekly schedule is ready.
L2 | ops@re1ay.example    | Send your one-time code.
M8 | ops@alerts.example   | Send your one-time code.
N5 | ops@alerts-example.net | The weekly schedule is ready.

Which message meets both criteria? Submit its ID.', solution_hash = '8a1cee436cbac1489a1883c9d886fcfc46f302c55ed4106ae31729e4f4eb9041'
WHERE id = 2 AND mission_id = 1 AND puzzle_order = 2 AND title LIKE 'Demo: %';

UPDATE puzzles SET title = 'Follow the Redirects', description = 'Trace a route using HTTP response headers.', puzzle_type = 'http', instructions = 'Start at /lobby. For each 302 response, follow its Location header to the next path.
When a response returns 200, submit its X-Trace value.

Path       Status   Headers
/archive   200      X-Trace: V5
/relay     302      Location: /observatory, X-Trace: R2
/lobby     302      Location: /relay, X-Trace: P4
/observatory 200    X-Trace: T9
/backup    200      X-Trace: B6', solution_hash = 'ef46a230cfb0c087fdd8883bc989a3eaa253428f9f6033335e0cee7173c42a92'
WHERE id = 3 AND mission_id = 2 AND puzzle_order = 1 AND title LIKE 'Demo: %';

UPDATE puzzles SET title = 'Two Strikes', description = 'Reconstruct a sequence from a short access log.', puzzle_type = 'networking', instructions = 'Find the first successful login that comes after two failed logins from the same device in this log.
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

Submit the device ID.', solution_hash = 'af327a6478537246e0d9f0c589986d5f067d2e2351a1ca5a0a4962424da0e408'
WHERE id = 4 AND mission_id = 2 AND puzzle_order = 2 AND title LIKE 'Demo: %';

UPDATE puzzles SET title = 'Caesar Shift', description = 'Reverse a three-letter Caesar shift.', puzzle_type = 'cryptography', instructions = 'The ciphertext FDHVDU was shifted forward by 3 letters.
Submit the original word.

ABCDEFGHIJKLMNOPQRSTUVWXYZ', solution_hash = '203b8ade4aaee21728c5ecc2b53aadbe0cd25c7337c205da91f0686542ad3478'
WHERE id = 5 AND mission_id = 3 AND puzzle_order = 1 AND title LIKE 'Demo: %';

UPDATE puzzles SET title = 'Fingerprint Match', description = 'Identify an unchanged file using recorded digest fragments.', puzzle_type = 'hashing', instructions = 'The first and last four characters of the trusted SHA-256 digest were saved on separate cards.

Start: e6f0
End:   9c12

Tag   Start  End
PINE  e6f0   9c21
MOSS  e60f   9c12
FERN  e6f0   9c12
REED  e6f0   c912

Which file matches both recorded fragments? Submit its tag.', solution_hash = 'f0a5da17e0ffa3a21c2b07c964d465799eb0deb62905ccb1b271ce7716614746'
WHERE id = 6 AND mission_id = 3 AND puzzle_order = 2 AND title LIKE 'Demo: %';

UPDATE puzzles SET title = 'The Entry Check', description = 'Apply a plain-language access rule to a badge roster.', puzzle_type = 'access-control', instructions = 'The archive admits a badge only when it is active AND either its holder is a custodian or it is before 18:00 and the holder is a researcher. Visitors cannot enter. It is 18:10.

Badge  State      Holder
H6     active     researcher
Q2     inactive   custodian
W5     active     visitor
C9     active     custodian

Which badge gets in? Submit its ID.', solution_hash = '95144b44f2a5ff5aa796af152bc61f599db54b2d1b7ecbc5c593ed4aeb47ba13'
WHERE id = 7 AND mission_id = 4 AND puzzle_order = 1 AND title LIKE 'Demo: %';

UPDATE puzzles SET title = 'Minimum Clearance', description = 'Pick the least-privileged role for a specific task.', puzzle_type = 'access-control', instructions = 'A responder must read logs and export a report. They should receive the fewest permissions that let them do both tasks.

Relay  | read logs, export reports, edit alerts
Scout  | read logs
Beacon | read logs, export reports, manage users
Scribe | read logs, export reports
Signal | export reports, edit alerts

Submit the role name.', solution_hash = 'ffb301e28a65f3046dd636ef12d04f8d2fc2e2b3b0001b0d88ce5e770dbca2da'
WHERE id = 8 AND mission_id = 4 AND puzzle_order = 2 AND title LIKE 'Demo: %';

UPDATE puzzles SET title = 'Vault Route', description = 'Combine a letter shift with a routing rule.', puzzle_type = 'integrated', instructions = 'The vault route starts with an encrypted tag: HDVW.
Its letters were shifted forward by 3. Recover the original tag, then find the route for that tag with a 200 response.
Submit the route ID.

Route  Tag    Status
V2     EAST   302
K8     WEST   200
N3     EAST   200
L7     WEST   401

ABCDEFGHIJKLMNOPQRSTUVWXYZ', solution_hash = '8721d664ef60096aa559e1aa6c72caf1facf5ce08b03aa6921ed9af5645d5466'
WHERE id = 9 AND mission_id = 5 AND puzzle_order = 1 AND title LIKE 'Demo: %';

UPDATE puzzles SET title = 'Containment Clock', description = 'Build a response timeline from actions and dependencies.', puzzle_type = 'integrated', instructions = 'At 14:00 an alert flags a fictional lab workstation. Order the four response cards by when their actions first start.

V | Verify restoration. Start after evidence capture is complete.
I | Isolate the workstation. Start once the initial report is sent.
R | Send the initial report. Start as soon as the alert arrives.
E | Capture evidence. Start after the workstation is isolated.

Submit the four card letters together in order.', solution_hash = 'c65ccc500cb60f9b7c75e88153f1748362f1dd1f811f0b7501559b7bd83c752d'
WHERE id = 10 AND mission_id = 5 AND puzzle_order = 2 AND title LIKE 'Demo: %';

-- Sample progress. These statuses are hand-written snapshots.
-- They are not produced by a finished unlock rule.
-- One sample follows mission order. Another leaves missions 3 and 4
-- locked while mission 5 is in progress. The team still needs to
-- choose the real rule.
INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 1, 1, 'completed', '2026-03-01 10:10:00'
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 1 AND mission_id = 1);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 1, 2, 'in_progress', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 1 AND mission_id = 2);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 1, 3, 'locked', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 1 AND mission_id = 3);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 1, 4, 'locked', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 1 AND mission_id = 4);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 1, 5, 'locked', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 1 AND mission_id = 5);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 2, 1, 'completed', '2026-03-02 09:20:00'
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 2 AND mission_id = 1);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 2, 2, 'completed', '2026-03-02 10:30:00'
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 2 AND mission_id = 2);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 2, 3, 'available', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 2 AND mission_id = 3);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 2, 4, 'locked', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 2 AND mission_id = 4);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 2, 5, 'locked', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 2 AND mission_id = 5);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 3, 1, 'available', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 3 AND mission_id = 1);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 3, 2, 'locked', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 3 AND mission_id = 2);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 3, 3, 'locked', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 3 AND mission_id = 3);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 3, 4, 'locked', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 3 AND mission_id = 4);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 3, 5, 'locked', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 3 AND mission_id = 5);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 4, 1, 'in_progress', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 4 AND mission_id = 1);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 4, 2, 'locked', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 4 AND mission_id = 2);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 4, 3, 'locked', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 4 AND mission_id = 3);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 4, 4, 'locked', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 4 AND mission_id = 4);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 4, 5, 'locked', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 4 AND mission_id = 5);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 5, 1, 'completed', '2026-03-05 08:25:00'
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 5 AND mission_id = 1);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 5, 2, 'completed', '2026-03-05 08:40:00'
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 5 AND mission_id = 2);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 5, 3, 'locked', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 5 AND mission_id = 3);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 5, 4, 'locked', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 5 AND mission_id = 4);

INSERT INTO user_progress (user_id, mission_id, status, completed_at)
SELECT 5, 5, 'in_progress', NULL
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 5 AND mission_id = 5);

-- Sample attempts. Player 1 submits a correct answer for puzzle 1 twice.
-- Leaderboard scoring keeps the best correct attempt per puzzle.
INSERT INTO puzzle_attempts (user_id, puzzle_id, is_correct, points_earned, attempted_at)
SELECT 1, 1, 1, 100, '2026-03-01 10:00:00'
WHERE NOT EXISTS (SELECT 1 FROM puzzle_attempts WHERE user_id = 1 AND puzzle_id = 1 AND attempted_at = '2026-03-01 10:00:00');

INSERT INTO puzzle_attempts (user_id, puzzle_id, is_correct, points_earned, attempted_at)
SELECT 1, 1, 1, 100, '2026-03-01 10:05:00'
WHERE NOT EXISTS (SELECT 1 FROM puzzle_attempts WHERE user_id = 1 AND puzzle_id = 1 AND attempted_at = '2026-03-01 10:05:00');

INSERT INTO puzzle_attempts (user_id, puzzle_id, is_correct, points_earned, attempted_at)
SELECT 1, 2, 1, 80, '2026-03-01 10:10:00'
WHERE NOT EXISTS (SELECT 1 FROM puzzle_attempts WHERE user_id = 1 AND puzzle_id = 2 AND attempted_at = '2026-03-01 10:10:00');

INSERT INTO puzzle_attempts (user_id, puzzle_id, is_correct, points_earned, attempted_at)
SELECT 1, 3, 0, 0, '2026-03-01 11:00:00'
WHERE NOT EXISTS (SELECT 1 FROM puzzle_attempts WHERE user_id = 1 AND puzzle_id = 3 AND attempted_at = '2026-03-01 11:00:00');

INSERT INTO puzzle_attempts (user_id, puzzle_id, is_correct, points_earned, attempted_at)
SELECT 1, 3, 1, 100, '2026-03-01 11:06:00'
WHERE NOT EXISTS (SELECT 1 FROM puzzle_attempts WHERE user_id = 1 AND puzzle_id = 3 AND attempted_at = '2026-03-01 11:06:00');

INSERT INTO puzzle_attempts (user_id, puzzle_id, is_correct, points_earned, attempted_at)
SELECT 2, 1, 1, 100, '2026-03-02 09:00:00'
WHERE NOT EXISTS (SELECT 1 FROM puzzle_attempts WHERE user_id = 2 AND puzzle_id = 1 AND attempted_at = '2026-03-02 09:00:00');

INSERT INTO puzzle_attempts (user_id, puzzle_id, is_correct, points_earned, attempted_at)
SELECT 2, 2, 1, 80, '2026-03-02 09:20:00'
WHERE NOT EXISTS (SELECT 1 FROM puzzle_attempts WHERE user_id = 2 AND puzzle_id = 2 AND attempted_at = '2026-03-02 09:20:00');

INSERT INTO puzzle_attempts (user_id, puzzle_id, is_correct, points_earned, attempted_at)
SELECT 2, 3, 1, 100, '2026-03-02 10:00:00'
WHERE NOT EXISTS (SELECT 1 FROM puzzle_attempts WHERE user_id = 2 AND puzzle_id = 3 AND attempted_at = '2026-03-02 10:00:00');

INSERT INTO puzzle_attempts (user_id, puzzle_id, is_correct, points_earned, attempted_at)
SELECT 2, 4, 1, 90, '2026-03-02 10:30:00'
WHERE NOT EXISTS (SELECT 1 FROM puzzle_attempts WHERE user_id = 2 AND puzzle_id = 4 AND attempted_at = '2026-03-02 10:30:00');

INSERT INTO puzzle_attempts (user_id, puzzle_id, is_correct, points_earned, attempted_at)
SELECT 3, 1, 0, 0, '2026-03-03 12:00:00'
WHERE NOT EXISTS (SELECT 1 FROM puzzle_attempts WHERE user_id = 3 AND puzzle_id = 1 AND attempted_at = '2026-03-03 12:00:00');

INSERT INTO puzzle_attempts (user_id, puzzle_id, is_correct, points_earned, attempted_at)
SELECT 4, 1, 0, 0, '2026-03-04 15:00:00'
WHERE NOT EXISTS (SELECT 1 FROM puzzle_attempts WHERE user_id = 4 AND puzzle_id = 1 AND attempted_at = '2026-03-04 15:00:00');

INSERT INTO puzzle_attempts (user_id, puzzle_id, is_correct, points_earned, attempted_at)
SELECT 4, 2, 0, 0, '2026-03-04 15:12:00'
WHERE NOT EXISTS (SELECT 1 FROM puzzle_attempts WHERE user_id = 4 AND puzzle_id = 2 AND attempted_at = '2026-03-04 15:12:00');

INSERT INTO puzzle_attempts (user_id, puzzle_id, is_correct, points_earned, attempted_at)
SELECT 5, 1, 1, 100, '2026-03-05 08:00:00'
WHERE NOT EXISTS (SELECT 1 FROM puzzle_attempts WHERE user_id = 5 AND puzzle_id = 1 AND attempted_at = '2026-03-05 08:00:00');

INSERT INTO puzzle_attempts (user_id, puzzle_id, is_correct, points_earned, attempted_at)
SELECT 5, 2, 1, 80, '2026-03-05 08:25:00'
WHERE NOT EXISTS (SELECT 1 FROM puzzle_attempts WHERE user_id = 5 AND puzzle_id = 2 AND attempted_at = '2026-03-05 08:25:00');

INSERT INTO puzzle_attempts (user_id, puzzle_id, is_correct, points_earned, attempted_at)
SELECT 5, 3, 1, 100, '2026-03-05 08:40:00'
WHERE NOT EXISTS (SELECT 1 FROM puzzle_attempts WHERE user_id = 5 AND puzzle_id = 3 AND attempted_at = '2026-03-05 08:40:00');

INSERT INTO puzzle_attempts (user_id, puzzle_id, is_correct, points_earned, attempted_at)
SELECT 5, 9, 1, 150, '2026-03-05 09:10:00'
WHERE NOT EXISTS (SELECT 1 FROM puzzle_attempts WHERE user_id = 5 AND puzzle_id = 9 AND attempted_at = '2026-03-05 09:10:00');
