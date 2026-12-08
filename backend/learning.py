"""Campaign curriculum and grading for bounded Python expressions."""

import time

from pydantic import BaseModel

from console_expression import EVALUATION_SECONDS, parse_program, run_program


class Lesson(BaseModel):
    title: str
    concept: str
    objective: str
    explanation: str
    starter: str
    hint_count: int = 3
    recap: str


LESSONS = {
    (1, 1): Lesson(
        title="Decode the intercepted clue",
        concept="Function calls and text encoding",
        objective="Write a Python expression that decodes the Base64 text in encoded.",
        explanation="A function takes an input and returns a result. In this editor, decode64(text) converts Base64 into readable text. The starter decodes a fixed example. The archived clue for the final vault is QUNDRVNTLVBPSU5ULUEx.",
        starter='decode64("SEVMTE8=")',
        recap="You called a function with a variable to decode different clues. Decoded content remains untrusted text, even when it looks like markup.",
    ),
    (1, 2): Lesson(
        title="Cross-check a suspicious message",
        concept="Phishing triage and domain matching",
        objective="Return True only when both sender_domain and reply_domain exactly match trusted_domain after ignoring case.",
        explanation="The fictional From and Reply-To headers can point to different domains. Use lower(text) on both sides of each comparison, then combine the two checks with and. A match only means these two domains agree with the directory.",
        starter="sender_domain",
        recap="You compared two headers against the directory. A plausible sender can conceal a mismatched reply domain.",
    ),
    (3, 2): Lesson(
        title="Verify a manifest fingerprint",
        concept="Hash prefixes and integrity checks",
        objective="Return True only when both digest and mirror_digest have the trusted eight-character expected_prefix, ignoring case.",
        explanation="Two sources recorded the fingerprint. Either can disagree with the reference independently. Use prefix8(text) to extract eight characters and lower(text) to compare without case. These prefix checks are for screening. Full integrity verification requires a trusted full digest.",
        starter="reference = lower(expected_prefix)\nFalse",
        recap="You normalized a shared reference and independently compared the prefix from each source.",
        hint_count=0,
    ),
    (4, 2): Lesson(
        title="Enforce the export policy",
        concept="Least privilege and Boolean checks",
        objective="Allow export only when both permission bits are set, the account is active, and the requester is an auditor or an analyst with approval.",
        explanation="Use read_bit, export_bit, and account_active for the shared requirements. An auditor needs no approval. An analyst needs approval_logged. Group alternative conditions with parentheses and or. All other roles are denied.",
        starter="has_permissions = read_bit and export_bit\nFalse",
        recap="You applied shared account and permission checks to both eligible roles and required approval specifically for analysts.",
        hint_count=0,
    ),
    (5, 2): Lesson(
        title="Validate the incident timeline",
        concept="Incident response sequencing",
        objective='Return True only for a logged timeline that starts with "isolate" and ends with "report". The middle stage must be "preserve" when evidence is required and "verify" otherwise.',
        explanation="Use evidence_required to select the valid middle stage. You can compare the flag with False for the verification path. Combine the two paths with or, then require the shared stage order and ticket_logged using and.",
        starter='starts_correctly = first == "isolate"\nFalse',
        recap="You validated a conditional evidence-handling step along with the shared containment and reporting requirements.",
    ),
}

EXPORT_REQUEST = {
    "role": "auditor", "read_bit": True, "export_bit": True,
    "account_active": True, "approval_logged": False,
}
TIMELINE = {
    "first": "isolate", "second": "preserve", "third": "report",
    "evidence_required": True, "ticket_logged": True,
}

