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
SELECT 1, 'THE SETUP', 'Decode an intercepted clue, then compare two message headers with a trusted directory to flag a suspicious reply destination.', 'Encoding and Phishing Triage', 1, 1, '2026-02-01 08:00:00'
WHERE NOT EXISTS (SELECT 1 FROM missions WHERE mission_order = 1);

INSERT INTO missions (id, title, description, topic, mission_order, is_mvp, created_at)
SELECT 2, 'THE PERIMETER', 'Trace simulated gateway requests using method, path, service, and request ID across independent logs.', 'API Routing and Request Correlation', 2, 1, '2026-02-01 08:00:00'
WHERE NOT EXISTS (SELECT 1 FROM missions WHERE mission_order = 2);

INSERT INTO missions (id, title, description, topic, mission_order, is_mvp, created_at)
SELECT 3, 'THE ENCRYPTION LAYER', 'Recover a label from a two-part cipher, then write a verifier for fictional manifest fingerprints.', 'Ciphers and Integrity Verification', 3, 1, '2026-02-01 08:00:00'
WHERE NOT EXISTS (SELECT 1 FROM missions WHERE mission_order = 3);

INSERT INTO missions (id, title, description, topic, mission_order, is_mvp, created_at)
SELECT 4, 'INSIDE THE SYSTEM', 'Interpret a binary permission mask and write a policy that checks both role and permissions.', 'Binary Permissions and Least Privilege', 4, 1, '2026-02-01 08:00:00'
WHERE NOT EXISTS (SELECT 1 FROM missions WHERE mission_order = 4);

INSERT INTO missions (id, title, description, topic, mission_order, is_mvp, created_at)
SELECT 5, 'THE FINAL HEIST', 'Correlate earlier evidence with a vault manifest, then verify a response timeline and its reporting record.', 'Incident Response and Evidence Correlation', 5, 1, '2026-02-01 08:00:00'
WHERE NOT EXISTS (SELECT 1 FROM missions WHERE mission_order = 5);

UPDATE missions SET title = 'THE SETUP', description = 'Decode an intercepted clue, then compare two message headers with a trusted directory to flag a suspicious reply destination.', topic = 'Encoding and Phishing Triage', is_mvp = 1 WHERE mission_order = 1;
UPDATE missions SET title = 'THE PERIMETER', description = 'Trace simulated gateway requests using method, path, service, and request ID across independent logs.', topic = 'API Routing and Request Correlation', is_mvp = 1 WHERE mission_order = 2;
UPDATE missions SET title = 'THE ENCRYPTION LAYER', description = 'Recover a label from a two-part cipher, then write a verifier for fictional manifest fingerprints.', topic = 'Ciphers and Integrity Verification', is_mvp = 1 WHERE mission_order = 3;
UPDATE missions SET title = 'INSIDE THE SYSTEM', description = 'Interpret a binary permission mask and write a policy that checks both role and permissions.', topic = 'Binary Permissions and Least Privilege', is_mvp = 1 WHERE mission_order = 4;
UPDATE missions SET title = 'THE FINAL HEIST', description = 'Correlate earlier evidence with a vault manifest, then verify a response timeline and its reporting record.', topic = 'Incident Response and Evidence Correlation', is_mvp = 1 WHERE mission_order = 5;

-- Two demo puzzles for every mission.
INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 1, 1, 'Demo: Base64 Access Note', 'Demo puzzle. Decode one Base64 clue from a fictional note.', 'encoding', 'A fictional incident note contains this Base64 text: QUNDRVNTLVBPSU5ULUEx. Decode it and submit the plaintext exactly, using capital letters and hyphens.', '40bdad09932781c5305cb6d8320558de75dba3e20a2b6668540716d860377b26', 100, 1
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 1 AND puzzle_order = 1);

