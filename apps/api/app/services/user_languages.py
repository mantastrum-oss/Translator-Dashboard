"""The translation language each user picked in the bot, read from the bot's
Supabase table `user_languages` (user_id, language_code)."""

import logging
from typing import Any

logger = logging.getLogger(__name__)

PAGE_SIZE = 1000  # Supabase returns at most 1000 rows per request


def _read_all(client: Any) -> dict[str, str]:
    languages: dict[str, str] = {}
    start = 0
    while True:
        rows = client.table("user_languages").select("user_id,language_code").range(start, start + PAGE_SIZE - 1).execute().data or []
        languages.update({str(row["user_id"]): str(row["language_code"]) for row in rows if row.get("language_code")})
        if len(rows) < PAGE_SIZE:
            return languages
        start += PAGE_SIZE


def all_languages(client: Any | None) -> dict[str, str]:
    """Map user ID -> language code for every user; those who never picked one
    are left out. {} without Supabase (local Postgres mode) or if the read
    fails, so the users table still loads."""
    if client is None:
        return {}
    try:
        return _read_all(client)
    except Exception:  # noqa: BLE001 - a missing language must not break the table
        logger.warning("user_languages lookup failed", exc_info=True)
        return {}
