"""Leaderboard coverage using only accounts created through the public API."""

from concurrent.futures import ThreadPoolExecutor

from seed import DEMO_PUZZLES
from tests.test_gameplay import new_agent, result, submit_puzzle


def test_fresh_accounts_rank_with_ties_and_retry_safe_scoring(demo_client):
    client, _ = demo_client
    assert client.get("/api/leaderboard").json()["entries"] == []
    players = {name: new_agent(client, name) for name in ("tied.z", "tied.a", "score.leader")}
    for headers in players.values():
        assert client.post("/api/missions/1/start", headers=headers).status_code == 200
        assert result(submit_puzzle(client, headers, 1, None))["is_correct"]

    leader = players["score.leader"]
    assert result(submit_puzzle(client, leader, 2, None))["is_correct"]
    assert client.post("/api/missions/2/start", headers=leader).status_code == 200
    assert not result(submit_puzzle(client, leader, 3, "wrong 🦆"))["is_correct"]
    puzzle = next(item for item in DEMO_PUZZLES if item["id"] == 3)
    with ThreadPoolExecutor(max_workers=2) as pool:
        attempts = list(pool.map(lambda _: result(submit_puzzle(client, leader, 3, puzzle["answer"])), range(2)))
    assert sorted(attempt["points_awarded"] for attempt in attempts) == [0, puzzle["points"]]
    assert result(submit_puzzle(client, leader, 3, puzzle["answer"]))["points_awarded"] == 0

    entries = client.get("/api/leaderboard").json()["entries"]
    assert [entry["username"] for entry in entries] == ["score.leader", "tied.a", "tied.z"]
    for rank, entry in enumerate(entries, 1):
        assert set(entry) == {"rank", "username", "score", "puzzles_solved", "coins_earned"}
        assert entry["rank"] == rank
        headers = players[entry["username"]]
        progress = client.get("/api/me/progress", headers=headers).json()
        assert entry["score"] == progress["score"]
        assert entry["puzzles_solved"] == (3 if rank == 1 else 1)
    assert entries[1]["coins_earned"] == entries[2]["coins_earned"]
