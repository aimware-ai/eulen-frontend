# Component spec: Reader

status: built 2026-12-10 with the reader (`35-reader.md`, `34-reader-architecture.md`) under the founder's delivery instruction of that day; approved by the founders 2026-12-14 (D37). In `src/features/reader/ReaderView.tsx` (the viewer, loaded on demand) and `ReaderFrame.tsx` (the states before a file is on screen); live at `/preview/reader` in the development server and design-preview builds (`?file=`, `?lang=ar`, `?mode=panel`, `?page=`, `?cite=sentence|area`).
inputs: `35-reader.md` §4–§11; `34-reader-architecture.md` §7–§10; Lector 3.17.2 on pdfjs-dist 5.5.207 (`FRONTEND_TECH_STACK.md` §3.8); `components/SourcePanel.md` (where it sits beside a conversation)
unknowns: none

## Purpose and admission

**Used for:** a student's own PDF, read whole or opened at a cited passage.
**Not for:** a book's page (the Source panel's picture), files that are not PDFs (the browser's own viewer), model output (the Answer).

## Anatomy

| Part | What it is |
|---|---|
| Toolbar | a `toolbar` on `color.background` over a hairline: on the reader's page, Back and the title (h2); Contents when the file has an outline; previous, the page field with "of N", next; zoom out, the zoom, zoom in (from 34 rem of the reader's width); Find; More; beside a conversation, "Open in the reader" |
| Find | a field across the reader with its count, previous, next and close |
| Pages | the file's pages on `color.fill`, each a plate on `color.background` with a hairline, 16 px apart, never mirrored (`dir="ltr"`); on each, the canvas (hidden from assistive technology), PDF.js's text layer, the file's links, and the marks |
| Marks | the cited passage (Royal Blue tint and edge) and Find's matches (warning tint; the current one stronger, outlined) as rectangles in fractions of the page |
| Selection's actions | docked at the foot while text is selected: Ask about this (primary, when the caller takes it), Save to Library (saving, saved; F2), Copy with citation, Clear |
| Contents | the file's outline in a Sheet from the inline start |

## API

`ReaderView` (default export): `data` (ArrayBuffer; PDF.js gets a copy), `title`, `mode` (`page` \| `panel`), `initialPage`, `target?` (`{ page, quote, bbox }`), `onPageChange?(page, pages)`, `onAsk?({ text, page })`, `fullHref?(page)` (panel), `newTabHref?`, `renderLink?`, `leading?` (page: the way back), `onFailed(failure)` (`password` \| `damaged` \| `failed`).

`ReaderFrame`: `kind` (`library` \| `attachment`), `id`, `mode`, `initialPage`, `target?`, `onPageChange?`, `onAsk?(file, passage)`, `fullHref?`, `renderLink?`, `headingLevel` (2 \| 3), `backAction?`, `leading?`. It finds the file, gets its bytes and shows every state before the viewer.

## States

| Where | States |
|---|---|
| Before the file | finding it; not found; still being read; couldn't be read; not a PDF; getting the bytes with their share; failed; offline |
| The viewer | opening; a password needed; damaged; failed to start (Try again); ready |
| A passage | highlighted; its area marked; its page only |
| Find | reading the text; no text; searching; no matches; n of m |
| Selection | none; actions shown |
| Size | fit to width (default, at most 150%); fit whole page; a chosen zoom (50%–400%) |

## Behavior

`35-reader.md` §5. Ctrl+F / ⌘F opens Find while the reader is on screen (in `panel` mode, while focus is in it). The page on screen is reported as it settles; the address and the device's memory are the caller's.

## Motion

`35-reader.md` §7: smooth scrolling to a passage, match or page (at once under reduced motion); the selection's actions enter from the foot.

## Sound

`success`, subtle, when a passage is copied; `navigate`, subtle, for a contents entry. Otherwise silent.

## Accessibility contract

`35-reader.md` §11: real text in reading order; a hidden "Page n" at each page; a focusable pages scroller; the toolbar's controls named, 44 px; statuses in `output`; never colour alone; forced colours keep the page's own ground on a plate.

## RTL

The chrome mirrors; the pages do not. Interface numbers in the interface's digits; a citation's page in its own.

## Copy keys

`src/features/reader/messages.ts` (`reader.*`), merged by `ReaderI18n`; the app's catalog holds `reader.title` and `library.read` (the Library's own catalog).

## Security

`34-reader-architecture.md` §9: no evaluation, no scripting, no XFA, no forms, no WebAssembly, the worker through the Trusted Types policy, PDF.js's files from this origin, links to `https:`, `http:` and `mailto:` only.

## Tests

`src/features/reader/*.test.ts`; `e2e/reader.spec.ts` (the viewer alone, every fixture, three engines); `e2e/app/reader.spec.ts` (the app under its content policy); `e2e/backend/reader.spec.ts` (a real backend and storage).