UPDATE puzzles SET title = 'Demo: Base64 Access Note', description = 'Demo puzzle. Decode one Base64 clue from a fictional note.', puzzle_type = 'encoding', instructions = 'A fictional incident note contains this Base64 text: QUNDRVNTLVBPSU5ULUEx. Decode it and submit the plaintext exactly, using capital letters and hyphens.', solution_hash = '40bdad09932781c5305cb6d8320558de75dba3e20a2b6668540716d860377b26' WHERE mission_id = 1 AND puzzle_order = 1;
INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 2, 1, 'Demo: Message Header Cross-check', 'Compare two fictional message headers with a trusted directory.', 'forensics', 'Use the console to check both header domains for an exact, case-insensitive match.', '4d88d8e149159dece508f9d4dbc460f362b6e2b366c87dc93fad34914c8341d1', 80, 2
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 1 AND puzzle_order = 2);

UPDATE puzzles SET title = 'Demo: Message Header Cross-check', description = 'Compare two fictional message headers with a trusted directory.', puzzle_type = 'forensics', instructions = 'Use the console to check both header domains for an exact, case-insensitive match.', solution_hash = '4d88d8e149159dece508f9d4dbc460f362b6e2b366c87dc93fad34914c8341d1' WHERE mission_id = 1 AND puzzle_order = 2;
INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 3, 2, 'Demo: Follow the Gateway Route', 'Identify the matching route and join the gateway and upstream records by request ID.', 'http', 'Route table (first exact method and path match wins):
GET /vault/status -> preview
POST /vault/status -> vault-core
POST /vault/check -> diagnostics

Gateway (request ID | method | path | scope):
r17 | POST | /vault/status | PERIM
r18 | GET | /vault/status | PREVIEW
r19 | POST | /vault/check | CHECK

Upstream (request ID | service | status | X-Key-Series | X-Key-Serial):
r19 | diagnostics | 200 | PROBE | 19
r18 | preview | 200 | CACHE | 18
r17 | vault-core | 200 | KEY | 17

Trace the POST to /vault/status, confirm the service and successful response, then assemble the access key as SCOPE-SERIES-SERIAL.', '5403266dbe3d2f610f776ddb1e4bebc5a2e50ea7780c1d7446b0ce4e4b284d36', 100, 1
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 2 AND puzzle_order = 1);

UPDATE puzzles SET title = 'Demo: Follow the Gateway Route', description = 'Identify the matching route and join the gateway and upstream records by request ID.', puzzle_type = 'http', instructions = 'Route table (first exact method and path match wins):
GET /vault/status -> preview
POST /vault/status -> vault-core
POST /vault/check -> diagnostics

Gateway (request ID | method | path | scope):
r17 | POST | /vault/status | PERIM
r18 | GET | /vault/status | PREVIEW
r19 | POST | /vault/check | CHECK

Upstream (request ID | service | status | X-Key-Series | X-Key-Serial):
r19 | diagnostics | 200 | PROBE | 19
r18 | preview | 200 | CACHE | 18
r17 | vault-core | 200 | KEY | 17

Trace the POST to /vault/status, confirm the service and successful response, then assemble the access key as SCOPE-SERIES-SERIAL.', solution_hash = '5403266dbe3d2f610f776ddb1e4bebc5a2e50ea7780c1d7446b0ce4e4b284d36' WHERE mission_id = 2 AND puzzle_order = 1;
INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 4, 2, 'Demo: Reconstruct the Successful Request', 'Correlate response and request logs and check the route''s method and service.', 'networking', 'Routing policy: GET /status -> vault-core. POST /status -> diagnostics. GET /health -> monitor.

Gateway (request ID | route | span):
a1 | GET /health | OPS2
a2 | POST /status | M81D
a3 | GET /status | C82F
a4 | GET /status | D44A
a5 | GET /status | L99Q

Upstream (request ID | service | status | receipt):
a5 | vault-core | 403 | D3NH
a1 | monitor | 200 | 8YRG
a4 | preview | 200 | FJ25
a2 | diagnostics | 200 | C6WA
a3 | vault-core | 200 | 7K2M

Find the request that reached vault-core with status 200 and followed the routing policy. Build its trace reference as REQUEST-ID:SPAN:RECEIPT.', '840ac5039e893b8fd5fdcbdc70b108181a4ecc4220e04c457957193b24d7c130', 90, 2
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 2 AND puzzle_order = 2);