PUBLIC_CASES = {
    (1, 1): [({"encoded": "SEVMTE8="}, "HELLO"), ({"encoded": "Tk9URQ=="}, "NOTE"),
        ({"encoded": "PG5vdGU+"}, "<note>")],
    (1, 2): [
        ({"sender_domain": "VAULT.test", "reply_domain": "vault.TEST", "trusted_domain": "vault.test"}, True),
        ({"sender_domain": "vault.test", "reply_domain": "vault.test.example", "trusted_domain": "vault.test"}, False),
        ({"sender_domain": "vault-help.test", "reply_domain": "vault.test", "trusted_domain": "vault.test"}, False),
    ],
    (3, 2): [
        ({"digest": "A812B9E0c5d4", "mirror_digest": "a812b9e00000", "expected_prefix": "a812b9e0"}, True),
        ({"digest": "c7c0a812b9e0", "mirror_digest": "a812b9e00000", "expected_prefix": "A812B9E0"}, False),
        ({"digest": "a812b9e01234", "mirror_digest": "c7c0a812b9e0", "expected_prefix": "A812B9E0"}, False),
    ],
    (4, 2): [
        (EXPORT_REQUEST, True),
        ({**EXPORT_REQUEST, "role": "analyst", "approval_logged": True}, True),
        ({**EXPORT_REQUEST, "role": "analyst"}, False),
        ({**EXPORT_REQUEST, "export_bit": False}, False),
        ({**EXPORT_REQUEST, "account_active": False}, False),
    ],
    (5, 2): [
        (TIMELINE, True),
        ({**TIMELINE, "second": "verify", "evidence_required": False}, True),
        ({**TIMELINE, "second": "verify"}, False),
        ({**TIMELINE, "evidence_required": False}, False),
        ({**TIMELINE, "ticket_logged": False}, False),
    ],
}
EXTRA_CASES = {
    (1, 1): [({"encoded": "QUNDRVNTLVBPSU5ULUEx"}, "ACCESS-POINT-A1"), ({"encoded": ""}, "")],
    (1, 2): [
        ({"sender_domain": "office.test", "reply_domain": "OFFICE.test", "trusted_domain": "OFFICE.TEST"}, True),
        ({"sender_domain": "office.test", "reply_domain": "fake-office.test", "trusted_domain": "office.test"}, False),
    ],
    (3, 2): [
        ({"digest": "0af2b7e41c89", "mirror_digest": "0AF2B7E4ffff", "expected_prefix": "0AF2B7E4"}, True),
        ({"digest": "0af2b7e52c89", "mirror_digest": "0af2b7e52c89", "expected_prefix": "0af2b7e4"}, False),
    ],
    (4, 2): [
        ({**EXPORT_REQUEST, "role": "analyst", "approval_logged": True, "read_bit": False}, False),
        ({**EXPORT_REQUEST, "role": "analyst", "approval_logged": True, "account_active": False}, False),
        ({**EXPORT_REQUEST, "role": "guest", "approval_logged": True}, False),
    ],
    (5, 2): [
        ({**TIMELINE, "first": "report"}, False),
        ({**TIMELINE, "third": "archive"}, False),
        ({**TIMELINE, "second": "verify", "evidence_required": False, "ticket_logged": False}, False),
    ],
}


def lesson_key(puzzle):
    return puzzle.mission_id, puzzle.puzzle_order


def lesson_for(puzzle):
    return LESSONS.get(lesson_key(puzzle))


LESSON_FUNCTIONS = {
    (1, 1): frozenset({"decode64"}),
    (1, 2): frozenset({"lower"}),
    (3, 2): frozenset({"prefix8", "lower"}),
}


def skipped_cases(key, error, status):
    return {"error": error, "status": status, "passed": False, "cases": [
        {"inputs": inputs, "expected": expected, "passed": False, "status": "skipped"}
        for inputs, expected in PUBLIC_CASES[key]
    ]}

def run_cases(key, code, *, final=False):
    deadline = time.monotonic() + EVALUATION_SECONDS
    names = PUBLIC_CASES[key][0][0].keys()
    program = parse_program(
        code, names, LESSON_FUNCTIONS.get(key, ()), deadline, allow_or=key in {(4, 2), (5, 2)}
    )
    cases = []
    for inputs, expected in PUBLIC_CASES[key]:
        debug = []
        try:
            output = run_program(program, inputs, deadline, debug)
            passed = type(output) is type(expected) and output == expected
            cases.append(dict(inputs=inputs, expected=expected, output=output, passed=passed,
                              status="passed" if passed else "failed"))
        except ValueError as error:
            cases.append(dict(inputs=inputs, expected=expected, error=str(error), passed=False, status="error"))
        if debug:
            cases[-1]["debug"] = debug
    passed = all(case["passed"] for case in cases)
    if final and passed:
        try:
            passed = all(
                type(output := run_program(program, inputs, deadline, [])) is type(expected) and output == expected
                for inputs, expected in EXTRA_CASES[key]
            )
        except ValueError:
            passed = False
    error = None
    if final and not passed and all(case["passed"] for case in cases):
        error = "An additional test failed. Check that your expression works with any provided input."
    return {"error": error, "cases": cases, "passed": passed, "status": "passed" if passed else "failed"}
