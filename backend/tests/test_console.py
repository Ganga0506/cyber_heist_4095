"""Defensive regression coverage for the restricted console."""

from asyncio import CancelledError
from contextlib import ExitStack
from time import monotonic

import pytest
from fastapi import HTTPException

import console_guard
import gameplay
import learning
from console_expression import ConsoleRejected, ConsoleTimeout, parse_program, run_program
from console_guard import ConsoleGate
from tests.test_gameplay import new_agent

PATH = "/api/puzzles/1/code"
SOLUTION = "decode64(encoded)"


def start_lesson(client, name="fixture.agent"):
    headers = new_agent(client, name)
    assert client.post("/api/missions/1/start", headers=headers).status_code == 200
    return headers


def send_code(client, headers, action, code):
    return client.post(PATH, headers=headers, json={"action": action, "code": code})


@pytest.mark.parametrize("code", [
    "encoded.upper()", "unknown(encoded)", "lower(encoded)", "decode64(\u212fncoded)",
    "import os\nprint('fixture')", "print('fixture')\nunknown(encoded)",
    'encoded = "fixture"\nencoded', 'decode64 = "fixture"\ndecode64',
    "[encoded]", "encoded + encoded", "decode64(" * 13 + "encoded" + ")" * 13,
    r'"\ud800"',
])
def test_restricted_grammar_blocks_unsupported_constructs(client, code):
    headers = start_lesson(client)
    response = send_code(client, headers, "submit", code)
    assert response.status_code == 200
    result = response.json()
    assert result["error"] and result["status"] == "blocked"
    assert result["cases"] and all(case["status"] == "skipped" and "output" not in case for case in result["cases"])
    assert result["attempt"]["points_awarded"] == 0
    assert result["attempt"]["unlocked_mission_ids"] == []


@pytest.mark.parametrize(("code", "http_status"), [
    ("import os", 200),
    ("__import__('os')", 200),
    ("encoded.__class__", 200),
    ("open('fixture')", 200),
    ("lower(encoded)", 200),
    ("decode64(" * 13 + "encoded" + ")" * 13, 200),
    ("decode64(\u212fncoded)", 200),
    ("decode64(ｅncoded)", 200),
    ("decode64(encoded)\x00", 422),
    ("x" * 513, 422),
    ("\U0001f600" * 300, 422),
])
def test_rejected_source_never_reaches_evaluator(client, monkeypatch, code, http_status):
    headers = start_lesson(client)

    def unexpected_evaluation(*_args, **_kwargs):
        pytest.fail("Rejected source reached the evaluator")

    monkeypatch.setattr(learning, "run_program", unexpected_evaluation)
    response = send_code(client, headers, "run", code)
    assert response.status_code == http_status
    if http_status == 200:
        report = response.json()
        assert report["status"] in {"blocked", "syntax_error"}
        assert all(case["status"] == "skipped" for case in report["cases"])
    assert client.get("/api/me/progress", headers=headers).json()["score"] == 0


def test_bounded_source_and_runtime_values(client):
    headers = start_lesson(client)
    for code in ("x" * 513, "\u00e9" * 512 + "x", "\U0001f600" * 300):
        assert send_code(client, headers, "save", code).status_code == 422
    result = send_code(client, headers, "run", "decode64(True)").json()
    assert all(case["error"] == "decode64 needs a text input" for case in result["cases"])
    result = send_code(client, headers, "run", SOLUTION).json()
    assert result["passed"]
    assert result["cases"][-1]["output"] == "<note>"


