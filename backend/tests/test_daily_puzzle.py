from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta

import pytest

from daily_puzzle import GENERATORS
from models import DailyPuzzle


@pytest.mark.parametrize("reward, use_hint, earned", [(5, False, 5), (10, False, 10), (5, True, 2), (10, True, 5)])
def test_daily_reward_and_account_wide_completion(client, auth_headers, seeded_session, monkeypatch, reward, use_hint, earned):
    now = datetime(2026, 12, 10)
    monkeypatch.setattr("daily_puzzle.utc_now", lambda: now)
    path = "/api/daily-puzzle"
    assert client.get(path).status_code == 401
    other_session = client.post("/api/auth/login", json={
        "username": "nova.agent", "password": "dev-only-nova",
    }).json()["access_token"]
    other = {"Authorization": f"Bearer {other_session}"}
    start = client.get("/api/me/progress", headers=auth_headers).json()["coins"]
    puzzle = client.get(path, headers=auth_headers).json()
    assert "answer" not in puzzle and puzzle["hint"] is None and puzzle["explanation"] is None
    saved = seeded_session.get(DailyPuzzle, now.date())
    saved.reward = reward
    answer = saved.content["answer"]
    seeded_session.commit()

    body = {"day": puzzle["day"], "choice": (answer + 1) % len(puzzle["choices"])}
    for _ in range(4):
        wrong = client.post(f"{path}/answer", headers=auth_headers, json=body).json()
        assert not wrong["correct"] and wrong["coins_awarded"] is None
    if use_hint:
        hint = client.post(f"{path}/hint", headers=auth_headers, json={"day": puzzle["day"]}).json()
        assert hint["hint"] and hint["reward"] == earned
        assert client.get(path, headers=other).json()["hint"] == hint["hint"]

    body["choice"] = answer
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda headers: client.post(f"{path}/answer", headers=headers, json=body), (auth_headers, other)))
    results = [response.json() for response in responses]
    assert sum(result["correct"] for result in results) == 1
    assert all(result["coins_awarded"] == earned and result["explanation"] for result in results)
    assert client.get("/api/me/progress", headers=other).json()["coins"] == start + earned
    assert client.get(path, headers=other).json()["coins_awarded"] == earned
    late_hint = client.post(f"{path}/hint", headers=other, json={"day": puzzle["day"]}).json()
    assert late_hint["coins_awarded"] == earned and bool(late_hint["hint"]) == use_hint

    now += timedelta(days=1)
    assert client.post(f"{path}/answer", headers=other, json=body).status_code == 409
    tomorrow = client.get(path, headers=auth_headers).json()
    assert tomorrow["day"] != puzzle["day"] and tomorrow["prompt"] != puzzle["prompt"]
    assert tomorrow["coins_awarded"] is None and tomorrow["hint"] is None


@pytest.mark.parametrize("generate", GENERATORS)
def test_generated_puzzles_have_one_matching_choice(generate):
    for _ in range(20):
        prompt, choices, answer, hint, explanation = generate()
        assert prompt and hint and explanation
        assert len(set(choices)) == 4 and choices.count(answer) == 1
