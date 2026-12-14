"""Hermetic test environment.

Set process-level env vars BEFORE any ``app.*`` import so that
``app.core.config.settings`` validates without a real .env, database or
external service. Values here are deliberately not secrets; tests never hit
the network or a database.
"""

import os
from typing import Any

import pytest


def _configure_env() -> None:
    # Long random-looking but fixed value >= 32 chars and outside WEAK_JWT_SECRETS.
    os.environ["DATABASE_URL"] = "sqlite://"
    os.environ.setdefault("JWT_SECRET_KEY", "test-secret-" + "a1" * 32)
    os.environ["UPLOAD_DIR"] = str(__import__("pathlib").Path.cwd() / ".pytest_uploads")


_configure_env()


@pytest.fixture(autouse=True)
def _no_external_services(monkeypatch: pytest.MonkeyPatch) -> None:
    """Guard rail: fail loudly if a test reaches the network."""
    import socket

    def guard(*args: Any, **kwargs: Any) -> None:
        raise AssertionError("Network access attempted during tests")

    monkeypatch.setattr(socket.socket, "connect", guard)