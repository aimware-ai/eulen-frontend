"""Pauses one eulen-backend account on the plan it holds, for the real-backend tests.

Run inside the backend's container, with its settings:

    docker compose -f e2e/backend-stack/compose.yaml exec -T backend-api python - <user id> < pause.py

A student whose payment failed is paused, not downgraded: the plan they hold is kept, what a paused
subscriber may use is resolved from the status at use time, and `capabilities.dormant` is true until the
plan resumes (eulen-backend `eulen/accounts/subscriptions.py` `pause`, §19.5). This calls `pause`, the
function eulen-backend's own billing code calls, so the account is paused exactly as a paying student's
is; nothing is written around the product's own code. The account must already be on a paid plan
(`plan.py`).
"""

from __future__ import annotations

import asyncio
import sys
import uuid
from datetime import UTC, datetime

import eulen.accounts.models  # noqa: F401 - the `users` table, which a subscription's row refers to
from config import get_settings
from eulen.accounts.subscriptions import TransitionReason, pause
from eulen.data.engine import Database


async def main(user_id: str) -> None:
    database = Database(get_settings())
    try:
        async with database.session() as session:
            await pause(
                session,
                uuid.UUID(user_id),
                reason=TransitionReason.PAYMENT_FAILED,
                at=datetime.now(UTC),
            )
    finally:
        await database.dispose()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: python - <user id> < pause.py")
    asyncio.run(main(sys.argv[1]))
