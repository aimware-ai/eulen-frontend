"""Moves one eulen-backend account's study history back in time, for the real-backend tests.

Run inside the backend's container, with its settings:

    docker compose -f e2e/backend-stack/compose.yaml exec -T backend-api python - <user id> <days> < backdate.py

A streak is consecutive days, and a weekly recap is about the week before: a test of either needs
days to pass between real turns. Waiting them out is not a test, so this does what the calendar
would, as `elapse.py` does for flashcard schedules: everything that records when the student studied
moves `days` earlier, so their turns so far happened that many days ago. Then the next real turn is
today's, and the backend's own queries (`streak.current`, `recap.collect`, the Dashboard's) read the
history as it would be. Moved together, so no two of them disagree about a day:

- `daily_activity.local_day`, the roll the streak and the recap read (§17.2);
- `generations.created_at`, from which that roll is counted;
- `messages.created_at`, by which a recap finds the week's topics;
- `threads.created_at` and `last_activity_at`, by which the Dashboard orders conversations;
- `task_runs.scheduled_instant`, `started_at` and `finished_at` of the student's tasks, by which the
  Dashboard finds what their tasks delivered and a recap what they surfaced in the week (§17.1, §17.3).

Nothing else is touched.
"""

from __future__ import annotations

import asyncio
import sys
import uuid

from sqlalchemy import text

from config import get_settings
from eulen.data.engine import Database

# A day the roll could never hold, so the unique `(user_id, local_day)` is never met mid-move.
_FAR = 100_000


async def main(user_id: str, days: int) -> None:
    database = Database(get_settings())
    values = {"user_id": uuid.UUID(user_id), "days": days, "far": _FAR}
    try:
        async with database.session() as session:
            await session.execute(
                text(
                    "UPDATE daily_activity SET local_day = local_day - CAST(:far AS integer) "
                    "WHERE user_id = :user_id"
                ),
                values,
            )
            await session.execute(
                text(
                    "UPDATE daily_activity "
                    "SET local_day = local_day + CAST(:far AS integer) - CAST(:days AS integer) "
                    "WHERE user_id = :user_id"
                ),
                values,
            )
            await session.execute(
                text(
                    "UPDATE generations SET created_at = created_at - make_interval(days => :days) "
                    "WHERE user_id = :user_id"
                ),
                values,
            )
            await session.execute(
                text(
                    "UPDATE messages SET created_at = created_at - make_interval(days => :days) "
                    "WHERE thread_id IN (SELECT id FROM threads WHERE user_id = :user_id)"
                ),
                values,
            )
            await session.execute(
                text(
                    "UPDATE threads SET created_at = created_at - make_interval(days => :days), "
                    "last_activity_at = last_activity_at - make_interval(days => :days) "
                    "WHERE user_id = :user_id"
                ),
                values,
            )
            # `(task_id, scheduled_instant)` is unique too, so a task's runs move out of the way first, as
            # the roll's days do: none is moved onto the instant of one that has not yet moved.
            await session.execute(
                text(
                    "UPDATE task_runs "
                    "SET scheduled_instant = scheduled_instant - make_interval(days => :far) "
                    "WHERE task_id IN (SELECT id FROM scheduled_tasks WHERE user_id = :user_id)"
                ),
                values,
            )
            await session.execute(
                text(
                    "UPDATE task_runs "
                    "SET scheduled_instant = scheduled_instant "
                    "+ make_interval(days => CAST(:far AS integer) - CAST(:days AS integer)), "
                    "started_at = started_at - make_interval(days => :days), "
                    "finished_at = finished_at - make_interval(days => :days) "
                    "WHERE task_id IN (SELECT id FROM scheduled_tasks WHERE user_id = :user_id)"
                ),
                values,
            )
    finally:
        await database.dispose()


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("usage: python - <user id> <days> < backdate.py")
    asyncio.run(main(sys.argv[1], int(sys.argv[2])))
