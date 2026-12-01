"""Demo checks for credential handling and bounded expression evaluation."""

import asyncio
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
from threading import Barrier

import pytest
from httpx2 import ASGITransport, AsyncClient
from fastapi import HTTPException
from sqlalchemy.orm import Session

import gameplay
import main
from console_guard import MAX_ACTIVE, ConsoleGate
from models import AuthSession, User
from request_guard import RequestGuard
from tests.test_gameplay import new_agent, result, submit_puzzle


def test_login_fields_are_data_and_credentials_are_protected(demo_client, caplog):
    client, engine = demo_client
    password = "Classroom 'quote' 🌱 42"
    body = {"username": "classroom.agent", "email": "classroom@example.test", "password": password}
    register = client.post("/api/auth/register", json=body)
    assert register.status_code == 201
    assert set(register.json()) == {"id", "username"}
    valid = client.post("/api/auth/login", json={"username": body["username"], "password": password})
    assert valid.status_code == 200
    token = valid.json()["access_token"]
    unknown = client.post("/api/auth/login", json={"username": "classroom 'quote'", "password": password})
    wrong = client.post("/api/auth/login", json={"username": body["username"], "password": "ordinary wrong"})
    assert unknown.status_code == wrong.status_code == 401
    assert unknown.json() == wrong.json()
    oversized = client.post("/api/auth/login", json={"username": body["username"], "password": password * 128})
    assert oversized.status_code in (413, 422)
    assert password not in oversized.text
    with Session(engine) as session:
        account = session.query(User).one()
        credential = session.query(AuthSession).one()
        assert account.password_hash.startswith("$argon2id$")
        assert password not in account.password_hash
        assert credential.token_hash == gameplay.token_digest(token)
        assert token != credential.token_hash
    assert password not in caplog.text and token not in caplog.text


@pytest.mark.parametrize("sample", ["SELECT 1", "const demo = 1;", "<em>demo marker</em>"])
def test_code_like_form_text_cannot_change_accounts_or_scores(demo_client, sample):
    client, engine = demo_client
    player = new_agent(client)
    other = new_agent(client, "another.agent")
    options = {"username": "fresh.agent", "password": "fresh-password-123", "email": "sample@example.test"}
    for field in ("username", "email"):
        rejected = client.post("/api/auth/register", json={**options, field: sample})
        assert rejected.status_code == 422
        assert all("input" not in error for error in rejected.json()["detail"])
    for field in ("username", "password"):
        credentials = {key: options[key] for key in ("username", "password")}
        assert client.post("/api/auth/login", json={**credentials, field: sample}).status_code == 401

    assert client.post("/api/missions/1/start", headers=player).status_code == 200
    for puzzle_id in (1, 2):
        assert result(submit_puzzle(client, player, puzzle_id, None))["is_correct"]
    assert client.post("/api/missions/2/start", headers=player).status_code == 200
    url = "/api/me/progress"
    before = client.get(url, headers=player).json()["score"]
    response = submit_puzzle(client, player, 3, sample)
    assert response.status_code == 200 and not response.json()["is_correct"]
    assert client.get(url, headers=player).json()["score"] == before
    assert client.get(url, headers=other).json()["score"] == 0
    with Session(engine) as session:
        assert session.query(User).count() == 2
        assert session.query(AuthSession).count() == 2


def test_form_text_validation_preserves_password_punctuation(demo_client):
    client, _ = demo_client
    body = {"username": "format.agent", "email": "format@example.test"}
    invalid = client.post("/api/auth/register", json={**body, "password": "long\x00demo password"})
    assert invalid.status_code == 422
    assert invalid.json()["detail"][0]["loc"] == ["body", "password"]
    assert "input" not in invalid.json()["detail"][0]
    password = "demo ; ' \" <angle> 42"
    assert client.post("/api/auth/register", json={**body, "password": password}).status_code == 201
    assert client.post("/api/auth/login", json={
        "username": body["username"], "password": password,
    }).status_code == 200


def test_only_run_and_submit_evaluate_console_inputs(coding_lessons, demo_client, monkeypatch):
    client, _ = demo_client
    headers = new_agent(client)
    other = new_agent(client, "another.agent")
    calls = []
    evaluate = gameplay.run_cases

    def record_run(order, expression, *, final=False):
        calls.append((expression, final))
        return evaluate(order, expression, final=final)

    monkeypatch.setattr(gameplay, "run_cases", record_run)
    assert client.post("/api/missions/1/start", headers=headers).status_code == 200
    code = "/api/puzzles/1/code"
    expression = "decode64(encoded)"
    assert client.post(code, headers=headers, json={"action": "save", "code": expression}).status_code == 200
    assert client.post("/api/puzzles/1/attempts", headers=headers, json={"answer": expression}).status_code == 422
    assert calls == []
    monkeypatch.setenv("CYBERHEIST_CONSOLE_MODE", "disabled")
    assert client.post(code, headers=headers, json={"action": "run", "code": expression}).status_code == 503
    assert calls == []
    monkeypatch.setenv("CYBERHEIST_CONSOLE_MODE", "simulation")
    report = client.post(code, headers=headers, json={"action": "run", "code": expression}).json()
    assert report["passed"] and report["cases"][-1]["output"] == "<note>"
    assert client.get("/api/me/progress", headers=headers).json()["score"] == 0
    assert client.post(code, headers=headers, json={"action": "submit", "code": expression}).json()["passed"]
    assert calls == [(expression, False), (expression, True)]
    progress = client.get("/api/me/progress", headers=other).json()
    assert progress["score"] == 0 and progress["missions"][0]["puzzles"][0]["draft"] is None


