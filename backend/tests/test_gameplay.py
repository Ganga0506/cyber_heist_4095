"""Exercise the complete browser API flow against an isolated database."""

from datetime import timedelta
from concurrent.futures import ThreadPoolExecutor

import pytest

from gameplay import token_digest
from models import AuthSession, HintPurchase, Mission, Puzzle, PuzzleAttempt, UserProgress, utc_now
from seed import DEMO_PUZZLES, seed


def new_agent(client, name="fresh.agent"):
    body = {"username": name, "email": name + "@example.com", "password": "fresh-password-123"}
    response = client.post("/api/auth/register", json=body)
    assert response.status_code == 201, response.text
    assert set(response.json()) == {"id", "username"}
    response = client.post("/api/auth/login", json={"username": name, "password": body["password"]})
    assert response.status_code == 200, response.text
    return {"Authorization": "Bearer " + response.json()["access_token"]}


SOLUTIONS = {
    1: "decode64(encoded)",
    2: "lower(sender_domain) == lower(trusted_domain) and lower(reply_domain) == lower(trusted_domain)",
    6: (
        'reference = lower(expected_prefix)\n'
        'primary_matches = lower(prefix8(digest)) == reference\n'
        'mirror_matches = lower(prefix8(mirror_digest)) == reference\n'
        'primary_matches and mirror_matches'
    ),
    8: (
        'has_permissions = read_bit and export_bit\n'
        'eligible_role = role == "auditor" or (role == "analyst" and approval_logged)\n'
        'account_active and has_permissions and eligible_role'
    ),
    10: (
        'preserve_path = evidence_required and second == "preserve"\n'
        'verify_path = evidence_required == False and second == "verify"\n'
        'starts_and_ends = first == "isolate" and third == "report"\n'
        'starts_and_ends and ticket_logged and (preserve_path or verify_path)'
    ),
}


def submit_puzzle(client, headers, puzzle_id, answer):
    if puzzle_id in SOLUTIONS:
        code = SOLUTIONS[puzzle_id] if answer is None else answer
        return client.post(f"/api/puzzles/{puzzle_id}/code", headers=headers,
                           json={"action": "submit", "code": code})
    return client.post(f"/api/puzzles/{puzzle_id}/attempts", headers=headers,
                       json={"answer": answer})


def result(response):
    data = response.json()
    return data.get("attempt", data)


def reach_mission(client, headers, mission_id):
    for previous in range(1, mission_id):
        assert client.post(f"/api/missions/{previous}/start", headers=headers).status_code == 200
        for puzzle in (row for row in DEMO_PUZZLES if row["mission_id"] == previous):
            answer = None if puzzle["id"] in SOLUTIONS else puzzle["answer"]
            assert result(submit_puzzle(client, headers, puzzle["id"], answer))["is_correct"]


