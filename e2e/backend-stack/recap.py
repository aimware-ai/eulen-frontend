"""Runs eulen-backend's weekly recap for one account's last week, for the real-backend tests.

Run inside the backend's container, with its settings:

    docker compose -f e2e/backend-stack/compose.yaml exec -T backend-api python - <user id> < recap.py

The recap is made on Monday, for the week before (§17.3), by a sweep over every student who studied
in it. A test cannot wait for Monday, and a sweep over everyone would make recaps for other tests'
accounts too. So this schedules one page of the backend's own sweep, `generate_weekly_recaps`,
narrowed to this one student: a remainder page (`eulen/retention/jobs.py` `_SweepPage`), the kind a
page that ran out of time hands on, covering the students after one id up to and including another.
The scheduler dispatches it to the scheduled-jobs worker, which measures the week, phrases it through
the provider (the scripted one answers `recapFor`) and stores it with its notification, exactly as on
a Monday. The test then reads the Dashboard until the recap is there.

Prints the week it scheduled, `YYYY-MM-DD`.
"""

from __future__ import annotations

import asyncio
import sys
import uuid
from datetime import UTC, datetime

from config import get_settings
from eulen.data.engine import Database
from eulen.data.scheduling import DueWorkRepository
from eulen.retention import recap as recaps
from eulen.retention.jobs import GENERATE_WEEKLY_RECAPS

# A pass number past the sweep's own, so this page schedules no further pass of its own.
_PASS = 99


async def main(user_id: str) -> None:
    student = uuid.UUID(user_id)
    before = uuid.UUID(int=student.int - 1)
    now = datetime.now(UTC)
    week_start = recaps.week_bounds(now.date())[0]
    reference = (
        f"{GENERATE_WEEKLY_RECAPS}:{week_start.isoformat()}:{_PASS}:{before}:{student}"
    )
    database = Database(get_settings())
    try:
        async with database.session() as session:
            await DueWorkRepository(session).ensure_scheduled(
                GENERATE_WEEKLY_RECAPS, now, reference=reference
            )
    finally:
        await database.dispose()
    print(week_start.isoformat())


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: python - <user id> < recap.py")
    asyncio.run(main(sys.argv[1]))
