"""Moves one eulen-backend account's flashcard schedules back in time, for the real-backend tests.

Run inside the backend's container, with its settings:

    docker compose -f e2e/backend-stack/compose.yaml exec -T backend-api python - <user id> <hours> < elapse.py

Spacing is the point of a schedule, so a test of "due" needs time to pass: a card answered right is
next due days later. Waiting that out is not a test, so this does what the clock would: every instant
the schedule holds for the student (`card_schedules.due_at`, `last_reviewed_at`) moves `hours` earlier,
as if that much time had gone by since. Nothing else is touched: which cards are due is still the
backend's own query over those rows.
"""

from __future__ import annotations

import asyncio
import sys
import uuid

from sqlalchemy import text

from config import get_settings
from eulen.data.engine import Database


async def main(user_id: str, hours: float) -> None:
    database = Database(get_settings())
    try:
        async with database.session() as session:
            await session.execute(
                text(
                    "UPDATE card_schedules SET due_at = due_at - make_interval(secs => :seconds), "
                    "last_reviewed_at = last_reviewed_at - make_interval(secs => :seconds) "
                    "WHERE user_id = :user_id"
                ),
                {"seconds": hours * 3600, "user_id": uuid.UUID(user_id)},
            )
    finally:
        await database.dispose()


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("usage: python - <user id> <hours> < elapse.py")
    asyncio.run(main(sys.argv[1], float(sys.argv[2])))
