"""Leaderboard coverage using only accounts created through the public API."""

from concurrent.futures import ThreadPoolExecutor

from sqlalchemy.orm import Session

from economy import CHALLENGES
from models import HintPurchase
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
        assert set(entry) == {"rank", "username", "score", "puzzles_solved", "net_coins"}
        assert entry["rank"] == rank
        headers = players[entry["username"]]
        progress = client.get("/api/me/progress", headers=headers).json()
        assert entry["score"] == progress["score"]
        assert entry["puzzles_solved"] == (3 if rank == 1 else 1)
    assert entries[1]["net_coins"] == entries[2]["net_coins"]


def test_hint_purchase_changes_net_coins_using_recorded_price(demo_client, monkeypatch):
    client, engine = demo_client
    headers = new_agent(client, "hint.buyer")
    new_agent(client, "zero.agent")

    def ranking():
        return [row["username"] for row in client.get("/api/leaderboard").json()["entries"]]

    def balances():
        entry = next(row for row in client.get("/api/leaderboard").json()["entries"]
                     if row["username"] == "hint.buyer")
        wallet = client.get("/api/me/progress", headers=headers).json()["coins"]
        assert entry["net_coins"] == wallet - 20
        return entry["net_coins"], wallet

    assert balances() == (0, 20)
    assert ranking() == ["hint.buyer", "zero.agent"]
    assert client.post("/api/missions/1/start", headers=headers).status_code == 200
    purchase = client.post("/api/puzzles/1/hints/1", headers=headers)
    assert purchase.status_code == 200
    assert purchase.json()["coins"] == 17
    assert balances() == (-3, 17)
    assert ranking() == ["zero.agent", "hint.buyer"]

    # A later catalog price change must not alter what this player paid.
    reward, prices, hints = CHALLENGES[(1, 1)]
    monkeypatch.setitem(CHALLENGES, (1, 1), (reward, (9, *prices[1:]), hints))
    retry = client.post("/api/puzzles/1/hints/1", headers=headers)
    assert retry.status_code == 200
    assert retry.json() == purchase.json()
    with Session(engine) as db:
        assert db.query(HintPurchase.price).one()[0] == 3
    assert balances() == (-3, 17)

    assert result(submit_puzzle(client, headers, 1, None))["coins_awarded"] == 6
    assert balances() == (3, 23)
    assert ranking() == ["hint.buyer", "zero.agent"]


def test_net_coin_ties_use_solved_puzzles_then_username(demo_client):
    client, engine = demo_client
    players = {name: new_agent(client, name) for name in ("tied.b", "tied.a", "solved.first")}
    solved = players["solved.first"]
    assert client.post("/api/missions/1/start", headers=solved).status_code == 200
    assert result(submit_puzzle(client, solved, 1, None))["coins_awarded"] == 6

    # Simulate a historical hint bought for six coins, balancing this solve.
    user_id = client.get("/api/me", headers=solved).json()["id"]
    with Session(engine) as db:
        db.add(HintPurchase(user_id=user_id, puzzle_id=1, hint_index=0, price=6))
        db.commit()

    entries = client.get("/api/leaderboard").json()["entries"]
    assert [row["username"] for row in entries] == ["solved.first", "tied.a", "tied.b"]
    assert [row["net_coins"] for row in entries] == [0, 0, 0]
    assert [row["puzzles_solved"] for row in entries] == [1, 0, 0]
    assert [row["rank"] for row in entries] == [1, 2, 3]
    for row in entries:
        wallet = client.get("/api/me/progress", headers=players[row["username"]]).json()["coins"]
        assert row["net_coins"] == wallet - 20