def test_fresh_campaign_and_repeat_scoring(client):
    headers = new_agent(client)
    progress = client.get("/api/me/progress", headers=headers).json()
    assert progress["score"] == 0
    assert [m["status"] for m in progress["missions"]] == ["available", "locked", "locked", "locked", "locked"]
    assert client.get("/api/me", headers=headers).json()["username"] == "fresh.agent"
    assert client.get("/api/missions/2", headers=headers).status_code == 403
    assert client.post("/api/puzzles/1/attempts", headers=headers, json={"answer": "wrong"}).status_code == 409
    total = 0
    rewards = iter((6, 9, 12, 15, 16, 16, 17, 17, 18, 21))
    for mission_id, next_id in [(1, 2), (2, 3), (3, 4), (4, 5), (5, None)]:
        if next_id:
            assert client.post(f"/api/missions/{next_id}/start", headers=headers).status_code == 403
        if mission_id < 5:
            assert client.get("/api/missions/5", headers=headers).status_code == 403
        assert client.post(f"/api/missions/{mission_id}/start", headers=headers).status_code == 200
        detail = client.get(f"/api/missions/{mission_id}", headers=headers)
        assert detail.status_code == 200, detail.text
        for puzzle in detail.json()["puzzles"]:
            puzzle_id = puzzle["id"]
            wrong = submit_puzzle(client, headers, puzzle_id, "definitely wrong")
            assert wrong.status_code == 200, wrong.text
            assert not result(wrong)["is_correct"]
            assert result(wrong)["points_awarded"] == 0
            assert result(wrong)["unlocked_mission_ids"] == []
            answer = next(p["answer"] for p in DEMO_PUZZLES if p["id"] == puzzle["id"])
            submission = submit_puzzle(client, headers, puzzle_id, None if puzzle_id in SOLUTIONS else "  " + answer.upper() + "  ")
            assert submission.status_code == 200, submission.text
            assert result(submission)["is_correct"]
            assert result(submission)["points_awarded"] == puzzle["points"]
            assert result(submission)["coins_awarded"] == next(rewards) + (10 if puzzle["puzzle_order"] == 2 else 0)
            total += puzzle["points"]
            if puzzle["puzzle_order"] == 1:
                saved = client.get("/api/me/progress", headers=headers).json()["missions"][mission_id - 1]
                assert saved["status"] == "in_progress"
                assert [p["solved"] for p in saved["puzzles"]] == [True, False]
                assert client.post(f"/api/missions/{mission_id}/start", headers=headers).json() == saved
            repeat = result(submit_puzzle(client, headers, puzzle_id, None if puzzle_id in SOLUTIONS else answer))
            assert repeat["already_solved"] and repeat["points_awarded"] == 0
            assert repeat["total_score"] == total
            assert repeat["coins_awarded"] == 0
        assert result(submission)["mission"]["status"] == "completed"
        assert result(submission)["unlocked_mission_ids"] == ([next_id] if next_id else [])
        timestamp = result(submission)["mission"]["completed_at"]
        assert timestamp.endswith("Z")
        resumed = client.post(f"/api/missions/{mission_id}/start", headers=headers).json()
        assert resumed["completed_at"] == timestamp
    score = next(r for r in client.get("/api/leaderboard").json()["entries"] if r["username"] == "fresh.agent")
    assert score["puzzles_solved"] == 10
    assert client.get("/api/leaderboard", headers=headers).json()["me"]["rank"] == 1
    assert client.get("/api/me/progress", headers=headers).json()["score"] == total
    assert client.get("/api/me/progress", headers=headers).json()["coins"] - 20 == 197
    assert client.get("/api/me/progress", headers=headers).json()["coins"] == 217
    assert client.post("/api/auth/logout", headers=headers).status_code == 204
    assert client.get("/api/me", headers=headers).status_code == 401
    login = client.post("/api/auth/login", json={"username": "fresh.agent", "password": "fresh-password-123"}).json()
    assert client.get("/api/me/progress", headers={"Authorization": "Bearer " + login["access_token"]}).json()["score"] == total


