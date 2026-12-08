"""Check the demo API and every playable puzzle with a fresh account."""

import pytest
from sqlalchemy.orm import Session

from learning import run_cases
from models import Puzzle
from security import hash_solution
from seed import DEMO_PUZZLES
from tests.test_gameplay import SOLUTIONS, new_agent, result, submit_puzzle


def test_demo_catalog_and_full_puzzle_progression(demo_client):
    client, _ = demo_client
    assert client.get("/").status_code == 200
    assert client.get("/api/health").status_code == 200
    assert client.get("/docs").status_code == 200
    assert client.get("/redoc").status_code == 200
    assert "/api/leaderboard" in client.get("/openapi.json").json()["paths"]
    assert client.get("/api/leaderboard").json()["entries"] == []
    catalog = client.get("/api/missions").json()
    assert [item["id"] for item in catalog] == [1, 2, 3, 4, 5]
    headers = new_agent(client)
    assert client.get("/api/me", headers=headers).json()["username"] == "fresh.agent"

    expected_score = 0
    for mission_id in (1, 2, 3, 4, 5):
        assert client.post(f"/api/missions/{mission_id}/start", headers=headers).status_code == 200
        detail = client.get(f"/api/missions/{mission_id}", headers=headers).json()
        for puzzle in detail["puzzles"]:
            puzzle_id = puzzle["id"]
            assert "solution" not in puzzle
            coding = puzzle_id in SOLUTIONS
            assert bool(puzzle.get("lesson")) == coding
            answer = next(item["answer"] for item in DEMO_PUZZLES if item["id"] == puzzle_id)
            if not coding:
                briefing = " ".join(puzzle[field] for field in ("title", "description", "instructions"))
                assert answer.casefold() not in briefing.casefold()
            correct = None if coding else answer
            wrong_answers = ('"ordinary wrong"',) if coding else ("ordinary wrong", "雪 🦆 [!?]")
            for rejected in wrong_answers:
                response = submit_puzzle(client, headers, puzzle_id, rejected)
                assert response.status_code == 200
                assert not result(response)["is_correct"]
            assert submit_puzzle(client, headers, puzzle_id, "x" * 4097).status_code == 422
            progress = client.get("/api/me/progress", headers=headers).json()
            assert progress["score"] == expected_score
            assert progress["missions"][mission_id - 1]["puzzles"][puzzle["puzzle_order"] - 1]["solution"] is None

            if coding:
                code_url = f"/api/puzzles/{puzzle_id}/code"
                bypass = client.post(f"/api/puzzles/{puzzle_id}/attempts", headers=headers,
                                     json={"answer": answer})
                assert bypass.status_code == 422
                blocked = client.post(code_url, headers=headers,
                                      json={"action": "run", "code": "unapproved(source)"})
                assert blocked.json()["status"] == "blocked"
                if puzzle_id == 6:
                    assert client.post(code_url, headers=headers, json={
                        "action": "save", "code": SOLUTIONS[puzzle_id],
                    }).json() == {"saved": True}
                assert client.post(code_url, headers=headers, json={
                    "action": "run", "code": SOLUTIONS[puzzle_id],
                }).json()["passed"]
                if puzzle_id == 8:
                    partial = (
                        'eligible_role = role == "auditor" or (role == "analyst" and approval_logged)\n'
                        'account_active and export_bit and eligible_role'
                    )
                    assert client.post(code_url, headers=headers, json={
                        "action": "run", "code": partial,
                    }).json()["passed"]
                    report = client.post(code_url, headers=headers, json={
                        "action": "submit", "code": partial,
                    }).json()
                    assert not report["passed"] and report["attempt"]["points_awarded"] == 0
                    assert len(report["cases"]) == 5
                assert client.get("/api/me/progress", headers=headers).json()["score"] == expected_score

            expected_score += puzzle["points"]
            solved = result(submit_puzzle(client, headers, puzzle_id, correct))
            assert solved["is_correct"] and solved["total_score"] == expected_score
            review = solved["mission"]["puzzles"][puzzle["puzzle_order"] - 1]["solution"]
            assert review["explanation"]
            if coding:
                assert run_cases((mission_id, puzzle["puzzle_order"]), review["answer"], final=True)["passed"]
            else:
                assert review["answer"] == answer
            repeat = result(submit_puzzle(client, headers, puzzle_id, correct))
            assert repeat["already_solved"] and repeat["points_awarded"] == 0

    for mission_id in (1, 2, 3, 4, 5):
        assert client.get(f"/api/missions/{mission_id}", headers=headers).status_code == 200
    assert client.post("/api/auth/logout-all", headers=headers).status_code == 204
    assert client.get("/api/me", headers=headers).status_code == 401


@pytest.mark.parametrize("puzzle", [p for p in DEMO_PUZZLES if p["mission_id"] in (3, 4)],
                         ids=lambda p: str(p["id"]))
def test_newly_playable_puzzle_fixture(demo_client, puzzle):
    _, engine = demo_client
    with Session(engine) as session:
        stored = session.get(Puzzle, puzzle["id"])
        assert stored.instructions == puzzle["instructions"]
        assert stored.solution_hash == hash_solution(puzzle["answer"])
        assert stored.solution_hash != hash_solution("wrong 🦆")


def test_demo_optional_routes_fail_closed_without_credentials(demo_client, monkeypatch):
    client, _ = demo_client
    for key in ("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "SMTP_HOST", "CYBERHEIST_MFA_KEYS"):
        monkeypatch.delenv(key, raising=False)
    headers = new_agent(client)
    assert client.get("/api/auth/google/start").status_code == 404
    assert client.get("/api/auth/google/callback").status_code == 404
    assert client.post("/api/auth/google/session").status_code == 404
    assert client.post("/api/auth/recovery/request", json={"email": "test@example.com"}).status_code == 404
    assert client.post("/api/auth/recovery/complete", json={
        "password": "temporary-demo-password", "token": "a" * 43,
    }).status_code == 404
    assert client.get("/api/auth/mfa", headers=headers).json() == {"available": False, "enabled": False}
    assert client.post("/api/auth/mfa/start", headers=headers, json={"password": "wrong"}).status_code == 403
    assert client.post("/api/auth/mfa/confirm", headers=headers, json={"code": "123456"}).status_code == 409
    assert client.post("/api/auth/mfa/disable", headers=headers, json={
        "password": "wrong", "code": "123456",
    }).status_code == 403
    assert client.post("/api/missions/1/start", headers=headers).status_code == 200
    assert client.post("/api/puzzles/1/hints/2", headers=headers).status_code == 409
    first_hint = client.post("/api/puzzles/1/hints/1", headers=headers)
    assert first_hint.status_code == 200
    assert first_hint.json()["coins"] == 17
    assert client.post("/api/puzzles/1/hints/1", headers=headers).json() == first_hint.json()
    progress = client.get("/api/me/progress", headers=headers).json()
    assert progress["missions"][0]["puzzles"][0]["purchased_hints"] == [
        first_hint.json()["hint"],
    ]
    assert client.post("/api/auth/logout", headers=headers).status_code == 204
