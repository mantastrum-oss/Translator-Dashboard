"""remove resent copies of events and prevent new ones

Revision ID: 0004_unique_translation_events
Revises: 0003_add_rate_limited_index
"""

from collections.abc import Sequence

from alembic import op


revision: str = "0004_unique_translation_events"
down_revision: str | None = "0003_add_rate_limited_index"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # The bot resends an event when the API answers slowly: keep the first copy.
    op.execute(
        """
        DELETE FROM translation_events AS extra
        USING translation_events AS kept
        WHERE extra.user_id = kept.user_id
          AND extra.created_at = kept.created_at
          AND extra.id > kept.id
        """
    )
    # IF NOT EXISTS: production may already have it from the Supabase migration.
    op.execute(
        """
        CREATE UNIQUE INDEX IF NOT EXISTS translation_events_user_id_created_at_key
        ON translation_events (user_id, created_at)
        """
    )


def downgrade() -> None:
    op.drop_index("translation_events_user_id_created_at_key", table_name="translation_events")