@pytest.mark.parametrize("final_status", ["available", "in_progress", "completed"])
def test_catalog_upgrade_preserves_final_heist(client, seeded_session, final_status):
    seeded_session.query(Mission).filter(Mission.mission_order.in_((3, 4))).update(
        {Mission.is_mvp: False, Mission.description: "Original preview"}
    )
    seeded_session.commit()
    headers = new_agent(client, "returning.agent")

    def start(mission_id):
        return client.post(f"/api/missions/{mission_id}/start", headers=headers)

    def solve(puzzle_id):
        puzzle = next(p for p in DEMO_PUZZLES if p["id"] == puzzle_id)
        response = submit_puzzle(client, headers, puzzle_id, puzzle["answer"] if puzzle_id not in SOLUTIONS else None)
        assert response.status_code == 200
        assert result(response)["is_correct"]
        return result(response)

    def progress():
        return client.get("/api/me/progress", headers=headers).json()

    def ranking():
        return next(row for row in client.get("/api/leaderboard").json()["entries"]
                    if row["username"] == "returning.agent")

    for mission_id, puzzle_ids in [(1, (1, 2)), (2, (3, 4))]:
        assert start(mission_id).status_code == 200
        for puzzle_id in puzzle_ids:
            solve(puzzle_id)
    assert start(3).status_code == 403
    if final_status != "available":
        assert start(5).status_code == 200
        solve(9)
    if final_status == "completed":
        solve(10)
    before = progress()
    assert before["missions"][4]["status"] == final_status
    before_ranking = ranking()
    legacy_puzzle = seeded_session.get(Puzzle, 9)
    legacy_puzzle.instructions = "Original vault instructions."
    seeded_session.commit()
    counts = [seeded_session.query(model).count() for model in (Mission, UserProgress, PuzzleAttempt)]
    for _ in range(2):
        seed(seeded_session, demo=False)
        assert seeded_session.get(Puzzle, 9).instructions == DEMO_PUZZLES[8]["instructions"]
        after = progress()
        assert [m["status"] for m in after["missions"][2:4]] == ["available", "locked"]
        assert after["missions"][4] == before["missions"][4]
        assert after["score"] == before["score"] and after["coins"] == before["coins"]
        assert ranking() == before_ranking
        assert [seeded_session.query(model).count() for model in (Mission, UserProgress, PuzzleAttempt)] == counts

    for mission_id in (3, 4, 5):
        summary = client.get("/api/missions").json()[mission_id - 1]
        assert summary["is_mvp"] and summary["description"] != "Original preview"
    assert client.get("/api/missions/5", headers=headers).status_code == 200
    assert start(5).status_code == 200
    if final_status == "completed":
        replay = solve(9)
        assert replay["already_solved"] and replay["points_awarded"] == replay["coins_awarded"] == 0
        assert progress()["missions"][4] == before["missions"][4]
        assert ranking() == before_ranking


def test_validation_isolation_and_expiration(client, seeded_session):
    headers = new_agent(client)
    other = new_agent(client, "other.agent")
    assert client.post("/api/auth/register", json={"username": "FRESH.AGENT", "email": "different@example.com", "password": "fresh-password-123"}).status_code == 409
    assert client.post("/api/auth/register", json={"username": "bad name", "email": "bad", "password": "short"}).status_code == 422
    assert client.post("/api/auth/login", json={"username": "unknown", "password": "bad"}).status_code == 401
    assert client.get("/api/missions/1").status_code == 401
    assert client.post("/api/missions/3/start", headers=headers).status_code == 403
    assert client.post("/api/missions/999/start", headers=headers).status_code == 404
    assert client.post("/api/puzzles/999/attempts", headers=headers, json={"answer": "test"}).status_code == 404
    client.post("/api/missions/1/start", headers=headers)
    for body in [{"answer": "   "}, {"answer": "test", "score": 999}, {"answer": 123}]:
        assert client.post("/api/puzzles/1/attempts", headers=headers, json=body).status_code == 422
    assert client.get("/api/me/progress", headers=other).json()["missions"][0]["status"] == "available"
    token = headers["Authorization"].split()[1]
    stored = seeded_session.get(AuthSession, token_digest(token))
    stored.expires_at = utc_now() - timedelta(seconds=1)
    seeded_session.commit()
    assert client.get("/api/me", headers=headers).status_code == 401


def test_cors_accepts_post(client):
    response = client.options("/api/auth/login", headers={
        "Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type,authorization",
    })
    assert response.status_code == 200


def test_simultaneous_correct_answers_award_once(client):
    headers = new_agent(client)
    client.post("/api/missions/1/start", headers=headers)
    def submit(_):
        return submit_puzzle(client, headers, 1, None)
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(submit, range(2)))
    responses = [submit(None) if response.status_code == 429 else response for response in responses]
    assert all(r.status_code == 200 for r in responses)
    assert sorted(result(r)["points_awarded"] for r in responses) == [0, 100]
    assert client.get("/api/me/progress", headers=headers).json()["score"] == 100


