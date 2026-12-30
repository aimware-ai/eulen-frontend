# The reader: architecture

- **Status:** written, approved and built on 2026-12-10 under the founder's instruction to deliver the Document reader (audit area #17) end to end.  The founders decided F1–F4 the same day (§12). That instruction is the approval to build; it overrides `CLAUDE.md` §4.1's requirement that a new surface's brief be approved before UI is built (`CLAUDE.md` §2, named once here). Every decision in §12 is approved by the founders 2026-12-14 (D37). The design brief is `35-reader.md` ("B §n" below).
- **Resolves:** `25-library-architecture.md` L5, which deferred an in-app PDF viewer until there was "something to do inside the file (highlights, citations)". There now is: a citation of the student's own file is shown at its sentence, and a passage selected can be asked about.
- **Extends:** `19-workspace-architecture.md` (the frame, `?source=`), `20-chat.md` §5.7 (the source panel), `25-library-architecture.md` / `26-library.md` (an item's page), `components/SourcePanel.md`, `components/Attachment.md`.
- **Sources, read for this document:** `eulen-backend` at `152b69e7` and branch `feat/reader`: `eulen/chat/router.py` (`read_cited_page`), `service.py` (`cited_page_image`, `readable`), `schemas.py` (`CitationResponse`, `PageImageResponse`, `ScopeRequest`), `eulen/workspace/library_router.py`, `library.py`, `models.py` (`LibraryItem.id` is the corpus document's), `eulen/chat/attachment_router.py`, `eulen/knowledge/geometry.py` (stored rectangles), `ingestion/upload.py` (`_store_page_images`: a born-digital upload keeps no page picture), `ingestion/registry.py` (25 MB for a document), `eulen/data/objects.py` (`presigned_read_url`, 300 s), `tools/bucket_cors.py`; `EULEN_UX_BLUEPRINT.md` §4.2, §6.2; `EULEN_BACKEND_ARCHITECTURE.md` §10.4, §32.38. This repository: `build-tools/csp.ts`, `server/Caddyfile`, `src/lib/security/trusted-types.ts`, `src/lib/api/client.ts`, `src/features/chat/`, `src/features/library/`, `src/components/source/`. Lector 3.17.2 and pdfjs-dist 5.5.207 as installed.

## 1. Why, how, what

- **Why.** Eulen's promise is "here's exactly where it came from" (blueprint §6.2: "the passage, not just a title — so the student can verify without leaving the conversation"). For a book, the backend keeps a picture of the cited page. For the student's own file it keeps none: "the student's own file is what a highlight is drawn over" (`upload.py`). Until now nothing drew it, so a citation of a student's own lecture notes showed only its words. And a file in the Library could only be opened in another tab, away from everything Eulen can do with it.
- **How.** One viewer, Lector on PDF.js (`FRONTEND_TECH_STACK.md` §3.8), in two places: **beside the conversation**, where a citation of the student's own file opens at its sentence, highlighted, without losing the student's place in the answer; and **on its own address**, where a Library file or an attachment is read whole. What is selected can be asked about or copied with its citation. Everything the backend does not keep (positions, find) stays in the browser.
- **What.** Addresses (§3), the URL (§4), who owns what (§5), the backend contract and its one addition (§6, §11), getting the file (§7), locating a passage (§8), security (§9), asking about a selection (§10), decisions (§12), states (§13), verification (§14).

## 2. Objects and tasks

| Object | Tasks, most frequent first |
|---|---|
| A cited passage of the student's own file | see it in place, highlighted; read around it; save it (Save to Library, as before); open the file whole |
| A cited passage of anything else | see its page with the passage's area marked; read the quote; save it |
| A PDF in the Library or attached in a conversation | read it; page, zoom, fit; find in it; follow its contents; select and ask about a passage; copy a passage with its citation; come back to where they were |
| Any other file | open it in the browser, as before |

## 3. Addresses and the route tree

| Address | Purpose | Guard |
|---|---|---|
| `/read/library/$itemId` | A Library file in the reader. `?page=`, `?citation=` (§4) | signed in; a file that is not the student's, removed, not a file, or absent is "not in your Library" in place |
| `/read/attachment/$attachmentId` | A file attached in a conversation | signed in; another student's attachment or an absent one is "not available" in place (the backend reads an attachment to its owner only) |
| `/chat/$threadId?source=` | unchanged; the source panel now holds the reader when the source is the student's own file (§6.2) | as before |

Route files `_app.read.library.$itemId.tsx` and `_app.read.attachment.$attachmentId.tsx`, each its own chunk with `ReaderScreen`. The viewer itself (`src/features/reader/ReaderView.tsx`, Lector and PDF.js) is a further chunk loaded when a file is ready to show, from either place (§8.1 D: 200 KB on demand). `src/features/reader/` holds the feature; its words are its own catalog (`messages.ts`, merged by `ReaderI18n`), as the Library's are.

**The rail and the bar.** The workspace's place (`src/features/chat/routing.ts`) maps `/read/library` to the Library, so the Library is current and the bar's heading is "Library"; `/read/attachment` is a page of its own, "Reading" (`reader.title`), with no rail surface current. The file's title is the reader's own heading (h2) in its toolbar.

## 4. What the URL holds

| State | Where | Why |
|---|---|---|
| The page on screen | `?page=`, followed with `replace` 600 ms after the page settles | a reload or a link opens there; Back leaves the reader instead of paging back through it |
| A citation's passage | `?citation=`, kept while its page is on screen and dropped as the student pages away | the passage is shown and highlighted, only if the backend confirms the citation quotes this very file (§6); a reload after reading on opens where the student is |
| Zoom, fit, Find, selection, the contents sheet | component state | not a view anyone restores |
| The reader beside a conversation | `?source=` (unchanged) | the panel's own state is the passage; its page is not in the address |

Both parameters are validated with Zod (`search.ts`) and a bad value is dropped. An address with neither opens where this device last left the file (§5), or at the start.

## 5. Who owns what

| State | Owner | Key |
|---|---|---|
| The file (title, type, status, its live read address) | TanStack Query, polled 1 s → 5 s while Eulen reads it; refetched every 240 s while ready, so its 300 s address never lapses; a failed refresh keeps an open file open | `["library", "item", id, "readable"]` or `["attachments", id, "readable"]` |
| The file's bytes | TanStack Query, fetched once with progress, kept 120 s after the reader closes (so the panel's "Open in the reader" does not fetch again) | `["reader", "bytes", kind, id]` |
| Whether a citation quotes the student's own file | TanStack Query, 60 s fresh | `["citations", "source", id]` |
| The page picture (other sources) | as before (`usePagePicture`) | `["citations", "page", id]` |
| The open document, pages, zoom, selection | Lector's store (Zustand, its own) inside the viewer | — |
| Where the student was in each file | the server (`reading_positions`, F4), read once as a file opens and written at most every 10 s as the student moves on (the last place always, and at once when the page is hidden; the page a file merely opened at is never written, so an older place cannot overwrite a newer one the server could not say in time); this device's `localStorage` (the 100 most recent files, a file id, a page and a time) as the fallback while the server cannot be reached. The later of the two wins | `["reader", "place", kind, id]`; `eulen.reader.places.<userId>` |
| A passage asked about | the composer's draft (`drafts`), as quotation and scope (§10) | the thread's draft, or the new chat's |

## 6. The backend contract, as the reader uses it

### 6.1 Reads

| Read | Used for |
|---|---|
| `GET /v1/library/items/{id}` | a Library file: `kind` (only `upload` is a file), `title`, `mime`, `ingest_status`, `error_reason`, and `url` once ready |
| `GET /v1/attachments/{id}` | an attachment: `filename`, `mime`, `ingest_status`, `error_reason`, `url`; owner only |
| presigned `GET` to object storage | the file's bytes (§7) |
| `GET /v1/citations/{id}/source` (added, §11) | whether a citation quotes the viewer's own readable file, which one and its type, its page, the passage's rectangle and its quote |
| `GET /v1/citations/{id}/page` | the page picture, for every other source, as before |
| `GET`/`PUT /v1/library/items/{id}/position`, `/v1/attachments/{id}/position` (added, §11) | the student's place in the file: `{page, read_at}`, the later `read_at` kept; asked for at most 3 s as a file opens without a page in its address |
| `POST /v1/library/items/passage` (added, §11) | saving a selected passage: `{file: {kind, id}, page, text}`; the backend keeps it only if the words are in the file's own text on that page or one beside it (`passage_not_in_file`), and keeps the file's text, not the client's |

### 6.2 The source panel's choice

When a source opens beside the conversation, the panel asks both `/source` and, for a source with a page, `/page`. If `/source` answers with a PDF, the source is the student's own PDF: the panel shows the reader, open at the passage, under the quote and Save to Library. The student's own picture or Office file keeps the page's picture, as any other source does. If it is `not_found` (a book, another member's file in a shared conversation, a removed file, an attachment still being read), the panel shows the page's picture as before, now with the passage's rectangle (`CitationResponse.bbox`) drawn over it, or only the quote where there is no picture.

