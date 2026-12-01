"""Pytest fixtures that use a temporary SQLite file, never cyberheist.db."""

import os
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory

# Set this before importing the app so TestClient does not create the dev database.
os.environ["CYBERHEIST_AUTO_CREATE"] = "0"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from database import Base, get_db
from console_guard import ConsoleGate
from main import app
from learning import LESSONS
from seed import seed
from tests.db_utils import make_engine


@pytest.hookimpl(tryfirst=True)
def pytest_configure(config):
    if config.option.basetemp is None:
        # Give each run its own directory so pytest never has to remove a previous run's files.
        cache = config.rootpath / ".pytest_cache"
        cache.mkdir(exist_ok=True)
        run = TemporaryDirectory(prefix="backend-", dir=cache, ignore_cleanup_errors=True)
        config.add_cleanup(run.cleanup)
        config.option.basetemp = str(Path(run.name) / "tmp")


@pytest.fixture
def seeded_session(tmp_path):
    engine = make_engine(tmp_path / "test.db")
    Base.metadata.create_all(bind=engine)
    session = sessionmaker(bind=engine, autoflush=False, autocommit=False)()
    seed(session)
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


@pytest.fixture
def client(seeded_session, monkeypatch):
    with app_client(seeded_session.get_bind(), monkeypatch) as test_client:
        yield test_client


@pytest.fixture
def demo_client(monkeypatch):
    with TemporaryDirectory(prefix="cyber-heist-demo-") as directory:
        engine = make_engine(Path(directory) / "demo.db")
        try:
            Base.metadata.create_all(bind=engine)
            with sessionmaker(bind=engine)() as session:
                seed(session, demo=False)
            with app_client(engine, monkeypatch) as test_client:
                yield test_client, engine
        finally:
            engine.dispose()


@contextmanager
def app_client(engine, monkeypatch):
    monkeypatch.setattr("gameplay.console_gate", ConsoleGate())
    session_factory = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    def override_get_db():
        session = session_factory()
        try:
            yield session
        finally:
            session.close()

    with monkeypatch.context() as overrides:
        overrides.setitem(app.dependency_overrides, get_db, override_get_db)
        with TestClient(app) as test_client:
            yield test_client


@pytest.fixture
def auth_headers(client):
    response = client.post("/api/auth/login", json={"username": "nova.agent", "password": "dev-only-nova"})
    assert response.status_code == 200
    return {"Authorization": "Bearer " + response.json()["access_token"]}


@pytest.fixture
def coding_lessons(monkeypatch):
    """Exercise the optional console path with a coding catalog."""
    def lesson_for(puzzle):
        return LESSONS.get(puzzle.puzzle_order) if puzzle.mission_id == 1 else None

    monkeypatch.setattr("main.lesson_for", lesson_for)
    monkeypatch.setattr("gameplay.lesson_for", lesson_for)
