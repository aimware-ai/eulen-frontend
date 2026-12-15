"""Raises one notification for one eulen-backend account, for the real-backend tests.

Run inside the backend's container, with its settings:

    docker compose -f e2e/backend-stack/compose.yaml exec -T backend-api python - <user id> <category> '<payload json>' < notify.py

Something true has to happen before eulen-backend notifies a student (a streak milestone, a task's
result, a finished Council session), and a test cannot wait for a week or a scheduled task. This goes
through the backend's own deliverer exactly as its senders do (`eulen/services/notifications.py`,
`Notifier.record_for` in a transaction, then `Notifier.deliver` after it commits), with the
collaborators the API process gives it (`eulen/main.py`): the account's notification settings decide
whether a row is kept for the feed (`in_app`) and whether it is streamed on `/v1/events`, as they do
for every real notification. Nothing is written around the product's own code.

Prints the new notification's id, or `null` where the account's settings switched the category off on
every channel.
"""

from __future__ import annotations

import asyncio
import json
import sys
import uuid
from datetime import UTC, datetime

import httpx2

from config import get_settings
from eulen.chat.streaming import NotificationStream
from eulen.data import Database, RedisConnection
from eulen.services.mail import build_mailer
from eulen.services.models import NotificationCategory
from eulen.services.notifications import UnsubscribeLinks, build_notifier


async def main(user_id: str, category: str, payload: dict[str, object]) -> None:
    settings = get_settings()
    database = Database(settings)
    redis = RedisConnection(settings)
    try:
        async with httpx2.AsyncClient() as http:
            notifier = build_notifier(
                database,
                NotificationStream(redis),
                build_mailer(settings, http),
                client_origin=settings.client_origin,
                unsubscribe=UnsubscribeLinks.from_settings(settings),
            )
            async with database.session() as session:
                row = await notifier.record_for(
                    session,
                    uuid.UUID(user_id),
                    category=NotificationCategory(category),
                    payload=payload,
                )
                if row is not None:
                    session.expunge(row)
            if row is not None:
                await notifier.deliver(row, at=datetime.now(UTC))
            print(json.dumps(None if row is None else str(row.id)))
    finally:
        await redis.close()
        await database.dispose()


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit("usage: python - <user id> <category> '<payload json>' < notify.py")
    asyncio.run(main(sys.argv[1], sys.argv[2], json.loads(sys.argv[3])))