### 6.3 Refusals

Every refusal the reader can meet is said in place (B §8): `not_found` on the file (not the student's, removed, or a passage or a reference rather than a file), a file still being read, a file Eulen could not read (`error_reason`, through the attachments' existing words), not a PDF, a lapsed read address (renewed once from the backend, then said), a transport failure or being offline (Try again), and the viewer's own: a file that needs a password, a damaged file.

## 7. Getting the file

- The read address is a presigned `GET` on the attachment bucket (`OBJECT_STORAGE_PRESIGNED_TTL_SECONDS`, 300 s). The bucket's CORS rule already admits `GET` from Eulen's web origins (`tools/bucket_cors.py`); the content policy already admits the storage origin in `connect-src` (`build-tools/csp.ts`). Nothing changes on either.
- **The whole file is read, with its progress** (`ApiClient.readFileFromStorage`, added): the body is read as it arrives, its share told from `Content-Length` (a CORS-safelisted header), and an attempt ends after 15 s with nothing arriving rather than after a fixed time, so a 25 MB file on a slow connection still arrives. A lapsed address (`403`) is not retried: the file is read again from the backend for a fresh address, once.
- **Range requests are not used** (R5). PDF.js could fetch only the pages it draws, but its ranges would outlive a 300 s address within one reading session, the bucket exposes no `Accept-Ranges`/`Content-Range` to the page (and should not have to), and a PDF Eulen reads is at most 25 MB (`registry.py`). Progressive rendering still applies: PDF.js parses the whole file in its worker and Lector draws the opening page before laying out the rest (`progressive`).
- PDF.js is handed a copy of the bytes (it transfers what it is given to its worker), so the cached bytes stay whole for the next opening.

