"""Prints the record eulen-backend keeps of an institution's student-list exports, for the real-backend
tests.

Run inside the backend's container, with its settings:

    docker compose -f e2e/backend-stack/compose.yaml exec -T backend-api python - <institution id> < exports.py

Every `GET /v1/institution/usage/export` writes one append-only `institution_exports` row (which admin,
when, how many rows) in the transaction that read the students (36-institution.md B6). No route reads
that record back, so the test reads the table, as an operator would; it only reads.

Prints one JSON line: the institution's export rows, oldest first.
"""

from __future__ import annotations

import asyncio
import json
import sys
import uuid

from sqlalchemy import text

from config import get_settings
from eulen.data.engine import Database


async def main(institution_id: str) -> None:
    database = Database(get_settings())
    try:
        async with database.session() as session:
            rows = (
                await session.execute(
                    text(
                        "SELECT admin_user_id, row_count, at FROM institution_exports "
                        "WHERE institution_id = :institution ORDER BY at, created_at"
                    ),
                    {"institution": uuid.UUID(institution_id)},
                )
            ).all()
    finally:
        await database.dispose()
    print(
        json.dumps(
            [
                {
                    "admin_user_id": None if admin is None else str(admin),
                    "row_count": row_count,
                    "at": at.isoformat(),
                }
                for admin, row_count, at in rows
            ]
        )
    )


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: python - <institution id> < exports.py")
    asyncio.run(main(sys.argv[1]))
