import os
from datetime import datetime, timezone
from urllib.parse import urlparse

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

os.environ.setdefault(
    "DATABASE_URL",
    "postgresql+psycopg://translator:translator@postgres:5432/translator_analytics",
)
# The tests empty translation_events, so they only run against a local or CI
# database: never one a DATABASE_URL in the shell points at (e.g. Supabase).
TEST_DB_HOSTS = {"postgres", "localhost", "127.0.0.1"}
_db_host = urlparse(os.environ["DATABASE_URL"]).hostname
if _db_host not in TEST_DB_HOSTS:
    pytest.exit(f"Refusing to run: DATABASE_URL points at {_db_host!r}, not a test database ({', '.join(sorted(TEST_DB_HOSTS))}).", returncode=4)
# No real Supabase or Discord from tests, even with keys in the repo .env.
os.environ["SUPABASE_URL"] = ""
os.environ["SUPABASE_SERVICE_ROLE_KEY"] = ""
os.environ["DISCORD_TOKEN"] = ""
os.environ.setdefault("API_KEY", "test-key")
# override so real Supabase keys in the repo .env can't leak into test auth
os.environ["ANALYTICS_API_KEY"] = "test-key"
os.environ["DASHBOARD_PASSWORD"] = "test-password"
os.environ["SESSION_SECRET"] = "test-session-secret"
os.environ.setdefault("CORS_ORIGINS", "http://localhost:5173")

from app.db import Base, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.auth import issue_session_token  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def setup_schema():
    Base.metadata.create_all(bind=engine)
    yield


@pytest.fixture(autouse=True)
def clean_events_table():
    with engine.begin() as conn:
        conn.execute(text("TRUNCATE TABLE translation_events RESTART IDENTITY"))
    yield


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def api_key() -> dict[str, str]:
    """The bot's analytics key plus a dashboard session, so a test can both
    ingest events and read them back."""
    token, _ = issue_session_token()
    return {"X-API-Key": os.environ["API_KEY"], "Authorization": f"Bearer {token}"}


@pytest.fixture
def sample_event() -> dict:
    return {
        "created_at_utc": datetime(2026, 8, 5, 12, 0, tzinfo=timezone.utc).isoformat(),
        "source": "button",
        "guild_id": "g1",
        "channel_id": "c1",
        "user_id": "u1",
        "target_lang": "es",
        "char_count": 100,
        "success": True,
        "error_code": None,
    }