@pytest.mark.parametrize(("expression", "expected_status"), [
    ("[encoded]", "blocked"),
    ('"x" * 900', "blocked"),
    ("雪 🦆", "syntax_error"),
    ("SELECT 1", "syntax_error"),
    ("const demo = 1;", "syntax_error"),
    ("decode64(encoded); True", "blocked"),
    ("x" * 513, None),
])
def test_console_rejection_preserves_progress_and_allows_retry(coding_lessons, demo_client, expression, expected_status):
    client, _ = demo_client
    headers = new_agent(client)
    assert client.post("/api/missions/1/start", headers=headers).status_code == 200
    path = "/api/puzzles/1/code"
    rejected = client.post(path, headers=headers, json={"action": "submit", "code": expression})
    if expected_status:
        assert rejected.status_code == 200
        assert rejected.json()["status"] == expected_status
        assert rejected.json()["attempt"]["points_awarded"] == 0
    else:
        assert rejected.status_code == 422
        assert "input" not in rejected.json()["detail"][0]
    assert client.get("/api/me/progress", headers=headers).json()["score"] == 0
    retry = client.post(path, headers=headers, json={"action": "submit", "code": "decode64(encoded)"})
    assert retry.status_code == 200 and retry.json()["attempt"]["is_correct"]


def test_console_admission_with_a_classroom_burst():
    gate = ConsoleGate()
    students = 24
    start = Barrier(students)

    def request_slot(student_id):
        start.wait(timeout=10)
        try:
            with gate.admit(student_id, execute=True):
                return 200
        except HTTPException as error:
            return error.status_code

    with ExitStack() as current_jobs:
        for slot in range(MAX_ACTIVE):
            current_jobs.enter_context(gate.admit(students + slot, execute=True))
        with ThreadPoolExecutor(max_workers=students) as pool:
            assert list(pool.map(request_slot, range(students))) == [429] * students
    with gate.admit(0, execute=True):
        assert gate.active == {0}
    assert not gate.active


def test_sixty_students_from_one_school_address(coding_lessons, demo_client, monkeypatch):
    client, _ = demo_client
    monkeypatch.setenv("CYBERHEIST_CLASSROOM_NETWORKS", "192.0.2.60")
    app = RequestGuard(client.app, production=True)
    monkeypatch.setattr(main, "PRODUCTION", True)
    password = "classroom test password"

    async def run_class():
        transport = ASGITransport(app=app, client=("192.0.2.60", 12345))
        async with AsyncClient(transport=transport, base_url="https://game.example") as school:
            assert (await school.get("/api/leaderboard")).status_code == 401

            async def sign_up(student_id):
                username = f"student.{student_id:02d}"
                registration = await school.post("/api/auth/register", json={
                    "username": username,
                    "email": f"{username}@example.test",
                    "password": password,
                })
                assert registration.status_code == 201, (username, registration.text)
                login = await school.post("/api/auth/login", json={
                    "username": username, "password": password,
                })
                assert login.status_code == 200, (username, login.text)
                return {"Authorization": f"Bearer {login.json()['access_token']}"}

            players = await asyncio.gather(*(sign_up(i) for i in range(60)))
            dashboard = await asyncio.gather(*(
                school.get(path, headers=player)
                for player in players
                for path in ("/api/missions", "/api/leaderboard", "/api/health", "/api/me/progress")
            ))
            assert {response.status_code for response in dashboard} == {200}
            starts = await asyncio.gather(*(
                school.post("/api/missions/1/start", headers=player) for player in players
            ))
            assert {response.status_code for response in starts} == {200}
            runs = await asyncio.gather(*(
                school.post("/api/puzzles/1/code", headers=player, json={
                    "action": "run", "code": "decode64(encoded)",
                }) for player in players
            ))
            assert all(response.status_code == 200 and response.json()["passed"] for response in runs)

    asyncio.run(run_class())
    assert app.auth_slots.waiting == app.console_slots.waiting == app.gameplay_slots.waiting == 0
    assert not app.classroom_client("192.0.2.61")


def test_classroom_allowance_preserves_public_limits(monkeypatch):
    async def endpoint(scope, receive, send):
        await send({"type": "http.response.start", "status": 204, "headers": []})
        await send({"type": "http.response.body", "body": b""})

    monkeypatch.setenv("CYBERHEIST_CLASSROOM_NETWORKS", "192.0.2.60")
    app = RequestGuard(endpoint, production=True)

    async def check_limits():
        transport = ASGITransport(app=app, client=("192.0.2.61", 12345))
        async with AsyncClient(transport=transport, base_url="https://game.example") as public:
            for _ in range(20):
                assert (await public.post("/api/auth/login")).status_code == 204
            response = await public.post("/api/auth/login")
            assert response.status_code == 429
            assert response.headers["retry-after"] == "60"
        school_transport = ASGITransport(app=app, client=("192.0.2.60", 12345))
        async with AsyncClient(transport=school_transport, base_url="https://game.example") as school:
            for _ in range(8):
                assert (await school.post("/api/auth/login", json={"username": "Example.Agent"})).status_code == 204
            limited = await school.post("/api/auth/login", json={"username": " example.agent "})
            assert limited.status_code == 429
            assert (await school.post("/api/auth/login", json={"username": "different.agent"})).status_code == 204

    asyncio.run(check_limits())
