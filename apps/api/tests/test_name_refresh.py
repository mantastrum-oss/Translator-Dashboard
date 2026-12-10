from datetime import timedelta

from app.db import SessionLocal
from app.services.discord_users import DiscordUserCache
from app.services.name_refresh import active_user_ids, refresh_once, start_name_refresh
from app.utils.time import now_utc


def _event(user_id, days_ago, index):
    return {
        "created_at_utc": (now_utc() - timedelta(days=days_ago)).isoformat(),
        "source": "button",
        "guild_id": "g1",
        "channel_id": "c1",
        "user_id": user_id,
        "target_lang": "es",
        "char_count": 10 + index,
        "success": True,
        "error_code": None,
    }


def test_active_users_are_recent_and_busiest_first(client, api_key):
    events = [_event("111111111111111111", 1, 0), _event("222222222222222222", 2, 1), _event("222222222222222222", 3, 2), _event("333333333333333333", 40, 3)]
    for event in events:
        assert client.post("/v1/events/translation", json=event, headers=api_key).status_code == 202
    with SessionLocal() as db:
        assert active_user_ids(db) == ["222222222222222222", "111111111111111111"]

    cache = DiscordUserCache(lambda user_id: (404, None))
    cache.refresh = lambda user_ids, stop=None: len(user_ids)  # no real pauses
    assert refresh_once(cache, SessionLocal) == 2


def test_not_started_without_token_or_when_turned_off():
    assert start_name_refresh(None, SessionLocal, 12) is None
    assert start_name_refresh(DiscordUserCache(lambda user_id: (404, None)), SessionLocal, 0) is None
