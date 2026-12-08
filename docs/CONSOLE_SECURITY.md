# Console security

Coding puzzles in Missions 1 and 3 through 5 run a small expression language over fictional lesson
inputs. A program may assign values to local ASCII names, call standalone
`print(value)`, and end with one expression or `return` value. An expression
may use text or Boolean literals, lesson inputs or previously assigned names,
`==`, Boolean `and`, and one-argument calls to functions enabled for that
lesson: `decode64(text)`, `lower(text)`, or `prefix8(text)`. Missions 4 and 5
also enable Boolean `or`. Functions take text, and the final result must be
text or Boolean. `print` produces a debug line; it does not replace the final
result.

The complete syntax tree is checked before evaluation. Imports, attribute
access, function names outside the lesson's allowlist, keyword arguments, loops,
conditionals, arithmetic, indexing, collections, multiple assignment targets,
and names outside the lesson inputs and local assignments are rejected.
Local names cannot override an input or approved function or begin with `__`.
Output, including decoded markup-like text, is data rendered through React text
nodes. The evaluator receives only fixture values. Draft storage, identity,
test comparison, scoring, and mission unlocks stay in the game API.

## Threat model and enforcement

| Form or action | Server handling |
| --- | --- |
| Registration and login | Validate fields against request schemas. Find accounts with parameterized database queries. Hash new local passwords with Argon2id and verify passwords against the stored hash. |
| Ordinary puzzle answer | Normalize the submitted text, hash it, and compare it with the stored solution hash. |
| Save draft | Validate source length and store the text for the authenticated player and puzzle. |
| Run tests | Parse and evaluate the expression against the published lesson fixtures. Save the draft and return the report without awarding points. |
| Submit code | Evaluate the expression against the published fixtures and, after they pass, additional private cases. Record the attempt and award progress only for a passing submission. |

The API rejects malformed Unicode, null characters, unexpected fields, and
values that exceed the field limits. Account queries bind input values as
parameters. Draft text uses the same ORM parameter binding and reaches only the
expression parser on run or submit. Password punctuation remains valid, and React renders console
output as text.

| Threat | Control |
| --- | --- |
| User input reaching executable or privileged capabilities | Parse and validate the complete tree before interpreting it. Dispatch only the approved functions on strings and reject unsupported syntax and identifiers. Each case uses a fresh dictionary for local variables. The evaluator has no interfaces for files, processes, network, imports, or player data. |
| Resource exhaustion | Limit source to 512 characters and 1,024 UTF-8 bytes, the accepted tree to 12 statements, 48 statement and expression nodes combined, and 12 levels of expression nesting, and each text value to 512 UTF-8 bytes. Each public case can return up to 1,024 UTF-8 bytes of debug output. Private cases use the same bound and discard their logs. The server supplies at most five test fixtures. Check a shared 50 ms monotonic deadline at validation and evaluation steps. |
| Repeated or simultaneous jobs | Admit 30 console requests per account per minute, one active request per account, and four active requests per API process. Bound the account bucket table to 2,048 entries and reject excess work. Production also applies the existing request-body and per-IP guards. |
| Cross-player access or score manipulation | Bind drafts to the authenticated account and puzzle. Use server-provided tests and existing transactional scoring. Timeouts and unexpected evaluator errors roll back pending work. |
| Output injection or sensitive logs | Render output as text and use fixed diagnostic messages. Emit aggregate policy warnings and fixed failure categories without source, output, account IDs, or credentials. |

The deadline is cooperative. Fixed inputs, bounded primitive operations, and a
grammar without loops or dynamic dispatch bound the work between checks. There
is no child process or runtime job to cancel. Admission is per process, so edge
quotas are still required for multi-worker or public deployments. The interpreter
shares the API process, and this design relies on its small trusted
implementation and the Python parser.

## Operator drill

1. Set `CYBERHEIST_CONSOLE_MODE=disabled` through deployment configuration
   and restart API workers. Runs and submissions return 503. Players can
   still save bounded drafts. An unknown mode rejects all console actions.
2. Confirm that a recorded draft and score remain intact after a rejected run.
   Check the restricted server security logs for `console_policy_rejections` and
   `console_evaluation_stopped`. Configure staging alerts for bursts of
   policy rejections and any unexpected evaluator failure.
3. Restore `CYBERHEIST_CONSOLE_MODE=simulation`, restart workers, and confirm
   that drafting, practice, and server scoring work. Regression tests cover
   the switch and failure behavior. Live alert and restart validation belongs
   to the Phase 7 staging drill.

## Gate for broader execution

The simulation design is the only runtime in this release. Before approving
a broader runtime, require a revised threat model and an independent review
covering sandbox escape, data exfiltration, cross-player access, resource
exhaustion, and infrastructure compromise. Require independently verified
disposable isolation away from the API, no credentials or host mounts,
default-deny networking, an unprivileged identity and restricted system calls,
and a read-only runtime. Set enforced CPU, memory, process, disk, output, and
wall-clock limits with whole-job termination on timeout or cancellation.
Record evidence from isolation and failure drills, and keep simulation in
effect until the review accepts the residual risk.