@pytest.mark.parametrize("field,value", [
    ("user_id", 1), ("is_correct", True), ("score", 99999),
    ("points_awarded", 99999), ("status", "completed"),
])
def test_attempt_rejects_client_controlled_game_state(client, field, value):
    headers = new_agent(client)
    client.post("/api/missions/1/start", headers=headers)
    response = client.post("/api/puzzles/1/code", headers=headers,
                           json={"action": "submit", "code": SOLUTIONS[1], field: value})
    assert response.status_code == 422
    progress = client.get("/api/me/progress", headers=headers).json()
    assert progress["score"] == 0
    assert not any(p["solved"] for p in progress["missions"][0]["puzzles"])
    assert progress["missions"][1]["status"] == "locked"


def test_partial_mission_survives_logout_and_resume(client):
    headers = new_agent(client)
    client.post("/api/missions/1/start", headers=headers)
    response = submit_puzzle(client, headers, 1, None)
    assert response.status_code == 200
    before = client.get("/api/me/progress", headers=headers).json()
    assert before["missions"][0]["status"] == "in_progress"
    assert [p["solved"] for p in before["missions"][0]["puzzles"]] == [True, False]
    assert client.post("/api/auth/logout", headers=headers).status_code == 204
    login = client.post("/api/auth/login", json={
        "username": "fresh.agent", "password": "fresh-password-123",
    }).json()
    headers = {"Authorization": "Bearer " + login["access_token"]}
    resumed = client.post("/api/missions/1/start", headers=headers)
    assert resumed.status_code == 200
    assert resumed.json() == before["missions"][0]
    assert client.get("/api/me/progress", headers=headers).json() == before


def test_answers_and_locked_attempts_preserve_other_player_progress(client):
    headers = new_agent(client)
    other = new_agent(client, "other.agent")
    other_before = client.get("/api/me/progress", headers=other).json()
    client.post("/api/missions/1/start", headers=headers)
    for puzzle in (p for p in DEMO_PUZZLES if p["mission_id"] == 1):
        response = submit_puzzle(client, headers, puzzle["id"], None)
        assert response.status_code == 200
    assert client.get("/api/me/progress", headers=headers).json()["missions"][1]["status"] == "available"
    locked_puzzle = next(p for p in DEMO_PUZZLES if p["mission_id"] == 2)
    response = client.post(f"/api/puzzles/{locked_puzzle['id']}/attempts", headers=other,
                           json={"answer": locked_puzzle["answer"]})
    assert response.status_code == 403
    assert client.get("/api/me/progress", headers=other).json() == other_before


def test_coding_lesson_feedback_drafts_and_replay(client):
    headers = new_agent(client)
    other = new_agent(client, "other.agent")
    client.post("/api/missions/1/start", headers=headers)

    def code(action, source, puzzle_id=1):
        return client.post(f"/api/puzzles/{puzzle_id}/code", headers=headers,
                           json={"action": action, "code": source})

    assert code("run", SOLUTIONS[2], puzzle_id=2).status_code == 403
    raw_answer = client.post("/api/puzzles/1/attempts", headers=headers,
                             json={"answer": DEMO_PUZZLES[0]["answer"]})
    assert raw_answer.status_code == 422
    invalid = code("run", "decode64(").json()
    assert invalid["status"] == "syntax_error"
    assert all(case["status"] == "skipped" for case in invalid["cases"])
    starter = 'decode64("SEVMTE8=")'
    report = code("run", starter).json()
    assert [case["passed"] for case in report["cases"]] == [True, False, False]
    assert report["cases"][1]["output"] == "HELLO"
    assert code("save", "").json() == {"saved": True}
    assert code("run", SOLUTIONS[1]).json()["passed"]
    saved = client.get("/api/me/progress", headers=headers).json()
    assert saved["score"] == 0
    assert saved["missions"][0]["puzzles"][0]["draft"] == SOLUTIONS[1]
    assert client.get("/api/me/progress", headers=other).json()["missions"][0]["puzzles"][0]["draft"] is None
    assert code("submit", SOLUTIONS[1]).json()["attempt"]["is_correct"]
    assert code("run", starter).json()["cases"][0]["passed"]
    partial = "lower(sender_domain) == trusted_domain and lower(reply_domain) == trusted_domain"
    assert code("run", partial, puzzle_id=2).json()["passed"]
    final = code("submit", partial, puzzle_id=2).json()
    assert "additional test failed" in final["error"]
    assert final["attempt"]["points_awarded"] == 0
    assert code("submit", SOLUTIONS[2], puzzle_id=2).json()["attempt"]["unlocked_mission_ids"] == [2]