def test_kill_switch_and_deadline_preserve_drafts_and_scores(client, monkeypatch, caplog):
    headers = start_lesson(client)
    other = start_lesson(client, "other.agent")
    monkeypatch.setenv("CYBERHEIST_CONSOLE_MODE", "disabled")
    assert send_code(client, headers, "save", "initial draft").json() == {"saved": True}
    assert send_code(client, headers, "submit", SOLUTION).status_code == 503

    monkeypatch.setenv("CYBERHEIST_CONSOLE_MODE", "unexpected")
    assert send_code(client, headers, "run", SOLUTION).status_code == 503
    monkeypatch.setenv("CYBERHEIST_CONSOLE_MODE", "simulation")
    real_runner = gameplay.run_cases

    def timeout(*args, **kwargs):
        raise ConsoleTimeout

    monkeypatch.setattr(gameplay, "run_cases", timeout)
    assert send_code(client, headers, "submit", SOLUTION).status_code == 503
    assert "console_evaluation_stopped reason=deadline" in caplog.text
    assert SOLUTION not in caplog.text
    progress = client.get("/api/me/progress", headers=headers).json()
    assert progress["score"] == 0
    assert progress["missions"][0]["puzzles"][0]["draft"] == "initial draft"
    assert client.get("/api/me/progress", headers=other).json()["missions"][0]["puzzles"][0]["draft"] is None

    monkeypatch.setattr(gameplay, "run_cases", real_runner)
    assert send_code(client, headers, "run", SOLUTION).json()["passed"]


def test_account_quota_concurrency_and_interrupted_cleanup(monkeypatch):
    monkeypatch.setattr(console_guard, "REQUESTS_PER_USER", 2)
    gate = ConsoleGate()
    with pytest.raises(CancelledError):
        with gate.admit(1, execute=True):
            with pytest.raises(HTTPException) as busy:
                with gate.admit(1, execute=True):
                    pytest.fail("Same-account request was admitted twice")
            assert busy.value.status_code == 429
            raise CancelledError
    with gate.admit(1, execute=True):
        pass
    with pytest.raises(HTTPException) as exhausted:
        with gate.admit(1, execute=False):
            pytest.fail("Account quota was bypassed")
    assert exhausted.value.status_code == 429
    with ExitStack() as stack:
        for user_id in range(2, 2 + console_guard.MAX_ACTIVE):
            stack.enter_context(gate.admit(user_id, execute=True))
        with pytest.raises(HTTPException) as full:
            with gate.admit(20, execute=True):
                pytest.fail("Console admitted work beyond global capacity")
        assert full.value.status_code == 429
    with gate.admit(20, execute=True):
        pass


def test_multiline_debug_output_and_scoring(client):
    headers = start_lesson(client)
    debug_only = send_code(client, headers, "submit", 'print("<em>Hello</em>")').json()
    assert debug_only["attempt"]["points_awarded"] == 0
    assert all(case["debug"] == ["<em>Hello</em>"] and "final expression" in case["error"]
               for case in debug_only["cases"])

    code = 'decoded = decode64(encoded)\nprint(decoded)\nreturn decoded'
    report = send_code(client, headers, "run", code).json()
    assert report["passed"]
    assert [case["debug"] for case in report["cases"]] == [["HELLO"], ["NOTE"], ["<note>"]]
    assert client.get("/api/me/progress", headers=headers).json()["score"] == 0
    submitted = send_code(client, headers, "submit", code).json()
    assert submitted["attempt"]["is_correct"]
    assert submitted["cases"] == report["cases"]


def test_evaluator_checks_deadline_tree_size_and_expanding_output():
    params = ({"sender_domain"}, {"lower"})
    with pytest.raises(ConsoleTimeout):
        parse_program("sender_domain", *params, monotonic() - 1)
    tree = "True"
    for _ in range(5):
        tree = f"({tree} == {tree})"
    with pytest.raises(ConsoleRejected, match="Simplify"):
        parse_program(tree, *params, monotonic() + 1)
    program = parse_program('lower("' + "\u0130" * 200 + '")', *params, monotonic() + 1)
    with pytest.raises(ConsoleRejected, match="512-byte"):
        run_program(program, {}, monotonic() + 1, [])
    program = parse_program("print(sender_domain)\nprint(sender_domain)\nTrue", *params, monotonic() + 1)
    debug = []
    with pytest.raises(ValueError, match="Debug output exceeds"):
        run_program(program, {"sender_domain": "x" * 512}, monotonic() + 1, debug)
    assert len(debug) == 1


def test_policy_threshold_logs_a_single_aggregate_event(caplog):
    gate = ConsoleGate()
    for _ in range(20):
        gate.policy_rejection()
    assert caplog.messages == ["console_policy_rejections threshold=10 window_seconds=60"]
