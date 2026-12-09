"""Gives one eulen-backend account a number of remembered facts, for the real-backend tests.

Run inside the backend's container, with its settings:

    docker compose -f e2e/backend-stack/compose.yaml exec -T backend-api python - <user id> <count> < remember.py

A test of a full memory needs the account at its limit (200 facts, `PER_USER_CEILING`), and writing
that many through `POST /v1/memories` would meet the per-student request limit first (120 a minute),
which is there to stop exactly that. This writes them through `memory.service.add`, the one function
every fact passes through (the panel's route and Eulen's own learning alike), which enforces the limit:
each is the student's own preference, as `POST /v1/memories` files one. Nothing is written around the
product's own code.
"""

from __future__ import annotations

import asyncio
import sys
import uuid

from config import get_settings
from eulen.data.engine import Database
from eulen.memory import service
from eulen.memory.models import MemoryCategory


async def main(user_id: str, count: int) -> None:
    database = Database(get_settings())
    try:
        async with database.session() as session:
            for index in range(1, count + 1):
                await service.add(
                    session,
                    uuid.UUID(user_id),
                    content=f"Fact number {index}",
                    category=MemoryCategory.PREFERENCE,
                    source_turn_id=None,
                )
    finally:
        await database.dispose()


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("usage: python - <user id> <count> < remember.py")
    asyncio.run(main(sys.argv[1], int(sys.argv[2])))
