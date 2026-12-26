"""Shared test setup. Nothing here calls Sarvam, Deepvue or the real database."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import StaticPool, create_engine

from app.config import settings
from app.main import app
from app.models import Base, Session, engine


@pytest.fixture
def client(monkeypatch):
    memory = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(memory)
    Session.configure(bind=memory)
    monkeypatch.setattr(settings, "identity_mode", "sample")
    yield TestClient(app)
    Session.configure(bind=engine)
