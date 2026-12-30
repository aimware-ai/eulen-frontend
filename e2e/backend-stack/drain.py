"""Spends one eulen-backend account's 5-hour window of messages, for the real-backend tests.

Run inside the backend's container, with its settings:

    docker compose -f e2e/backend-stack/compose.yaml exec -T backend-api python - <user id> < drain.py

The window a paid plan's messages draw from refills over five hours (eulen-backend
`eulen/accounts/buckets.py`), so a test cannot spend it by sending messages in the time it has.
Nothing is taken from a window before the work (eulen-backend architecture §32.155): an action is
charged once it has finished, by one movement on the metering outbox
(`eulen/accounts/movements.py`). So this records the charge a finished action would, there, as
eulen-backend's own tests spend a window (`tests/eulen/chat/windows.py`): all the 5-hour window has
left and an hour of its refill more. The window is then below zero, exactly as after a long answer,
and the account's next message is refused `window_exhausted` until the refill has covered the
deficit, with extra credits offered where they can be bought. The hour is there because a window
refills continuously: one charged exactly to zero has something left again a moment later.
"""

from __future__ import annotations

import asyncio
import sys
import uuid
from datetime import UTC, datetime

from config import get_settings
from eulen.accounts.buckets import BucketEngine
from eulen.accounts.entitlements import capacities_for, effective_tier
from eulen.accounts.metering import Pool, Window
from eulen.accounts.movements import Movements
from eulen.accounts.subscriptions import resolve
from eulen.data.engine import Database
from eulen.data.redis import RedisConnection


async def main(user_id: str) -> None:
    settings = get_settings()
    database = Database(settings)
    engine = BucketEngine(RedisConnection(settings))
    movements = Movements(database, engine, settings)
    account = uuid.UUID(user_id)
    op_id = f"e2e:drain:{uuid.uuid4()}"
    try:
        async with database.session() as session:
            subscription = await resolve(session, account)
            capacities = capacities_for(settings, effective_tier(subscription), Pool.GENERAL)
            left = await engine.read(
                session, account, pool=Pool.GENERAL, capacities=capacities, now=datetime.now(UTC)
            )
            charge = left.state.remaining[Window.FIVE_HOURS] + capacities.five_hour / 5
            await movements.queue(
                session,
                op_id=op_id,
                user_id=account,
                pool=Pool.GENERAL,
                amount=-charge,
                from_overage=False,
                at=datetime.now(UTC),
                capacities=capacities,
            )
        # The charge lands once its row has committed. Applying it again here moves nothing twice,
        # and leaves this script independent of when that happened.
        await movements.apply(op_id)
        async with database.session() as session:
            now = await engine.read(
                session, account, pool=Pool.GENERAL, capacities=capacities, now=datetime.now(UTC)
            )
        remaining = now.state.remaining[Window.FIVE_HOURS]
        if remaining >= 0:
            sys.exit(f"The 5-hour window still has {remaining} after a charge of {charge}.")
    finally:
        await database.dispose()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: python - <user id> < drain.py")
    asyncio.run(main(sys.argv[1]))
