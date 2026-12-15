"""Gives one eulen-backend account a read PDF in its Library and an answer citing it, for the reader's
real-backend tests.

Run inside the backend's container, with its settings, after copying the PDF into it (stdin carries
this script, and a PDF is too long for an argument or an environment variable on Windows):

    docker compose -f e2e/backend-stack/compose.yaml cp e2e/fixtures/reader/lecture.pdf backend-api:/tmp/lecture.pdf
    docker compose -f e2e/backend-stack/compose.yaml exec -T backend-api python - <user id> /tmp/lecture.pdf "<title>" <page> "<quote>" '<bbox json>' < read.py

for example `... python - "$USER_ID" /tmp/lecture.pdf lecture.pdf 3 "The efficiency of a Carnot engine
depends only on the temperatures of its two reservoirs." '{"top":0.2,"left":0.1,"width":0.8,"height":0.1}'`.
The bbox is the passage's rectangle on that page as eulen-backend stores one (`geometry.Rect.as_json()`:
fractions of the visible page, top-left origin). Prints one JSON line: `{"item_id", "thread_id",
"message_id", "citation_id"}`. Before writing anything it refuses a page the file does not have, a
quote that page's text does not contain (or one holding a straight quotation mark), and a file the
account already holds, for which `POST /v1/library/items` would answer with the item it has.

**Why this cannot go through the product alone.** The reader opens a student's own file at the
passage an answer quotes (`GET /v1/citations/{id}/source`), which needs a Library upload that is
`ready` and an answer whose citation verified against it. The stack runs eulen-backend without its
`ingest` dependency group (`compose.yaml`), so a PDF uploaded through `POST /v1/library/items` is
never read here (Docling is absent), and the scripted provider answers no grounded turn. So this
leaves what an upload and a cited turn leave, through the backend's own functions wherever they exist:

- **The file**: stored by `ObjectStorage.put` under `content_addressed_key(ATTACHMENT, sha256)`, the
  key `POST /v1/library/items` signs the browser's upload for, after `sniff` re-derives its type and
  `require_room` admits its size, as that route does.
- **The Library item**: the row `POST /v1/library/items` inserts (`kind` upload, `pending`, `mime`,
  `bytes`, `sha256`, `storage_key`, the title cut to `MAX_TITLE_CHARACTERS`), **written directly**:
  that route also reserves credits and enqueues the ingestion job, and has no function of its own
  beneath it. Then `LibraryStore.claim` (`processing`), the stored bytes read back and checked
  against their digest as the ingestor does, and `LibraryStore.mark_ready` (`ready`, the engine,
  `page_count`, `ingested_at`) — the ingestion worker's own store.
- **What Docling would have read is the one thing stood in for.** Each page's text layer is read by
  PDFium (`pypdfium2`, a base dependency, the reader `knowledge/external/pdf.py` reads a PDF's text
  layer with) as one block per page, its lines joined, addressed by the union of its characters' boxes
  through `geometry.normalise`; the cited page's block takes the bbox given instead, which stands for
  the parser's rectangle of the passage. The engine is recorded as `pypdfium2 (e2e seed)`, never as
  Docling. From that parsed document on it is the pipeline's own code: `chunking.chunk` and
  `pages.page_records` (with `text.dominant_language` as the document's language), then what
  `UploadIngestor._write` does for a born-digital PDF, step for step through `corpus.add_document`
  (document id = item id, `user_upload`, owner, `licence_cleared_at` now, `born_digital`,
  `content_sha256`, `INGESTION_VERSION`), `corpus.add_chunk` (page and bbox together, each chunk
  lexed under its own text's language) and `pages.replace`. No page image is stored, as none is for a
  born-digital PDF (`_store_page_images`), and no vector is written: the stack configures no embedding
  model, and the ingestor then skips `_embed` the same way, leaving the chunks lexically rankable.
- **The thread and the answer**: `chat.service.create_thread`, then `chat.service.append` for the
  student's question and for the answer to it, authored by the student, in a private thread they own
  (so `chat.service.readable` admits them). The answer quotes the passage in the citation grammar
  (`"<quote>" [1, p. <page>]`), and its citation is checked by `knowledge.citations.verify` against
  the chunk read back through `corpus.chunk_texts`, exactly as a turn checks one (`TurnRunner._verify`),
  and recorded by `chat.service.record_citations` — so it is `verified` only if the quote is literally
  in that page's text, and its marker resolves (`citation_markers`) when the thread is read. A turn's
  generation, request and retrieval records are not written: nothing the reader reads depends on them.
"""

from __future__ import annotations

import asyncio
import json
import sys
import uuid
from datetime import UTC, datetime

import pypdfium2 as pdfium
from sqlalchemy import select

