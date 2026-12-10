"""Writes the two test files Chromium cannot (see make.ts):

- `arabic.pdf`, from `arabic.typ` with Typst, whose PDFs keep each Arabic word's text in logical order,
  as a word processor's export does. Chromium's own PDFs write Arabic glyph by glyph in visual order
  and presentation forms, which no viewer can search; that is a property of such files (35-reader.md
  §10), not one to test the reader's find with.
- `protected.pdf`: the lecture (written by make.ts first), encrypted with a user password.

`uv run --no-project --with pypdf==6.1.1 --with typst==0.15.2 python e2e/fixtures/reader/make.py`
"""

from pathlib import Path

import typst
from pypdf import PdfReader, PdfWriter

HERE = Path(__file__).parent

typst.compile(str(HERE / "arabic.typ"), output=str(HERE / "arabic.pdf"))

writer = PdfWriter(clone_from=PdfReader(HERE / "lecture.pdf"))
# RC4: an encryption every PDF reader opens with the password, and pypdf writes without `cryptography`.
writer.encrypt(user_password="eulen-test", owner_password="eulen-test-owner", algorithm="RC4-128")
with (HERE / "protected.pdf").open("wb") as file:
    writer.write(file)