def test_hint_wallet_is_private_and_retry_safe(client):
    headers = new_agent(client)
    other = new_agent(client, "other.agent")
    client.post("/api/missions/1/start", headers=headers)
    detail = client.get("/api/missions/1", headers=headers).json()
    assert detail["puzzles"][0]["lesson"]["hint_count"] == 3
    assert "hints" not in detail["puzzles"][0]["lesson"]
    assert client.post("/api/puzzles/1/hints/2", headers=headers).status_code == 409
    assert client.post("/api/puzzles/2/hints/1", headers=headers).status_code == 403
    assert client.get("/api/me/progress", headers=headers).json()["coins"] == 20

    def purchase(_):
        return client.post("/api/puzzles/1/hints/1", headers=headers)

    with ThreadPoolExecutor(max_workers=2) as pool:
        first, retry = pool.map(purchase, range(2))
    assert first.status_code == retry.status_code == 200
    assert first.json() == retry.json()
    assert first.json()["coins"] == 17
    saved = client.get("/api/me/progress", headers=headers).json()
    assert saved["missions"][0]["puzzles"][0]["purchased_hints"] == [first.json()["hint"]]
    assert saved["missions"][0]["puzzles"][0]["hint_prices"] == [3, 5, 8]
    assert saved["missions"][0]["puzzles"][1]["hint_prices"] == [4, 7, 10]
    assert client.post("/api/puzzles/1/hints/2", headers=headers).json()["coins"] == 12
    assert client.post("/api/puzzles/1/hints/3", headers=headers).json()["coins"] == 4
    assert client.post("/api/puzzles/1/hints/4", headers=headers).status_code == 404
    assert result(submit_puzzle(client, headers, 1, None))["coins_awarded"] == 6
    assert client.post("/api/puzzles/2/hints/1", headers=headers).json()["coins"] == 6
    assert client.post("/api/puzzles/2/hints/2", headers=headers).status_code == 409
    assert result(submit_puzzle(client, headers, 2, None))["coins_awarded"] == 19
    client.post("/api/missions/2/start", headers=headers)
    assert client.post("/api/puzzles/3/hints/1", headers=headers).json()["coins"] == 20
    other_progress = client.get("/api/me/progress", headers=other).json()
    assert other_progress["coins"] == 20
    assert other_progress["missions"][0]["puzzles"][0]["purchased_hints"] == []


