"""Puts one eulen-backend account on a plan, for the real-backend tests.

Run inside the backend's container, with its settings:

    docker compose -f e2e/backend-stack/compose.yaml exec -T backend-api python - <user id> <tier> < plan.py

A new account is on Idle, whose one free session is a single chat turn (eulen-backend
`eulen/accounts/credits.py` `_outside_free_session`, §32.110): a test that needs a second turn
needs a paid plan. This calls `transition`, the function eulen-backend's Stripe webhook calls to
start a subscription (as its own `tools/capacity_sim/seed.py` does), so the account is on the plan
exactly as a paying student's is; nothing is written around the product's own code. `idle` ends the
subscription the way a cancellation does (`TransitionReason.CANCELLED`), for a test of what a student
keeps after their plan ends.
"""

from __future__ import annotations

import asyncio
import sys
import uuid
from datetime import UTC, datetime

import eulen.accounts.models  # noqa: F401 - the `users` table, which a subscription's row refers to
from config import get_settings
from eulen.accounts.subscriptions import (
    BillingInterval,
    SubscriptionStatus,
    Tier,
    TransitionReason,
    transition,
)
from eulen.data.engine import Database


async def main(user_id: str, tier: str) -> None:
    database = Database(get_settings())
    try:
        async with database.session() as session:
            await transition(
                session,
                uuid.UUID(user_id),
                tier=Tier(tier),
                status=SubscriptionStatus.ACTIVE,
                reason=(
                    TransitionReason.CANCELLED if tier == Tier.IDLE else TransitionReason.CHECKOUT
                ),
                at=datetime.now(UTC),
                billing_interval=BillingInterval.MONTH,
            )
    finally:
        await database.dispose()


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("usage: python - <user id> <tier> < plan.py")
    asyncio.run(main(sys.argv[1], sys.argv[2]))
