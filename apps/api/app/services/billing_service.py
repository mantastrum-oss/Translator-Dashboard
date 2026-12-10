"""Packs sold and free-allowance usage, read from the bot's Supabase tables
(`user_packs`, `user_monthly_usage`; see the bot's schema_user_packs.sql) plus
refused translations (`translation_events` with error_code 'quota_exceeded')."""

from typing import Any, Protocol

from app.schemas import BillingResponse, FreeLimitUser
from app.utils.time import month_bounds_utc


class _Table(Protocol):
    def select(self, columns: str) -> Any: ...


class _SupabaseLike(Protocol):
    def table(self, name: str) -> _Table: ...


_PAGE = 1000
# error_code the bot sends when it refuses a translation because no characters are left.
QUOTA_EXCEEDED = "quota_exceeded"


def _all_rows(query: Any) -> list[dict]:
    """PostgREST returns at most 1000 rows per request: page through them."""
    rows: list[dict] = []
    offset = 0
    while True:
        batch = query.range(offset, offset + _PAGE - 1).execute().data or []
        rows.extend(batch)
        if len(batch) < _PAGE:
            return rows
        offset += _PAGE


def billing_for_month(client: _SupabaseLike | None, month: str, free_monthly_chars: int) -> BillingResponse:
    empty = BillingResponse(
        month=month, available=False, free_monthly_chars=free_monthly_chars, packs_sold=0,
        revenue_cents=0, currency="eur", users_reached_free_limit=0, users_reached_and_bought=0, buyers=0,
    )
    if client is None:
        return empty

    start_utc, end_utc = month_bounds_utc(month, "UTC")
    packs = _all_rows(
        client.table("user_packs")
        .select("user_id,amount_cents,currency,refunded_at,purchased_at")
        .gte("purchased_at", start_utc.isoformat())
        .lt("purchased_at", end_utc.isoformat())
        .order("id")
    )
    kept = [pack for pack in packs if not pack.get("refunded_at")]

    usage = _all_rows(
        client.table("user_monthly_usage")
        .select("user_id,used_chars,paid_chars")
        .eq("month", month)
        .order("user_id")
    )
    used = {str(row["user_id"]): int(row.get("used_chars") or 0) for row in usage}
    # Free characters used = everything translated minus what packs paid for.
    reached = {
        str(row["user_id"])
        for row in usage
        if int(row.get("used_chars") or 0) - int(row.get("paid_chars") or 0) >= free_monthly_chars
    }
    # The bot refuses a translation (error_code 'quota_exceeded') only once the user
    # has no characters left at all, so anyone refused this month used up the free part.
    refused = _all_rows(
        client.table("translation_events")
        .select("user_id")
        .eq("error_code", QUOTA_EXCEEDED)
        .gte("created_at", start_utc.isoformat())
        .lt("created_at", end_utc.isoformat())
        .order("id")
    )
    reached |= {str(row["user_id"]) for row in refused}
    first_pack: dict[str, str] = {}
    for pack in kept:
        user_id, at = str(pack["user_id"]), str(pack.get("purchased_at") or "")
        if user_id not in first_pack or (at and at < first_pack[user_id]):
            first_pack[user_id] = at
    buyers = set(first_pack)
    people = [
        FreeLimitUser(
            user_id=user_id,
            used_chars=used.get(user_id, 0),
            reached=user_id in reached,
            first_pack_at=first_pack.get(user_id) or None,
        )
        for user_id in reached | buyers
    ]
    # Reached and bought, then reached only, then bought only; most characters first.
    people.sort(key=lambda u: (not u.reached, u.first_pack_at is None, -u.used_chars, u.user_id))

    currencies = {str(pack.get("currency") or "eur").lower() for pack in kept}
    return BillingResponse(
        month=month,
        available=True,
        free_monthly_chars=free_monthly_chars,
        packs_sold=len(kept),
        revenue_cents=sum(int(pack.get("amount_cents") or 0) for pack in kept),
        currency=currencies.pop() if len(currencies) == 1 else "eur",
        users_reached_free_limit=len(reached),
        users_reached_and_bought=len(reached & buyers),
        buyers=len(buyers),
        free_limit_users=people,
    )
