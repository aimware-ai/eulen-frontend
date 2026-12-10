"""Writes `protected.pdf`: the lecture, encrypted with a user password, so it cannot be opened without
one. `uv run --with pypdf==6.1.1 python e2e/fixtures/reader/protect.py` (see make.ts)."""

from pathlib import Path

from pypdf import PdfReader, PdfWriter

HERE = Path(__file__).parent
writer = PdfWriter(clone_from=PdfReader(HERE / "lecture.pdf"))
writer.encrypt(user_password="eulen-test", owner_password="eulen-test-owner", algorithm="RC4-128")
with (HERE / "protected.pdf").open("wb") as file:
    writer.write(file)
