"""Discord usernames, display names and avatars the bot saves in Supabase
`discord_profiles` whenever someone asks for a translation (the bot deletes rows
unused for 2 months; privacy notice §1, §4). The dashboard reads them to show
and search users by name; users not there yet fall back to discord_users.py."""

import logging
from typing import Any

from app.services.discord_users import DiscordUser, avatar_url

logger = logging.getLogger(__name__)

PAGE_SIZE = 1000  # Supabase returns at most 1000 rows per request
COLUMNS = "user_id,username,display_name,avatar_hash"


def _profile(row: dict) -> DiscordUser:
    user_id = str(row["user_id"])
    username = str(row.get("username") or user_id)
    return DiscordUser(
        id=user_id,
        username=username,
        display_name=str(row.get("display_name") or username),
        avatar_url=avatar_url(user_id, row.get("avatar_hash")),
    )


def _read(client: Any, user_ids: list[str] | None) -> dict[str, DiscordUser]:
    profiles: dict[str, DiscordUser] = {}
    start = 0
    while True:
        query = client.table("discord_profiles").select(COLUMNS)
        if user_ids is not None:
            query = query.in_("user_id", user_ids)
        rows = query.range(start, start + PAGE_SIZE - 1).execute().data or []
        for row in rows:
            profile = _profile(row)
            profiles[profile.id] = profile
        if len(rows) < PAGE_SIZE:
            return profiles
        start += PAGE_SIZE


def stored_profiles(client: Any | None, user_ids: list[str] | None = None) -> dict[str, DiscordUser]:
    """Map user ID -> saved profile, for `user_ids` (up to ~100) or everyone
    saved. {} without Supabase or if the read fails (e.g. before the bot's
    table exists), so callers fall back to Discord lookups."""
    if client is None or user_ids == []:
        return {}
    try:
        return _read(client, user_ids)
    except Exception:  # noqa: BLE001 - names are optional; IDs still show
        logger.warning("discord_profiles lookup failed", exc_info=True)
        return {}
