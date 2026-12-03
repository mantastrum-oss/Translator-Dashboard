"""The translation language each user picked in the bot, read from the bot's
Supabase table `user_languages` (user_id, language_code)."""

import logging
from typing import Any

logger = logging.getLogger(__name__)


def languages_for(client: Any | None, user_ids: list[str]) -> dict[str, str]:
    """Map user ID -> chosen language code. Users who never picked one are left
    out. Returns {} without Supabase (local Postgres mode) or if the lookup fails,
    so the users table still loads."""
    if client is None or not user_ids:
        return {}
    try:
        rows = client.table("user_languages").select("user_id,language_code").in_("user_id", user_ids).execute().data or []
    except Exception:  # noqa: BLE001 - a missing language must not break the table
        logger.warning("user_languages lookup failed", exc_info=True)
        return {}
    return {str(row["user_id"]): str(row["language_code"]) for row in rows if row.get("language_code")}
