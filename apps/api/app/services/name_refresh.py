"""Keeps recent users' Discord names in memory, so the Users table can be
searched by name, not only by ID.

Every few hours (DISCORD_NAME_REFRESH_HOURS) a background thread looks up again
each user who translated in the last ACTIVE_DAYS days and whose profile is
older than discord_users.REFRESH_AFTER. Profiles stay in memory only, as
before: nothing is written to the database.
"""

import logging
import threading
from datetime import timedelta
from typing import Callable

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import TranslationEvent
from app.services.discord_users import DiscordUserCache
from app.utils.time import now_utc

logger = logging.getLogger(__name__)

ACTIVE_DAYS = 31
FIRST_RUN_DELAY = 10.0  # seconds after start-up, so the API is serving first


def active_user_ids(db: Session, days: int = ACTIVE_DAYS) -> list[str]:
    """Users with an event in the last `days` days, busiest first."""
    since = now_utc() - timedelta(days=days)
    stmt = (
        select(TranslationEvent.user_id)
        .where(TranslationEvent.created_at_utc >= since)
        .group_by(TranslationEvent.user_id)
        .order_by(func.count(TranslationEvent.id).desc())
    )
    return [str(user_id) for user_id in db.execute(stmt).scalars()]


def refresh_once(cache: DiscordUserCache, session_factory: Callable[[], Session], stop: threading.Event | None = None) -> int:
    with session_factory() as db:
        user_ids = active_user_ids(db)
    return cache.refresh(user_ids, stop=stop)


def start_name_refresh(cache: DiscordUserCache | None, session_factory: Callable[[], Session], interval_hours: float) -> threading.Event | None:
    """Start the background refresh. Returns an event that stops it, or None
    when there is no bot token or the interval is 0 (turned off)."""
    if cache is None or interval_hours <= 0:
        return None
    stop = threading.Event()

    def run() -> None:
        delay = FIRST_RUN_DELAY
        while not stop.wait(delay):
            try:
                asked = refresh_once(cache, session_factory, stop)
                logger.info("Discord names refreshed for %d users", asked)
            except Exception:  # noqa: BLE001 - try again next round
                logger.warning("Discord name refresh failed", exc_info=True)
            delay = interval_hours * 3600

    threading.Thread(target=run, name="discord-name-refresh", daemon=True).start()
    return stop
