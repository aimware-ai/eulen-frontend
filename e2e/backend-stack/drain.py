"""Spends one eulen-backend account's 5-hour window of messages, for the real-backend tests.

Run inside the backend's container, with its settings:

    docker compose -f e2e/backend-stack/compose.yaml exec -T backend-api python - <user id> < drain.py

The window a paid plan's messages draw from refills over five hours (eulen-backend
`eulen/accounts/buckets.py`), so a test cannot spend it by sending messages in the time it has. This
holds all the window has left through `CreditService.reserve`, the admission every metered action
passes, as an attachment being read holds its credits: the account is then out of messages exactly as
a student who spent them is, and its next message is refused `window_exhausted`, with extra credits
offered where they can be bought. Two holds of half each, as eulen-backend's own test of
that refusal makes them (`tests/eulen/accounts/test_credits.py`); nothing is written around the
product's own code.
"""

from __future__ import annotations

import asyncio
import sys
import uuid
from datetime import UTC, datetime

import httpx2

from config import get_settings
from eulen.accounts.buckets import BucketEngine
from eulen.accounts.credits import CreditService
from eulen.accounts.entitlements import capacities_for
from eulen.accounts.events.tinybird import build_cost_ledger_stream
from eulen.accounts.metering import Action, Pool, Window
from eulen.accounts.subscriptions import resolve
from eulen.data.engine import Database
from eulen.data.redis import RedisConnection


async def main(user_id: str) -> None:
    settings = get_settings()
    database = Database(settings)
    redis = RedisConnection(settings)
    engine = BucketEngine(redis)
    try:
        async with httpx2.AsyncClient() as http:
            metering = CreditService(
                settings,
                engine,
                build_cost_ledger_stream(settings, http),
                database=database,
                overage_purchasable=False,
            )
            async with database.session() as session:
                subscription = await resolve(session, uuid.UUID(user_id))
                left = await engine.read(
                    session,
                    subscription.user_id,
                    pool=Pool.GENERAL,
                    capacities=capacities_for(settings, subscription.tier, Pool.GENERAL),
                    now=datetime.now(UTC),
                )
            half = left.state.remaining[Window.FIVE_HOURS] / 2
            for _ in range(2):
                admitted = await metering.reserve(
                    subscription,
                    action=Action.ATTACHMENT_PROCESSING,
                    now=datetime.now(UTC),
                    hold=half,
                )
                if admitted.reservation is None:
                    sys.exit(f"The window refused a hold of {half}: {admitted.refusal}")
    finally:
        await database.dispose()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: python - <user id> < drain.py")
    asyncio.run(main(sys.argv[1]))