UPDATE puzzles SET title = 'Demo: Reconstruct the Successful Request', description = 'Correlate response and request logs and check the route''s method and service.', puzzle_type = 'networking', instructions = 'Routing policy: GET /status -> vault-core. POST /status -> diagnostics. GET /health -> monitor.

Gateway (request ID | route | span):
a1 | GET /health | OPS2
a2 | POST /status | M81D
a3 | GET /status | C82F
a4 | GET /status | D44A
a5 | GET /status | L99Q

Upstream (request ID | service | status | receipt):
a5 | vault-core | 403 | D3NH
a1 | monitor | 200 | 8YRG
a4 | preview | 200 | FJ25
a2 | diagnostics | 200 | C6WA
a3 | vault-core | 200 | 7K2M

Find the request that reached vault-core with status 200 and followed the routing policy. Build its trace reference as REQUEST-ID:SPAN:RECEIPT.', solution_hash = '840ac5039e893b8fd5fdcbdc70b108181a4ecc4220e04c457957193b24d7c130' WHERE mission_id = 2 AND puzzle_order = 2;
INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 5, 3, 'Demo: Recover the Cipher Label', 'Undo a keyed Caesar shift and reverse a recorded transformation.', 'cryptography', 'The encoder reversed a six-letter label, then shifted each letter forward by a binary key.
Key: 0011 (place values 8, 4, 2, 1). Ciphertext: GLKFUR.
Undo the shift with alphabet wraparound, then undo the reversal. Submit the original label.', '608738e4ac086c407df30170a91d0df99790ad277058b64cd8ee0b24cb29dfa3', 100, 1
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 3 AND puzzle_order = 1);

UPDATE puzzles SET title = 'Demo: Recover the Cipher Label', description = 'Undo a keyed Caesar shift and reverse a recorded transformation.', puzzle_type = 'cryptography', instructions = 'The encoder reversed a six-letter label, then shifted each letter forward by a binary key.
Key: 0011 (place values 8, 4, 2, 1). Ciphertext: GLKFUR.
Undo the shift with alphabet wraparound, then undo the reversal. Submit the original label.', solution_hash = '608738e4ac086c407df30170a91d0df99790ad277058b64cd8ee0b24cb29dfa3' WHERE mission_id = 3 AND puzzle_order = 1;
INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 6, 3, 'Demo: Manifest Fingerprint', 'Check a case-insensitive prefix in a fictional digest.', 'hashing', 'Use the console to compare precomputed fingerprint prefixes against a reference.', 'e6f0a1fbb43c89196dcfcbef85908f19ab4c5f7cc4f4c452284697757683d7ef', 120, 2
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 3 AND puzzle_order = 2);

UPDATE puzzles SET title = 'Demo: Manifest Fingerprint', description = 'Check a case-insensitive prefix in a fictional digest.', puzzle_type = 'hashing', instructions = 'Use the console to compare precomputed fingerprint prefixes against a reference.', solution_hash = 'e6f0a1fbb43c89196dcfcbef85908f19ab4c5f7cc4f4c452284697757683d7ef' WHERE mission_id = 3 AND puzzle_order = 2;
INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 7, 4, 'Demo: Decode the Permission Mask', 'Apply a role and a least-privilege permission rule to four records.', 'access-control', 'The four bits from left to right represent admin, export, write, read. A 1 grants that permission.
Find the auditor with read and export access and with neither admin nor write access.

Role | permissions | encoded record tag
auditor | 0111 | 0001 0011 0101 0111
auditor | 0101 | 0010 0100 0110 1000
analyst | 0101 | 0011 0101 0111 1001
auditor | 1101 | 0100 0110 1000 0000

Decode the matching tag. Each group is one decimal digit with place values 8, 4, 2, 1. Submit the four digits in order without spaces.', 'a1fb4e703a9ef1fa4936801721ff285a97ac85330856674412e054892afe6972', 100, 1
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 4 AND puzzle_order = 1);