## 8. Locating a cited passage

A citation carries its quote and the passage's chunk rectangle (`bbox`, fractions of the visible, rotated page, top-left origin: `geometry.py`). The reader:

1. loads the cited page's text from PDF.js and looks for the quote in a folded form of both (no white space, no soft or line-end hyphens, compatibility forms such as ligatures, one case, one kind of quote and dash, no tatweel or direction marks), mapping the match back to the page's own characters (`locate.ts`);
2. if the whole quote is not on the page (it runs on to the next, or the two readings differ), looks for its first 48 folded characters, once and only once, and marks only those: the rest of the quote is not claimed to be there;
3. draws the match's rectangles (Lector's `calculateHighlightRects`) in the evidence colour, and scrolls to centre the first;
4. failing that, marks the passage's rectangle from the backend; failing that, opens at the page. What was found is said to assistive technology ("highlighted on page 3", "marked on page 3", "on page 3"). Nothing is claimed that was not found.

## 9. Security

The PDF is untrusted (`CLAUDE.md` §7.4). The policy does not loosen; PDF.js is made to fit it.

- **`pdfjs-dist` is pinned to 5.5.207, exactly.** GHSA-hq66-cqwq-w95j (CVE-2026-16633, high: script execution through a malicious PDF) affects `>= 5.6.83, < 6.2.108` and is fixed only on 6.x, which Lector 3.x does not support (peer `^5.5.207`). 5.5.207 is outside the affected range, and the advisory's own conditions are also absent here: the reader never creates PDF.js's scripting sandbox and the content policy forbids script evaluation. Moving to 6.x is a founder decision (§12, F1; `CLAUDE.md` §8.1).
- **No evaluation:** `isEvalSupported: false`. **No XFA**, and **forms are not drawn** (`renderForms={false}`); the annotation layer draws links and nothing interactive.
- **A worker per document** is created by Eulen through its Trusted Types policy (`trusted-types.ts`, `pdf`) and given to PDF.js with that document (`PDFWorker` on Eulen's port), and ended with it. A worker shared through `GlobalWorkerOptions.workerPort` is ended by PDF.js when its first document closes, so the full reader opened from a conversation's panel would fail to open (found by the real-backend test). `worker-src 'self'` is unchanged.
- **No WebAssembly** (`useWasm: false`): the policy does not allow compiling it (`'wasm-unsafe-eval'` is absent). PDF.js 5.5 decodes JBIG2 and CCITT in JavaScript when its WebAssembly decoder is unavailable, and JPEG 2000 with its JavaScript decoder, served from this origin; colour profiles are approximated, as before PDF.js 5.
- **Its files from this origin.** CMaps, standard fonts and the JavaScript JPEG 2000 decoder are emitted by the build under `/assets/pdfjs-5.5.207/` (`vite.config.ts`, `pdfjsAssets`), replacing Lector's default of a public CDN, which the policy would refuse.
- **Lector is patched** (`patches/@anaralabs__lector@3.17.2.patch`) where it broke the policy: it emptied the text layer with `innerHTML = ""`, which Trusted Types refuses (the text layer never rebuilt), and it injected two `<style>` elements, which `style-src` refuses. The patch uses `replaceChildren()` and ships those rules in `reader.css`. Lector's `SelectionTooltip` is not used, so `@floating-ui/react` stays out of the bundle's paths that run.
- **Links** in a file open only `https:`, `http:` and `mailto:`, in a new tab with `noopener noreferrer` (`links.ts`); any other scheme is drawn without a destination.
- Verified under the production policy in Chromium, Firefox and WebKit: no violation, text layers built, the passage found (§14).

## 10. Asking about a selection

Selecting text in the reader shows its actions at the reader's foot (B §5.4): **Ask about this**, **Make a card** and **Save to Library**, with the rest under **More**.

- **Ask about this** adds to the composer's draft a quotation headed by its source ("From Lecture 4.pdf, p. 3:" then `> the passage`) and narrows the turn to the file (`ScopeRequest` `library_item` or `attachment`, replacing any narrowing the draft had). On the reader's own address it goes to the new chat (`/`); beside a conversation, to that conversation's composer, which takes focus (below 88 rem, where the panel is a sheet over the composer, the sheet closes first). Nothing is sent. The page in the heading is a locator and keeps its digits.
- **Two ready questions** ("Explain it simply", "Pick out the key ideas") do what Ask does with the question already written. Nothing is sent.
- **Make a card** opens a small form with the passage as its answer and a set to put it in (a new one, or one of the student's). The backend keeps the page and the words only where it finds them in the file (`28-flashcards-architecture.md` §6.2). Its code loads when it is first opened.
- **Copy with citation** writes `“passage” (Title, p. 3)` to the clipboard (Arabic: `«…» (العنوان، ص. 3)`).
- **Save to Library** (F2, approved 2026-12-10) saves the selection as a passage of the Library (`POST /v1/library/items/passage`), with the file's title and the page. The backend matches the words against the file's own text (white space, line-end hyphens, ligatures and quotation marks aside) and keeps the file's text; words it cannot find there are refused (`passage_not_in_file`) and said so ("Try selecting fewer words."), never saved as if they were. The same passage saved again answers "Already in your Library". A saved passage from the student's own file carries `source_file`, so its Library page offers "Read in the file" at its page. A selection longer than 2,000 characters is refused before it is sent.

## 11. The backend change

Made by a subagent in `eulen-backend` under `CLAUDE.md` §1.3, reviewed by the lead: **eulen-backend `feat/reader`** (no migration).

| # | Gap | Closed by |
|---|---|---|
| R-B1 | A client could not tell whether a citation quotes the viewer's own file, nor which: `CitationResponse` names a title, not a document | `GET /v1/citations/{citation_id}/source` → `{kind: "library_item" | "attachment", id, mime, page,\| "attachment", id, page, bbox, quote, char_start, char_end}`, only when the citation is verified, its answer readable by the viewer, the document is the viewer's own and live, and it is the viewer's ready Library upload or ready attachment; `not_found` for every other case alike (§21.2). In `eulen/workspace/library.py` beside `_owned_citation`, since the import contract puts `chat` beneath `workspace` |
| R-B3 (F2) | A passage could be saved only from a citation | `POST /v1/library/items/passage`; `passage_not_in_file` (422); `PassageResponse.source_file`; `max_passage_length` on `GET /v1/capabilities/library` (eulen-backend `feat/reader-2`) |
| R-B4 (F4) | The place in a file lived on one device | `reading_positions` (migration 0080, renumbered at rebase), `GET`/`PUT …/position` with last read wins and a future time clamped to now; in the account export, erased with an erased item (eulen-backend `feat/reader-2`) |
| R-B2 | `CitationResponse.bbox` was documented as PDF points; stored boxes are fractions of the page, top-left origin | the docstring corrected; six test fixtures that stored point boxes corrected |

## 12. Decisions

Approved by the founder's delivery instruction of 2026-12-10, each approved by the founders 2026-12-14 (D37).

| # | Question | Decision | Why |
|---|---|---|---|
| R1 | Where the reader lives | Both: beside the conversation for a citation of the student's own file, and on its own address for a Library file or an attachment | Blueprint §6.2 asks to verify "without leaving the conversation"; reading a whole file is its own task. One viewer serves both. |
| R2 | Opening a citation of the student's own file | The file, open at the sentence, highlighted, in the source panel (a sheet below 88 rem); the conversation keeps its place; the full reader one press away at the same page | The student checks the claim against its context and goes back to the answer where they were. |
| R3 | Other sources | The page's picture with the passage's rectangle drawn | The backend already sends the rectangle; drawing it turns a page into "here, exactly". |
| R4 | Finding the sentence | The quote matched in a folded form; its opening; else the backend's rectangle; else the page | Two readings of one file never agree to the character; a wrong highlight is worse than an area. |
| R5 | Getting the file | The whole file with determinate progress; no range requests | §7: a 300 s address, a 25 MB cap, and no bucket change. |
| R6 | Coming back to a file | The address follows the page (`replace`); this device remembers each file's page per account (100 files); a toast says so, with "Start from page 1" | Restorable and honest; since F4 the place is kept on the server, this device's memory staying the offline fallback. |
| R7 | Size | Fit to width, never above 150%; Fit whole page; zoom in steps from 50% to 400% | A page across a wide screen is a line too long to read. |
| R8 | Pages in dark appearance and forced colours | Drawn as the file draws them, on a plate (D19) | A student's file is evidence; recolouring it changes figures and photographs. Lector's recolouring is not used (F3). |
| R9 | Selection's actions | Docked at the reader's foot, not floating | One place for pointer, touch and keyboard, large targets, and no floating-positioning library. |
| R10 | Find | Exact matches over the whole file, current and same-page matches marked, Ctrl+F / ⌘F taken while the reader is on screen (beside a conversation, only while focus is in it) | The browser's find cannot see pages not drawn. Fuzzy matches would claim what is not there. |
| R11 | Contents | The file's own outline in a sheet from the inline start, only when it has one | Progressive disclosure; most handouts have none. |
| R12 | Files that are not PDFs | Not drawn; "This file can't be shown here" with Open in a new tab; the Library item's page keeps Open for them | Never fake a rendering. |
| R13 | PDF.js version | 5.5.207 exactly (§9) | Outside the only open advisory's range while Lector requires 5.x. |
| R14 | Chat attachments | The student's own ready PDF chip is a link to the reader | Another member's file is read to its owner only (`GET /v1/attachments/{id}`). |

**The founders' decisions** (2026-12-10, on the delivery report):

| # | Question | Decision |
|---|---|---|
| F1 | PDF.js 6 | **Decided 2026-12-10: stay on `pdfjs-dist` 5.5.207 until Lector supports 6.x.** It is outside GHSA-hq66-cqwq-w95j's range and the advisory's conditions do not hold here; a move to 6.x waits on Lector's support and is a change to `FRONTEND_TECH_STACK.md` §3.8. Lector's releases are watched. |
| F2 | Saving a selected passage to the Library | **Approved 2026-12-10**: built end to end, with its backend surface, in a follow-up change (`feat/reader-2`), recorded here and in `35-reader.md` when it lands. |
| F3 | A dark rendering of pages | **Not built (lead decision under the founders' condition, 2026-12-10).** The only dark rendering available, Lector's, flips the lightness of everything PDF.js draws as text and vector art while keeping images' pixels, and inverts what it detects as a scan. A figure drawn as vectors (most charts, diagrams and plotted data in lecture slides and papers) would change colour, while a photograph beside it would not, and a scanned page would become a negative: the page would no longer show what the file shows, which breaks R8 and D19 (a picture of a document is not repainted) and the honesty rule. Telling text from figures reliably is not possible from the drawing operations alone. A dimmed page (lower brightness) would misrepresent colour too, and forced colours and increased contrast already keep the page on its own plate. What serves the student at night is the page as it is, on Eulen's dark ground, which the reader already does. Reconsider only if a renderer can recolour text alone, with figures and images untouched. |
| F4 | Reading position across devices | **Approved 2026-12-10**: the place is kept on the server, the device's memory staying only as the offline fallback, last read wins; built in the follow-up change. |

## 13. Every state

B §8 lists each with its words. In summary: the file (finding it, not the student's or removed, not a file, still being read, Eulen couldn't read it, not a PDF, failed or offline with Try again); the bytes (arriving with their share, a lapsed address renewed once, failed or offline with Try again); the viewer (opening, a password needed, damaged, PDF.js failed to start with Try again, ready); a passage (highlighted, area marked, only the page); find (indexing, no text to search, searching, no matches, n of m); selection (none, ready with its actions, copied, copy failed); contents (none: no button; a list); position (opened where you left off, with Start from page 1).

## 14. Verification

- **Unit (Vitest):** the locator (`locate.test.ts`), the device's memory (`position.test.ts`), the address (`search.test.ts`), links (`links.test.ts`), the quotation (`ask.test.ts`), the reader's catalog parity (`messages.test.ts`), `readFileFromStorage` (progress, no token, no retry on `403`), the source panel's area and document slot (`WorkspaceFrame.test.tsx`).
- **The viewer alone (Playwright, design-preview build, `/preview/reader`, `e2e/reader.spec.ts`):** every fixture (`e2e/fixtures/reader`: a lecture with an outline and a link, Arabic, a 240-page file, a scan, a damaged file, a password-protected one) in Chromium, Firefox and WebKit: the sentence highlighted, the area fallback, paging, find, contents, selection's actions, keyboard, axe, both languages and directions, 320 px and 200% text, forced colours, increased contrast, reduced motion.
- **The app (Playwright, production image and its content policy, the stand-in API, `e2e/app/reader.spec.ts`):** a Library file read from its item page, the states before a file shows, an attachment, a citation of an own file in the panel, no policy violation.
- **Real backend (`e2e/backend/reader.spec.ts`):** a ready PDF of the student's own in the Library read from storage through its presigned address and the bucket's CORS rule; `/v1/citations/{id}/source` for an own file and refused for another account.
- **Budgets:** the viewer 157.58 KB of 200 KB on demand; the first signed-in route 382.58 KB of 400 KB against `main`'s 380.56 KB (`pnpm size`); `/sign-in`'s Lighthouse compared with `main`.
