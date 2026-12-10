"""Public Discord username and avatar for user IDs shown in the dashboard.

Looked up with the bot token (GET /users/{id}) and kept in memory only, for
up to 24 hours: nothing is written to the database (privacy notice §1 and §4).
A background job (name_refresh.py) looks recent users up again every few hours,
so the Users search can find them by name.
"""

import json
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from typing import Callable

from pydantic import BaseModel

API_URL = "https://discord.com/api/v10/users/{user_id}"
CDN = "https://cdn.discordapp.com"

FOUND_TTL = 24 * 3600
MISSING_TTL = 24 * 3600  # unknown user (404)
ERROR_TTL = 5 * 60  # rate limit or network error: try again soon
REFRESH_AFTER = 12 * 3600  # refresh() looks a profile up again once it is this old
RATE_LIMIT_PAUSE = 30.0  # wait after a 429 that doesn't say how long
# Discord allows only a few GET /users/{id} per ~30 s per bot token. refresh()
# waits for the window to reset once this many are left, so lookups for the
# rows on screen (and the bot itself) still get through.
KEEP_FOR_SCREEN = 1
MAX_ENTRIES = 5000
WORKERS = 4


class DiscordUser(BaseModel):
    id: str
    username: str
    display_name: str
    avatar_url: str


# (status, body) or (status, body, seconds to wait before the next request).
Fetcher = Callable[[str], tuple]


def avatar_url(user_id: str, avatar_hash: str | None) -> str:
    if avatar_hash:
        return f"{CDN}/avatars/{user_id}/{avatar_hash}.png?size=64"
    # Discord's default avatar for accounts without one.
    return f"{CDN}/embed/avatars/{(int(user_id) >> 22) % 6}.png"


def to_profile(user_id: str, body: dict) -> DiscordUser:
    username = str(body.get("username") or user_id)
    return DiscordUser(
        id=user_id,
        username=username,
        display_name=str(body.get("global_name") or username),
        avatar_url=avatar_url(user_id, body.get("avatar")),
    )


def _seconds(value: str | None) -> float | None:
    try:
        return float(value) if value is not None else None
    except ValueError:
        return None


def rate_limit_wait(status: int, headers) -> float:
    """How long to wait before the next lookup, from Discord's rate-limit headers:
    Retry-After on a 429, else the time to the window's reset once only
    KEEP_FOR_SCREEN requests are left in it."""
    if status == 429:
        return _seconds(headers.get("Retry-After")) or RATE_LIMIT_PAUSE
    remaining = _seconds(headers.get("X-RateLimit-Remaining"))
    if remaining is not None and remaining <= KEEP_FOR_SCREEN:
        return _seconds(headers.get("X-RateLimit-Reset-After")) or 0.0
    return 0.0


def http_fetcher(token: str) -> Fetcher:
    def fetch(user_id: str) -> tuple[int, dict | None, float]:
        request = urllib.request.Request(
            API_URL.format(user_id=user_id),
            headers={"Authorization": f"Bot {token}", "User-Agent": "DiscordBot (translator-dashboard, 1.0)"},
        )
        try:
            with urllib.request.urlopen(request, timeout=5) as response:
                return response.status, json.loads(response.read()), rate_limit_wait(response.status, response.headers)
        except urllib.error.HTTPError as error:
            return error.code, None, rate_limit_wait(error.code, error.headers)
        except (urllib.error.URLError, TimeoutError, ValueError):
            return 0, None, 0.0

    return fetch