@pytest.mark.parametrize(("puzzle_id", "mission_id", "prices", "reward"), [
    (5, 3, [6, 11, 17], 16),
    (6, 3, [6, 12, 17], 16),
    (7, 4, [6, 12, 18], 17),
    (8, 4, [6, 12, 19], 17),
])
def test_mission_three_and_four_hints_are_ordered_and_retry_safe(
    client, seeded_session, puzzle_id, mission_id, prices, reward,
):
    headers = new_agent(client)
    path = f"/api/puzzles/{puzzle_id}/hints"
    assert client.post(f"{path}/1", headers=headers).status_code == 403
    reach_mission(client, headers, mission_id)
    assert client.post(f"{path}/1", headers=headers).status_code == 409
    assert client.post(f"/api/missions/{mission_id}/start", headers=headers).status_code == 200
    if puzzle_id % 2 == 0:
        assert client.post(f"{path}/1", headers=headers).status_code == 403
        previous = next(row for row in DEMO_PUZZLES if row["id"] == puzzle_id - 1)
        assert result(submit_puzzle(client, headers, previous["id"], previous["answer"]))["is_correct"]

    detail = client.get(f"/api/missions/{mission_id}", headers=headers).json()
    puzzle_order = 1 if puzzle_id % 2 else 2
    lesson = detail["puzzles"][puzzle_order - 1].get("lesson")
    if lesson:
        assert lesson["hint_count"] == 3
        assert "hints" not in lesson
    progress = client.get("/api/me/progress", headers=headers).json()
    saved = progress["missions"][mission_id - 1]["puzzles"][puzzle_order - 1]
    assert saved["coin_reward"] == reward
    assert saved["hint_prices"] == prices
    assert saved["purchased_hints"] == []
    assert client.post(f"{path}/2", headers=headers).status_code == 409
    balance = progress["coins"]
    purchased = []
    for number, price in enumerate(prices, 1):
        response = client.post(f"{path}/{number}", headers=headers)
        assert response.status_code == 200
        balance -= price
        assert response.json()["coins"] == balance
        purchased.append(response.json()["hint"])
        assert purchased[-1]
        assert client.post(f"{path}/{number}", headers=headers).json() == response.json()
    assert client.post(f"{path}/4", headers=headers).status_code == 404
    progress = client.get("/api/me/progress", headers=headers).json()
    assert progress["coins"] == balance
    assert progress["missions"][mission_id - 1]["puzzles"][puzzle_order - 1]["purchased_hints"] == purchased
    user_id = client.get("/api/me", headers=headers).json()["id"]
    assert [row.price for row in seeded_session.query(HintPurchase).filter_by(
        user_id=user_id, puzzle_id=puzzle_id,
    ).order_by(HintPurchase.hint_index)] == prices


@pytest.mark.parametrize(("mission_id", "puzzle_id"), [(3, 5), (4, 7)])
def test_new_hint_purchase_lowers_rank(client, mission_id, puzzle_id):
    alpha = new_agent(client, "alpha.shop")
    beta = new_agent(client, "beta.shop")
    for headers in (alpha, beta):
        reach_mission(client, headers, mission_id)
        assert client.post(f"/api/missions/{mission_id}/start", headers=headers).status_code == 200
    before = client.get("/api/leaderboard", headers=alpha).json()
    names = [entry["username"] for entry in before["entries"]]
    assert names.index("alpha.shop") < names.index("beta.shop")
    wallet = client.get("/api/me/progress", headers=alpha).json()["coins"]

    purchase = client.post(f"/api/puzzles/{puzzle_id}/hints/1", headers=alpha)
    assert purchase.status_code == 200
    assert purchase.json()["coins"] == wallet - 6
    assert client.get("/api/me/progress", headers=alpha).json()["coins"] == wallet - 6
    after = client.get("/api/leaderboard", headers=alpha).json()
    names = [entry["username"] for entry in after["entries"]]
    assert names.index("beta.shop") < names.index("alpha.shop")
    assert after["me"]["rank"] > before["me"]["rank"]
    assert after["me"]["rank_up_message"] == "Solve your next puzzle to rank up."
    assert all(set(entry) == {"rank", "username", "puzzles_solved"} for entry in after["entries"])


@pytest.mark.parametrize(("mission_id", "puzzle_id", "price"), [
    (1, 1, 3), (3, 5, 6), (4, 7, 6),
])
def test_hint_purchase_rejects_unexpected_fields(client, seeded_session, mission_id, puzzle_id, price):
    headers = new_agent(client)
    reach_mission(client, headers, mission_id)
    assert client.post(f"/api/missions/{mission_id}/start", headers=headers).status_code == 200
    path = f"/api/puzzles/{puzzle_id}/hints/1"
    balance = client.get("/api/me/progress", headers=headers).json()["coins"]
    for unexpected in ({"price": 0}, {"hint": "free"}):
        assert client.post(path, headers=headers, json=unexpected).status_code == 422
    assert client.get("/api/me/progress", headers=headers).json()["coins"] == balance
    user_id = client.get("/api/me", headers=headers).json()["id"]
    assert seeded_session.query(HintPurchase).filter_by(user_id=user_id, puzzle_id=puzzle_id).count() == 0
    assert client.post(path, headers=headers).json()["coins"] == balance - price