from config import get_settings
from eulen.accounts.storage import require_room
from eulen.chat import service as chat
from eulen.chat.models import MessageCitation, MessageRole
from eulen.data.engine import Database
from eulen.data.objects import ObjectStorage, StoragePrefix, content_addressed_key, sha256_digest
from eulen.knowledge import citations, corpus
from eulen.knowledge import text as text_config
from eulen.knowledge.geometry import Box, Page, Rect, normalise
from eulen.knowledge.ingestion import INGESTION_VERSION
from eulen.knowledge.ingestion import pages as page_log
from eulen.knowledge.ingestion.chunking import chunk
from eulen.knowledge.ingestion.parsers import ParsedBlock, ParsedDocument, ParsedPage
from eulen.knowledge.ingestion.pipeline import Extraction
from eulen.knowledge.ingestion.sniff import sniff
from eulen.knowledge.ingestion.upload import UploadSubject
from eulen.knowledge.models import DocumentKind
from eulen.knowledge.passages import Passage
from eulen.knowledge.sources import SourceKind
from eulen.workspace.ingestion import LibraryStore
from eulen.workspace.library_router import MAX_TITLE_CHARACTERS
from eulen.workspace.models import LibraryIngestStatus, LibraryItem, LibraryItemKind

ENGINE = "pypdfium2 (e2e seed)"
"""What read the text layer here, recorded as the parse engine: not Docling, which never ran."""

QUESTION = "What does the efficiency of a Carnot engine depend on?"


def read_pages(data: bytes, cited_page: int, cited_box: Rect) -> ParsedDocument:
    """Each page's text layer as one block, as a structural parser would hand it on."""
    document = pdfium.PdfDocument(data)
    try:
        pages: list[ParsedPage] = []
        for index in range(len(document)):
            page = document[index]
            text_page = page.get_textpage()
            text = " ".join(
                line.strip() for line in text_page.get_text_range().splitlines() if line.strip()
            )
            if not text:
                pages.append(ParsedPage(number=index + 1))
                continue
            if index + 1 == cited_page:
                box = cited_box
            else:
                boxes = [
                    text_page.get_charbox(position)
                    for position in range(text_page.count_chars())
                    if not text_page.get_text_range(position, 1).isspace()
                ]
                box = normalise(
                    Box(
                        x0=min(left for left, _, _, _ in boxes),
                        y0=min(bottom for _, bottom, _, _ in boxes),
                        x1=max(right for _, _, right, _ in boxes),
                        y1=max(top for _, _, _, top in boxes),
                    ),
                    Page(crop=Box(*page.get_cropbox()), rotation=page.get_rotation()),
                )
            pages.append(
                ParsedPage(
                    number=index + 1,
                    blocks=(ParsedBlock(text=text, page=index + 1, bbox=box),),
                )
            )
        return ParsedDocument(
            pages=tuple(pages), engine=ENGINE, born_digital=True, page_count=len(document)
        )
    finally:
        document.close()


def rectangle(given: str) -> Rect:
    values = json.loads(given)
    box = Rect(
        top=float(values["top"]),
        left=float(values["left"]),
        width=float(values["width"]),
        height=float(values["height"]),
    )
    if (
        not (0 <= box.top < 1 and 0 <= box.left < 1 and 0 < box.width <= 1 and 0 < box.height <= 1)
        or box.top + box.height > 1
        or box.left + box.width > 1
    ):
        sys.exit(f"The bbox {given} is not a rectangle inside the page, in fractions of it.")
    return box


