from datetime import date, datetime, timezone
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt, field_validator

from app.services.discord_users import DiscordUser


class TranslationEventIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    created_at_utc: datetime
    source: str = Field(min_length=1, max_length=64)
    guild_id: str | None = Field(default=None, max_length=128)
    channel_id: str | None = Field(default=None, max_length=128)
    user_id: str = Field(min_length=1, max_length=128)
    target_lang: str | None = Field(default=None, max_length=32)
    char_count: StrictInt = Field(ge=0, le=10_000_000)
    success: StrictBool
    error_code: str | None = Field(default=None, max_length=128)

    @field_validator("created_at_utc")
    @classmethod
    def require_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("created_at_utc must include a timezone")
        return value.astimezone(timezone.utc)


class IngestResult(BaseModel):
    status: str


class BotHeartbeatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["starting", "online", "degraded", "shutting_down", "offline"]
    event_type: Literal["heartbeat"]
    guild_count: StrictInt = Field(ge=0, le=1_000_000)
    started_at_utc: datetime

    @field_validator("started_at_utc")
    @classmethod
    def require_heartbeat_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("started_at_utc must include a timezone")
        return value.astimezone(timezone.utc)


class BotStatusResponse(BaseModel):
    status: str
    online: bool
    guild_count: int
    started_at_utc: datetime | None
    last_heartbeat_utc: datetime | None


class BlockUserRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    user_id: str = Field(min_length=17, max_length=20, pattern=r"^\d{17,20}$")


class BlockedUserRow(BaseModel):
    user_id: str
    blocked_at: datetime


class BlockedUsersResponse(BaseModel):
    rows: list[BlockedUserRow]
    page: int
    page_size: int
    total_rows: int


MonthParam = Annotated[str, Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")]


class OverviewTotals(BaseModel):
    total_events: int
    successful_events: int
    failed_events: int
    success_rate: float
    total_characters: int
    unique_users: int
    unique_servers: int


class OverviewResponse(BaseModel):
    month: str
    timezone: str
    generated_at: datetime
    totals: OverviewTotals


class UserRow(BaseModel):
    user_id: str
    translated_characters: int
    successful_events: int
    failed_events: int
    # Language the user picked in the bot (user_languages); None if never picked or unknown.
    language: str | None = None


class ServerRow(BaseModel):
    guild_id: str
    translated_characters: int
    successful_events: int
    failed_events: int


class ErrorRow(BaseModel):
    error_code: str
    count: int


class LanguageRow(BaseModel):
    target_lang: str
    successful_characters: int


class PaginatedUsersResponse(BaseModel):
    month: str
    timezone: str
    page: int
    page_size: int
    total_rows: int
    rows: list[UserRow]
    # Every user who has ever used the bot, ignoring the date range and search.
    overall_total: int | None = None


class DashboardUserRow(UserRow):
    # Discord name and avatar: saved by the bot (discord_profiles), else from the
    # API's in-memory lookup cache; None until known.
    profile: DiscordUser | None = None


class DashboardUsersResponse(BaseModel):
    """Every user active in the range, most characters first: the dashboard
    searches, filters, sorts and pages them in the browser."""

    start: date
    end: date
    rows: list[DashboardUserRow]
    # Every user who has ever used the bot, ignoring the date range.
    overall_total: int


class PaginatedServersResponse(BaseModel):
    month: str
    timezone: str
    page: int
    page_size: int
    total_rows: int
    rows: list[ServerRow]


class ErrorsResponse(BaseModel):
    month: str
    timezone: str
    generated_at: datetime
    rows: list[ErrorRow]


class LanguagesResponse(BaseModel):
    month: str
    timezone: str
    generated_at: datetime
    rows: list[LanguageRow]


class DashboardRange(BaseModel):
    start: date
    end: date
    guild_id: str | None = None


class DashboardSummaryResponse(BaseModel):
    start: date
    end: date
    guild_id: str | None = None
    generated_at: datetime
    total_translations: int
    successful_translations: int
    failed_translations: int
    total_characters: int
    success_rate: float
    unique_users: int
    unique_guilds: int


class TimeseriesRow(BaseModel):
    date: date
    total: int
    successful: int
    failed: int
    characters: int


class TimeseriesResponse(BaseModel):
    start: date
    end: date
    rows: list[TimeseriesRow]


class SourceRow(BaseModel):
    source: str
    count: int


class SourcesResponse(BaseModel):
    start: date
    end: date
    rows: list[SourceRow]


class DashboardErrorsResponse(BaseModel):
    start: date
    end: date
    rows: list[ErrorRow]


class GuildRow(BaseModel):
    guild_id: str
    translations: int
    successful: int
    characters: int


class GuildsResponse(BaseModel):
    start: date
    end: date
    page: int
    page_size: int
    total_rows: int
    rows: list[GuildRow]
    # Servers the bot is in (last heartbeat), or every server ever seen if the bot hasn't reported yet.
    overall_total: int | None = None


class RateLimitAbuserRow(BaseModel):
    rank: int
    user_id: str
    blocked_attempts: int
    attempted_characters: int
    guild_count: int
    first_blocked_at: datetime
    last_blocked_at: datetime


class RateLimitAbusersResponse(BaseModel):
    start: date
    end: date
    rows: list[RateLimitAbuserRow]


class TopAbuserRow(BaseModel):
    rank: int
    user_id: str
    request_count: int
    successful_count: int
    failed_count: int
    success_rate: float


class TopAbusersResponse(BaseModel):
    start: date
    end: date
    rows: list[TopAbuserRow]


class MetricsQuery(BaseModel):
    month: MonthParam
    tz: str = "UTC"

    @field_validator("tz")
    @classmethod
    def validate_timezone(cls, value: str) -> str:
        from zoneinfo import ZoneInfo

        ZoneInfo(value)
        return value


class FreeLimitUser(BaseModel):
    """A user who reached the free monthly limit, bought a pack, or both."""

    user_id: str
    # Characters translated this month, free and paid.
    used_chars: int
    reached: bool
    # First pack bought this month (not refunded), ISO time; None if none.
    first_pack_at: str | None


class BillingResponse(BaseModel):
    """Character packs (Stripe) and the free monthly allowance for one month.

    `available` is False when the API has no Supabase connection (local
    Postgres mode); every count is then 0.
    """

    month: str
    available: bool
    free_monthly_chars: int
    packs_sold: int
    revenue_cents: int
    currency: str
    users_reached_free_limit: int
    users_reached_and_bought: int
    # Distinct users who bought a pack this month, whether or not they reached the limit.
    buyers: int
    # Everyone counted above: reached and bought first, then reached, then bought only.
    free_limit_users: list[FreeLimitUser] = []
