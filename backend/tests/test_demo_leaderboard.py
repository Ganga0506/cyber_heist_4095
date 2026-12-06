"""Leaderboard coverage using temporary databases and public gameplay routes."""

from concurrent.futures import ThreadPoolExecutor
from types import SimpleNamespace

from sqlalchemy.orm import Session

from economy import CHALLENGES
from gameplay import coin_balance
from main import rank_up_message
from models import HintPurchase, User
from seed import DEMO_PUZZLES
from tests.test_gameplay import new_agent, result, submit_puzzle


def ranking(client, headers=None):
    response = client.get("/api/leaderboard", headers=headers or {})
    assert response.status_code == 200
    data = response.json()
    assert set(data) == {"entries", "me"}
    assert all(set(row) == {"rank", "username", "puzzles_solved"} for row in data["entries"])
    if data["me"] is not None:
        assert set(data["me"]) == {"rank", "total_players", "rank_up_message"}
    return data


def test_fresh_accounts_rank_with_ties_and_retry_safe_scoring(demo_client):
    client, engine = demo_client
    assert ranking(client) == {"entries": [], "me": None}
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

    entries = ranking(client)["entries"]
    assert [entry["username"] for entry in entries] == ["score.leader", "tied.a", "tied.z"]
    for rank, entry in enumerate(entries, 1):
        assert entry["rank"] == rank
        headers = players[entry["username"]]
        progress = client.get("/api/me/progress", headers=headers).json()
        assert entry["puzzles_solved"] == progress["puzzles_solved"] == (3 if rank == 1 else 1)
    with Session(engine) as db:
        ids = {user.username: user.id for user in db.query(User).all()}
        assert coin_balance(db, ids["tied.a"]) == coin_balance(db, ids["tied.z"]) == 26
        assert coin_balance(db, ids["score.leader"]) == 57


def test_hint_purchase_changes_rank_and_private_message(demo_client, monkeypatch):
    client, engine = demo_client
    alpha = new_agent(client, "alpha.agent")
    beta = new_agent(client, "beta.agent")
    for headers in (alpha, beta):
        assert client.post("/api/missions/1/start", headers=headers).status_code == 200
        assert result(submit_puzzle(client, headers, 1, None))["coins_awarded"] == 6
    before = ranking(client, alpha)
    assert [row["username"] for row in before["entries"]] == ["alpha.agent", "beta.agent"]
    assert before["me"] == {"rank": 1, "total_players": 2,
                            "rank_up_message": "You're #1! Keep solving to stay on top."}

    purchase = client.post("/api/puzzles/2/hints/1", headers=alpha)
    assert purchase.status_code == 200
    assert purchase.json()["coins"] == 22
    after = ranking(client, alpha)
    assert [row["username"] for row in after["entries"]] == ["beta.agent", "alpha.agent"]
    assert after["me"] == {"rank": 2, "total_players": 2,
                           "rank_up_message": "Solve your next puzzle to rank up."}
    assert ranking(client, beta)["me"]["rank"] == 1

    # The saved price remains authoritative even if a later catalog price changes.
    reward, prices, hints = CHALLENGES[(1, 2)]
    monkeypatch.setitem(CHALLENGES, (1, 2), (reward, (9, *prices[1:]), hints))
    assert client.post("/api/puzzles/2/hints/1", headers=alpha).json() == purchase.json()
    with Session(engine) as db:
        assert db.query(HintPurchase.price).one()[0] == 4
        alpha_id = client.get("/api/me", headers=alpha).json()["id"]
        assert coin_balance(db, alpha_id) - 20 == 2
    assert ranking(client, alpha) == after


def test_ties_use_solved_puzzles_then_username_and_hide_totals(demo_client):
    client, engine = demo_client
    players = {name: new_agent(client, name) for name in ("tied.b", "tied.a", "solved.first")}
    solved = players["solved.first"]
    assert client.post("/api/missions/1/start", headers=solved).status_code == 200
    assert result(submit_puzzle(client, solved, 1, None))["coins_awarded"] == 6
    user_id = client.get("/api/me", headers=solved).json()["id"]
    with Session(engine) as db:
        db.add(HintPurchase(user_id=user_id, puzzle_id=1, hint_index=0, price=6))
        db.commit()
        assert coin_balance(db, user_id) == 20

    data = ranking(client, solved)
    assert [row["username"] for row in data["entries"]] == ["solved.first", "tied.a", "tied.b"]
    assert [row["puzzles_solved"] for row in data["entries"]] == [1, 0, 0]
    assert [row["rank"] for row in data["entries"]] == [1, 2, 3]
    assert data["me"]["rank"] == 1
    for headers in players.values():
        private = ranking(client, headers)["me"]
        assert private["total_players"] == 3


def test_me_outside_top_100_and_token_cannot_choose_another_player(demo_client):
    client, engine = demo_client
    outsider = new_agent(client, "zz.outside")
    with Session(engine) as db:
        db.add_all(User(username=f"a{i:03d}", email=f"a{i:03d}@example.test", password_hash="unused")
                   for i in range(101))
        db.commit()
    data = ranking(client, outsider)
    assert len(data["entries"]) == 100
    assert "zz.outside" not in [row["username"] for row in data["entries"]]
    assert data["me"] == {"rank": 102, "total_players": 102,
                          "rank_up_message": "Solve a puzzle to join the ranking."}
    assert ranking(client, outsider)["me"] == ranking(
        client, {**outsider, "X-User-ID": "1"}
    )["me"]
    assert ranking(client)["me"] is None


def test_rank_up_message_counts_coin_ties_and_next_puzzle_reward():
    row = lambda name, coins, solved: SimpleNamespace(
        username=name, net_coins=coins, puzzles_solved=solved
    )
    assert rank_up_message(row("a", 0, 0), None, 6) == "Solve a puzzle to join the ranking."
    assert rank_up_message(row("a", 6, 1), None, 9) == "You're #1! Keep solving to stay on top."
    assert rank_up_message(row("z", 5, 1), row("a", 8, 1), 3) == "Earn 4 more coins to rank up."
    assert rank_up_message(row("z", 5, 1), row("a", 8, 1), 4) == "Solve your next puzzle to rank up."
    assert rank_up_message(row("z", 5, 2), row("a", 6, 1), 0) == "Earn 1 more coin to rank up."
    assert rank_up_message(row("z", 5, 2), row("a", 6, 1), 1) == "Solve your next puzzle to rank up."
    assert rank_up_message(row("z", 5, 1), row("a", 5, 1), None) == "Earn 1 more coin to rank up."