async def main(
    user_id: uuid.UUID, path: str, title: str, page: int, quote: str, bbox: Rect
) -> dict[str, str]:
    settings = get_settings()
    if '"' in quote:
        sys.exit("The quote cannot hold a straight quotation mark: the answer quotes it in them.")
    with open(path, "rb") as file:
        data = file.read()
    entry = sniff(data, declared="application/pdf").entry
    if len(data) > entry.max_bytes:
        sys.exit(f"{path} is larger than a PDF upload may be ({entry.max_bytes} bytes).")
    digest = sha256_digest(data)
    parsed = read_pages(data, page, bbox)
    if not 1 <= page <= (parsed.page_count or 0):
        sys.exit(f"{path} has no page {page}.")
    whole = "\n".join(parsed_page.text for parsed_page in parsed.pages)
    language = text_config.dominant_language(whole)
    extraction = Extraction(
        document=parsed,
        chunks=chunk(parsed, language=language),
        entry=entry,
        source=data,
        language=language,
        pages=page_log.page_records(parsed, language=language),
    )
    cited_index = next(
        (
            position
            for position, piece in enumerate(extraction.chunks)
            if piece.page == page and text_config.contains(piece.text, quote) >= 0
        ),
        None,
    )
    if cited_index is None:
        sys.exit(f"Page {page} of {path} does not contain the quote {quote!r}.")

    database = Database(settings)
    storage = ObjectStorage(settings)
    store = LibraryStore(database)
    try:
        # `POST /v1/library/items`: the size admitted, then the row, `pending`.
        async with database.session() as session:
            held = await session.scalar(
                select(LibraryItem.id).where(
                    LibraryItem.user_id == user_id,
                    LibraryItem.sha256 == digest,
                    LibraryItem.kind == LibraryItemKind.UPLOAD,
                )
            )
            if held is not None:
                sys.exit(f"The account already holds this file as Library item {held}.")
            await require_room(
                session,
                user_id,
                digest=digest,
                size=len(data),
                allowance=settings.storage_allowance_bytes,
            )
            item = LibraryItem(
                id=uuid.uuid4(),
                user_id=user_id,
                kind=LibraryItemKind.UPLOAD,
                title=title.strip()[:MAX_TITLE_CHARACTERS] or "Untitled upload",
                tags=[],
                mime=entry.mime,
                bytes=len(data),
                sha256=digest,
                storage_key=content_addressed_key(StoragePrefix.ATTACHMENT, digest),
                ingest_status=LibraryIngestStatus.PENDING,
            )
            session.add(item)
            item_id = item.id

        # The browser's upload, to the key the route signed it for.
        key = await storage.put(StoragePrefix.ATTACHMENT, data, content_type=entry.mime)

        # The ingestion worker: claimed, the bytes read back and checked, written, ready.
        subject = await store.claim(item_id)
        if not isinstance(subject, UploadSubject) or subject.storage_key != key:
            sys.exit(f"The Library item {item_id} could not be claimed for reading: {subject!r}")
        if sha256_digest(await storage.get(subject.storage_key)) != subject.sha256:
            sys.exit(f"The object stored at {key} is not the file's bytes.")

        async with database.session() as session:
            document = await corpus.add_document(
                session,
                kind=DocumentKind.USER_UPLOAD,
                title=subject.title.strip()[:200] or "Untitled upload",
                language=extraction.language or "",
                licence_cleared_at=datetime.now(UTC),
                owner_user_id=subject.owner_user_id,
                born_digital=parsed.born_digital,
                parse_engine=parsed.engine,
                parse_confidence=extraction.parse_confidence,
                content_sha256=digest,
                document_id=subject.id,
            )
            document.ingestion_version = INGESTION_VERSION
            written = []
            for piece in extraction.chunks:
                written.append(
                    await corpus.add_chunk(
                        session,
                        document,
                        body=piece.text,
                        order_index=piece.order_index,
                        page=piece.page,
                        bbox=piece.bbox.as_json() if piece.bbox is not None else None,
                        quality_flags=piece.flag_values,
                        english_configuration=settings.retrieval_text_search_config_en,
                        arabic_configuration=settings.retrieval_text_search_config_ar,
                        language=text_config.dominant_language(piece.text) or extraction.language,
                        carried=piece.carried,
                    )
                )
            await page_log.replace(session, document.id, extraction.pages)
            cited = written[cited_index]
            passage = Passage(
                chunk_id=cited.id,
                document_id=document.id,
                document_title=document.title,
                text=cited.text,
                disclosure=SourceKind.PERSONAL_MATERIAL.disclosure,
                score=1.0,
                page=cited.page,
                bbox=cited.bbox,
            )
        await store.mark_ready(item_id, extraction)

        # The student's question and the answer quoting their file, verified as a turn verifies one.
        answer = (
            "It depends on the two temperatures alone. Your lecture puts it this way: "
            f'"{quote}" [1, p. {page}]'
        )
        async with database.session() as session:
            thread = await chat.create_thread(session, user_id)
            asked = await chat.append(
                session,
                thread,
                role=MessageRole.USER,
                content=QUESTION,
                parent=None,
                author=user_id,
            )
            answered = await chat.append(
                session,
                thread,
                role=MessageRole.ASSISTANT,
                content=answer,
                parent=asked,
                author=user_id,
            )
            verification = citations.verify(
                answer, (passage,), await corpus.chunk_texts(session, (passage.chunk_id,))
            )
            if not verification.passed or not verification.citations:
                sys.exit(f"The answer's citation did not verify: {verification.citations!r}")
            chat.record_citations(session, answered.id, verification.citations)
            await session.flush()
            citation_id = await session.scalar(
                select(MessageCitation.id).where(MessageCitation.message_id == answered.id)
            )
            return {
                "item_id": str(item_id),
                "thread_id": str(thread.id),
                "message_id": str(answered.id),
                "citation_id": str(citation_id),
            }
    finally:
        await database.dispose()


if __name__ == "__main__":
    if len(sys.argv) != 7:
        sys.exit(
            "usage: python - <user id> <pdf path> <title> <page> <quote> '<bbox json>' < read.py"
        )
    print(
        json.dumps(
            asyncio.run(
                main(
                    uuid.UUID(sys.argv[1]),
                    sys.argv[2],
                    sys.argv[3],
                    int(sys.argv[4]),
                    sys.argv[5],
                    rectangle(sys.argv[6]),
                )
            )
        )
    )