class DiscordUserCache:
    def __init__(self, fetcher: Fetcher, clock: Callable[[], float] = time.monotonic):
        self._fetch = fetcher
        self._clock = clock
        self._lock = threading.Lock()
        self._entries: dict[str, tuple[float, DiscordUser | None]] = {}

    def _cached(self, user_id: str) -> tuple[bool, DiscordUser | None]:
        entry = self._entries.get(user_id)
        if entry and entry[0] > self._clock():
            return True, entry[1]
        return False, None

    def _store(self, user_id: str, ttl: float, profile: DiscordUser | None) -> None:
        with self._lock:
            if len(self._entries) >= MAX_ENTRIES:
                now = self._clock()
                self._entries = {key: value for key, value in self._entries.items() if value[0] > now}
                if len(self._entries) >= MAX_ENTRIES:
                    self._entries.pop(next(iter(self._entries)))
            self._entries[user_id] = (self._clock() + ttl, profile)

    def _call(self, user_id: str) -> tuple[int, dict | None, float]:
        result = self._fetch(user_id)
        wait = result[2] if len(result) > 2 else (RATE_LIMIT_PAUSE if result[0] == 429 else 0.0)
        return result[0], result[1], wait

    def _load(self, user_id: str) -> DiscordUser | None:
        status, body, _ = self._call(user_id)
        return self._save(user_id, status, body)

    def _save(self, user_id: str, status: int, body: dict | None, keep_on_error: bool = False) -> DiscordUser | None:
        if status == 200 and body is not None:
            profile = to_profile(user_id, body)
            self._store(user_id, FOUND_TTL, profile)
            return profile
        if status != 404 and keep_on_error:
            with self._lock:
                hit, profile = self._cached(user_id)
            if hit:
                return profile  # a failed refresh keeps the profile we already have
        self._store(user_id, MISSING_TTL if status == 404 else ERROR_TTL, None)
        return None

    def cached(self, user_ids: list[str]) -> dict[str, DiscordUser]:
        """Profiles already in memory and less than a day old; never asks Discord."""
        now = self._clock()
        with self._lock:
            entries = {user_id: self._entries.get(user_id) for user_id in user_ids}
        return {user_id: entry[1] for user_id, entry in entries.items() if entry and entry[0] > now and entry[1] is not None}

    def refresh(
        self,
        user_ids: list[str],
        pause: float = 0.25,
        sleep: Callable[[float], object] = time.sleep,
        stop: threading.Event | None = None,
    ) -> int:
        """Look up again, one at a time, each user whose profile is missing or
        older than REFRESH_AFTER, so renames show up and name search covers them.
        Keeps to Discord's rate limit (see KEEP_FOR_SCREEN), so a full round
        takes a few minutes per hundred users. Returns how many were asked for.
        Stops early when `stop` is set."""
        asked = 0
        for user_id in user_ids:
            if stop is not None and stop.is_set():
                break
            with self._lock:
                entry = self._entries.get(user_id)
            # entry[0] is when it expires; a FOUND_TTL entry younger than REFRESH_AFTER is left alone.
            if entry and entry[0] - self._clock() > FOUND_TTL - REFRESH_AFTER:
                continue
            status, body, wait = self._call(user_id)
            self._save(user_id, status, body, keep_on_error=True)
            asked += 1
            if stop is not None:
                stop.wait(max(pause, wait))  # wakes at once when stopped
            else:
                sleep(max(pause, wait))
        return asked

    def lookup(self, user_ids: list[str]) -> dict[str, DiscordUser | None]:
        result: dict[str, DiscordUser | None] = {}
        missing: list[str] = []
        with self._lock:
            for user_id in user_ids:
                hit, profile = self._cached(user_id)
                if hit:
                    result[user_id] = profile
                else:
                    missing.append(user_id)
        if missing:
            with ThreadPoolExecutor(max_workers=WORKERS) as pool:
                for user_id, profile in zip(missing, pool.map(self._load, missing)):
                    result[user_id] = profile
        return result


_cache: DiscordUserCache | None = None
_cache_token: str | None = None
_cache_lock = threading.Lock()


def get_user_cache(token: str) -> DiscordUserCache | None:
    """One cache per process; None when no bot token is configured."""
    global _cache, _cache_token
    if not token:
        return None
    with _cache_lock:
        if _cache is None or _cache_token != token:
            _cache = DiscordUserCache(http_fetcher(token))
            _cache_token = token
        return _cache