UPDATE puzzles SET title = 'Demo: Decode the Permission Mask', description = 'Apply a role and a least-privilege permission rule to four records.', puzzle_type = 'access-control', instructions = 'The four bits from left to right represent admin, export, write, read. A 1 grants that permission.
Find the auditor with read and export access and with neither admin nor write access.

Role | permissions | encoded record tag
auditor | 0111 | 0001 0011 0101 0111
auditor | 0101 | 0010 0100 0110 1000
analyst | 0101 | 0011 0101 0111 1001
auditor | 1101 | 0100 0110 1000 0000

Decode the matching tag. Each group is one decimal digit with place values 8, 4, 2, 1. Submit the four digits in order without spaces.', solution_hash = 'a1fb4e703a9ef1fa4936801721ff285a97ac85330856674412e054892afe6972' WHERE mission_id = 4 AND puzzle_order = 1;
INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 8, 4, 'Demo: Export Policy', 'Check the role and two decoded permission flags.', 'access-control', 'Use the console to enforce a role and permission policy against fictional records.', 'c5a62ce3fa7f6d86af0009389ccd815277691ea64da0c5c98e302bb13dd59248', 90, 2
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 4 AND puzzle_order = 2);

UPDATE puzzles SET title = 'Demo: Export Policy', description = 'Check the role and two decoded permission flags.', puzzle_type = 'access-control', instructions = 'Use the console to enforce a role and permission policy against fictional records.', solution_hash = 'c5a62ce3fa7f6d86af0009389ccd815277691ea64da0c5c98e302bb13dd59248' WHERE mission_id = 4 AND puzzle_order = 2;
INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 9, 5, 'Demo: Reconcile the Vault Manifest', 'Match a decoded note and a routed response to separate manifest fields.', 'integrated', 'Recover the access note from Mission 1 and assemble the vault-core POST key from Mission 2. The manifest stores their final segments as checksums.

KEY SERIAL | NOTE SUFFIX | ARCHIVE BAY
18 | A1 | west
17 | B1 | east
17 | A1 | north

Use both checksums to identify the archive bay. Submit the bay, full access note, and full response key in that order, separated by colons.', '68a55b4e9da6ce58e47cf4a42bce7601b2034051056ef561849d9c3f6d1f42d3', 150, 1
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 5 AND puzzle_order = 1);

UPDATE puzzles SET title = 'Demo: Reconcile the Vault Manifest', description = 'Match a decoded note and a routed response to separate manifest fields.', puzzle_type = 'integrated', instructions = 'Recover the access note from Mission 1 and assemble the vault-core POST key from Mission 2. The manifest stores their final segments as checksums.

KEY SERIAL | NOTE SUFFIX | ARCHIVE BAY
18 | A1 | west
17 | B1 | east
17 | A1 | north

Use both checksums to identify the archive bay. Submit the bay, full access note, and full response key in that order, separated by colons.', solution_hash = '68a55b4e9da6ce58e47cf4a42bce7601b2034051056ef561849d9c3f6d1f42d3' WHERE mission_id = 5 AND puzzle_order = 1;
INSERT INTO puzzles (id, mission_id, title, description, puzzle_type, instructions, solution_hash, points, puzzle_order)
SELECT 10, 5, 'Demo: Incident Timeline', 'Verify response stage order and confirm the reporting record.', 'integrated', 'Use the console to validate the order and reporting flag of fictional response records.', 'fc4831346e612deb173ee1567717343aecf4db92b1e6e09b3f65993cf28fcbb0', 150, 2
WHERE NOT EXISTS (SELECT 1 FROM puzzles WHERE mission_id = 5 AND puzzle_order = 2);

UPDATE puzzles SET title = 'Demo: Incident Timeline', description = 'Verify response stage order and confirm the reporting record.', puzzle_type = 'integrated', instructions = 'Use the console to validate the order and reporting flag of fictional response records.', solution_hash = 'fc4831346e612deb173ee1567717343aecf4db92b1e6e09b3f65993cf28fcbb0' WHERE mission_id = 5 AND puzzle_order = 2;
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
