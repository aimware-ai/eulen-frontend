# Library: architecture

- **Status:** written 2026-12-08 at the founders' instruction to prepare the Library's scope and requirements, approve them, and build them; **approved by the founders on 2026-12-08** under that explicit instruction, with every decision in §12. The design brief is `26-library.md` ("B §n" below).
- **Extends:** `19-workspace-architecture.md` (the workspace, its frame, its providers), which reserved `/library` and `/library/$itemId` (§3) and left thread search and "save to Library" to this work (§2; `20-chat.md` D5).
- **Sources, read for this document:** `eulen-backend` at `244a3753`: `EULEN_UX_BLUEPRINT.md` §4.2, §6.7, §9.8, §13.1–§13.3; `EULEN_BACKEND_ARCHITECTURE.md` §16.1, §16.4, §26.2; `eulen/workspace/library_router.py`, `library.py`, `models.py`, `reference_manager_router.py`, `export_router.py`, `exports.py`, `bibliography.py`; `eulen/chat/schemas.py` (`ScopeRequest`, `CitationResponse`), `attachment_router.py`; `eulen/knowledge/scope.py`; `eulen/accounts/storage.py`, `entitlements.py`; `eulen/security/headers.py`. This repository: `src/features/chat/`, `src/features/attachments/`, `src/features/drafts/`, `src/lib/api/`, `src/components/`.

## 1. Why, how, what

- **Why.** A student's material outlives one conversation: the lecture slides they keep coming back to, the passage that settled an argument, the references their supervisor gave them. Today it disappears into whichever thread it was attached to. The Library keeps it in one place the student owns, and lets them point a question at it.
- **How.** One surface beside Chat in the rail, on every plan. Search first, not a folder tree (blueprint §4.2). Everything in it is the student's own: files they added, passages they saved from answers, references they imported. Nothing from Eulen's own sources is browsable (blueprint §4.2, `CLAUDE.md` §6 item 1).
- **What.** The list with search and filters (§3–§5), adding files (§8), an item's page (§9), saving a passage from an answer (§10), narrowing a question to an item (§11), importing references (§12 of the brief, §7 here), exporting citations (§7.5), and the backend changes this needs (§13).

## 2. Objects and tasks

| Object | Tasks, most frequent first |
|---|---|
| Item | find it (search, kind, tag); open it; ask about it; tag it; write a note; rename it; export its citation; remove it (with undo) |
| File being added | add (picker or drop); watch it become ready; see why it failed |
| Passage (an answer's citation) | save it to the Library, from the source panel |
| Several items | select them; export their citations as one bibliography; remove them (with undo) |
| Reference manager | connect Zotero or Mendeley; sync now; disconnect; import an EndNote, BibTeX or RIS file |
| A paper's own reference list | read it; download it as BibTeX or RIS |

## 3. Addresses and the route tree

| Address | Purpose | Guard |
|---|---|---|
| `/library` | The list. Search params `q` (the search), `kind` (`files`, `passages`, `references`), `tag` | signed in |
| `/library/$itemId` | One item | signed in; an item that is not the student's, removed, or absent is the "not in your Library" state |
| `/library/import` | Reference managers and file import. Search params `vendor`, `result`, `reason` are where the backend's OAuth callbacks land (§7.3) | signed in |

Route files, each its own chunk (`FRONTEND_TECH_STACK.md` §3.2): `_app.library.index.tsx`, `_app.library.$itemId.tsx`, `_app.library.import.tsx`. Screens live in `src/features/library/`, and each wraps itself in `LibraryI18n`, as the plans pages wrap themselves in `BillingI18n`, rather than a layout route doing it: a layout chunk that imports `react-intl` and nothing of the screens' shared components moved `react-intl` from a shared chunk into the entry, which lengthened `/sign-in`'s first script task and put its Total Blocking Time over its 200 ms budget (measured 2026-12-08: entry chunk 365 KB raw against main's 311 KB; without the layout route, 316 KB).

**The rail.** Library is a surface on every plan, after Chat (`20-chat.md` §5.1; the backend has no Library entitlement, so the client gates nothing). It is current on every `/library…` address. The workspace's place (`src/features/chat/routing.ts`) matches `/library` by prefix, so `/library/$itemId` heads the bar with the Library's title and the Chat surface is not current there.

## 4. What the URL holds

| State | Where | Why |
|---|---|---|
| The search, kind, tag and course | `?q=`, `?kind=`, `?tag=`, `?course=` | a filtered view is restorable and Back returns to it |
| The moment of a recording | `?t=` (seconds) on the item | a passage can be linked to where it is said |
| Which item | path | shareable to oneself, restorable |
| An OAuth result | `?vendor=&result=&reason=` on `/library/import`, read once and then removed with `replace` | the provider's round trip ends here; a reload must not repeat the message |
| Selection, open menus, a tag being typed, a note being edited | component state | not a view anyone restores |

Search params are validated with Zod in each route and a bad value is dropped (as `src/features/billing/search.ts`).

## 5. Who owns what

| State | Owner | Key |
|---|---|---|
| A page of items for a search | TanStack Query, infinite on the backend's cursor | `["library", "items", { q, kind, tag, course }]` |
| One item (with its read URL) | TanStack Query | `["library", "item", id]`, refreshed before its URL expires (§9) |
| Tags and their counts | TanStack Query | `["library", "tags"]` |
| Limits and storage | TanStack Query | `["library", "capabilities"]` |
| Reference managers | TanStack Query | `["library", "managers"]`, polled while a sync or file import runs |
| A paper's reference list | TanStack Query | `["library", "references", id]` |
| Files on their way (hash, open, put) | the Library's uploads store (Zustand), per account | module store in `src/features/library/uploads.ts`, aborted and cleared on sign-out or account change |
| Ingest progress of a new item | TanStack Query, polled 1 s → 5 s while `pending`/`processing`, paused when hidden | the item key |
| Exports on their way | the workspace's exports provider (`src/features/exports/`) | per subject |

Server data is never copied into Zustand. The uploads store holds only what the server does not know yet (local file, stage, bytes sent) and the item id once the backend gives one.

## 6. Paging

`GET /v1/library/items` returns a JSON array and names the next page in `X-Next-Cursor` (exposed to browsers, `eulen/security/headers.py`). The client gains one operation, `ApiClient.requestPage`, which parses the body like `request` and also returns the `X-Next-Cursor` header (`null` on the last page). The cursor is opaque. Council sessions use the same headers; the client no longer lists them since D40 (a session is found in its thread).

## 7. The backend contract, as the screens use it

### 7.1 Reads

| Read | Used by |
|---|---|
| `GET /v1/library/items?query&kind&tag&course_id&recordings&limit&cursor` | the list (`limit` 50) |
| `GET /v1/library/items/{id}` (with `url` when a file is ready) | the item page; polling a new upload |
| `GET /v1/library/tags` | the tag filter |
| `GET /v1/library/removed` | Recently removed: the last 100 |
| `GET /v1/library/items/{id}/transcript` | what is said in a recording, each passage with where it begins |
| `GET /v1/capabilities/library` | tag and note limits; storage line; EndNote cap |
| `GET /v1/capabilities/attachments` | what files may be added (the same registry, the existing query) |
| `GET /v1/library/items/{id}/references?format=json\|bibtex\|ris` | a paper's reference list, when `has_references` |
| `GET /v1/reference-managers`, `GET /v1/reference-managers/endnote/imports/{id}` | the import page |

### 7.2 Writes

| Write | Notes |
|---|---|
| `POST /v1/library/items/upload` then `PUT` to storage | as attachments (doc 19 §9.2), with the Library's `upload.content_type` |
| `PATCH /v1/library/items/{id}` `{title?, tags?, note?}` | optimistic; a failure restores and says why |
| `DELETE /v1/library/items/{id}` / `POST …/restore` | remove with Undo |
| `POST /v1/library/items/pin` `{message_citation_id}` | from the source panel; returns the existing item when already saved |
| `POST /v1/reference-managers/{zotero\|mendeley}/connect` → navigate to `authorize_url` | the provider returns to `/library/import` |
| `POST /v1/reference-managers/{vendor}/sync`, `DELETE /v1/reference-managers/{vendor}` | |
| `POST /v1/reference-managers/endnote/import` then `PUT` | `.ris`, `.bib` or `.xml`, up to the published cap |
| `POST /v1/references/lookup` `{identifier}` | what a DOI or address is, or why nothing was found; saves nothing |
| `POST /v1/library/items/reference`, `PUT /v1/library/items/{id}/reference` | a reference's details (`reference.fields`), added or replaced whole |
| `POST /v1/references/citations` `{item_ids, style, language}` | references written in a style, by rule; stored nowhere and free |
| `POST /v1/exports` `library_item` or `library_items` | one citation, or a bibliography of the selection |

### 7.3 OAuth round trip

The student presses Connect; the client asks for `authorize_url` (https only) and navigates the tab there (a full navigation, so nothing is lost: the Library has no unsaved state on that page). The provider returns to the backend's callback, which connects nothing itself: it holds the grant under a single-use handle (ten minutes) and redirects to `/library/import?vendor=…&result=authorized&completion=…`, or `result=failed&reason=denied|expired|unavailable`. The page removes the params at once (`replace`), then claims the grant with `POST /v1/reference-managers/{vendor}/complete` `{completion}` under the student's bearer token, saying "Connecting…" meanwhile, and then connected, or why not (a handle used, expired or begun by another account is `not_found`, said as expired). Only the account that began the connection can claim it, so a provider link sent to someone else cannot put their library into the sender's account (eulen-backend #165).

### 7.4 Refusals and their words

A refusal is shown in the backend's own message, and in general words where it sent none (`failureToast`, `src/features/chat/failures.ts`; for a file on its way, `src/features/attachments/failures.ts`, which also words each ingest `error_reason`). The codes a Library route can return: `attachment_rejected`, `attachment_too_large` (with the cap), `storage_full` (with the allowance), `email_unverified`, the credit refusals (`window_exhausted` with its reset in the student's time and, beyond today, day; `free_allowance_exhausted`; `too_many_actions`; `cost_ceiling_reached`; `exceeds_window`), `rate_limited`, `not_found`, `scope_unavailable`, `provider_unavailable`. `storage_full` can also answer bringing a removed file back, since a removed one takes no room (2026-12-25).

### 7.5 Exports

A citation (one item) or a bibliography (the selection, up to 500) is asked for, rendered, followed (1 s → 5 s) and downloaded by `src/features/library/exports.ts`, one toast following each file to its end; a file on its way keeps going while the student uses the rest of Eulen and stops on sign-out. Chat's reports have their own exports provider (eulen-frontend #64, not yet merged when this was built); when it is on `main`, the two become one provider for every export subject, keeping the report path as it is.

## 8. Adding files

1. What may be added is `GET /v1/capabilities/attachments`: the picker's `accept`, each type's cap. A file over its cap, of a type not read, or empty is refused in place before anything is sent.
2. Several files may be added at once; two upload at a time, the rest wait their turn. An account may have ten files on their way or being read at once (`too_many_actions`): one more than that keeps its place and is asked for again after 5 seconds, then 10, doubling, six times in all, and only then says why, with Retry (2026-12-25).
3. Each file is hashed off the main thread (the existing worker), opened with `POST /v1/library/items/upload`, and `PUT` to storage when the response has `upload` (with exactly `Content-Type: upload.content_type` and the declared length). A file already in the Library returns its existing item, which the list shows as already there.
4. The new item is then polled until `ready` or `failed`. Files on their way are shown above the list; they keep going while the student uses the rest of Eulen and stop on sign-out.
5. The hash, open, put loop is shared with Chat's attachments (`src/features/attachments/transfer.ts`), extracted from `uploads.ts`; Chat's behavior does not change.

## 9. An item's page

- Read with `GET /v1/library/items/{id}`. A ready file carries a presigned `url` that lives 300 s; the query is refetched every 240 s while the page is visible, so "Open" always holds a live link. "Open" is a link to that URL in a new tab, where the browser shows the file in its own viewer or downloads it. A picture is shown on the page, read into a `blob:` address (`ApiClient.readFromStorage`), as profile pictures are.
- A recording plays from the address it was first given, not each renewed one, since changing it would start the player over; when that one lapses, the player takes a new one and goes on from the same place. Its captions are cues added from the transcript, so no file and no further policy is needed for them. The page's policy admits object storage as a source of media (`media-src`, `FRONTEND_TECH_STACK.md` §8.2).
- A pinned passage shows its text beside the evidence rule, its source title and page. An imported reference shows its authors, year, venue, DOI and link.
- Tags and note are edited in place. The title is renamed in place (`InlineRename`).

## 10. Saving a passage from an answer

The source panel (`?source=`) gains "Save to Library": `POST /v1/library/items/pin` with the citation's id. The backend returns the existing item when the passage was saved before, so pressing it twice never makes two. A success says "Saved to Library" with "Open".

## 11. Narrowing a question to a Library item

- **From the Library:** "Ask about this" on an item puts it in the new chat's draft as its scope (`drafts["new"].scope = { kind: "library_item", id, label: title }`, replacing any scope there) and opens `/`. The draft's words stay.
- **From the composer:** the `@` list shows the student's Library items matching what follows `@`, searched on the server as they type (the same search as the list, 8 results), after this thread's own files. The Composer's list gains `onQuery` and `pending` so a list can be fed by a search (`components/Composer.md`, extended).

## 12. Decisions

Approved by the founders on 2026-12-08 with this document.

| # | Question | Decision | Why |
|---|---|---|---|
| L1 | Where the Library sits | A rail surface after Chat, on every plan | Blueprint §4: coequal with Chat; the backend gates nothing. |
| L2 | The list's form | A virtualized list of rows (like the thread list), not the Data Table | The backend pages by cursor with no total; the Data Table's server mode needs a total and does not virtualize (`FRONTEND_TECH_STACK.md` §3.7). Rows read better for titles of any length in two languages. |
| L3 | Filters | One search; kind as All, Files, Recordings (2026-12-23), Passages, References (references and bookmarks together); one tag; one course (2026-12-23) | What the backend can filter; three kinds the student recognizes, not four internal ones. |
| L4 | Removing | Immediate, with Undo (`restore`) | `CLAUDE.md` §4.3 prefers undo; the backend removes softly. |
| L5 | Reading a file | The browser's own viewer, in a new tab, from a live presigned link; pictures shown on the page. **Resolved 2026-12-10 by `34-reader-architecture.md`:** a ready PDF is read in Eulen's reader (Read, `/read/library/$itemId`), where a citation of it is shown at its sentence and a passage can be asked about; every other file keeps Open in a new tab | The browser's viewer is complete, accessible and costs nothing; an in-app PDF viewer (Lector on PDF.js, 200 KB) earns its place when there is something to do inside the file (highlights, citations), which there now is. |
| L6 | Saving from an answer | One action, "Save to Library", in the source panel; it saves the passage | One place, where the student is reading the evidence. Bookmarking a whole document needs a document id no client response carries; the passage carries its source's title. |
| L7 | Several items | A Select mode: export their citations as one bibliography, or remove them with one Undo | The blueprint's "bibliography compiled from the Library" (§13.1); selection is the convention. |
| L8 | Uploads while away | Kept in a per-account store; they continue across the app, stop on sign-out | Adding a dozen files should not hold the student on one page. |
| L9 | Storage | A quiet line under the list: "{used} of {allowance} used" | Disclosed, never discovered on rejection (`EULEN_BACKEND_ARCHITECTURE.md` §7.6). |
| L10 | Thread search | Not in this work | No backend search over threads exists; searching only loaded threads would claim what it has not done (`20-chat.md` D5). It needs a backend endpoint and the Chat surface; it is reported to the founders as an open item. **Since built:** `20-chat.md` §15, which finds Library items too. |
| L11 | Flashcards from an item | Not in this work | They are their own surface (blueprint §13.2). |
| L12 | What the Library does not take on (2026-12-23) | No folder tree and no separate hub of saved things | Courses, tags and search already place an item, and an item can be in several courses; a second tree would be one more thing to keep tidy. |

## 13. Backend changes this relies on

Made by a subagent in `eulen-backend` under `CLAUDE.md` §1.3, reviewed by the lead: **eulen-backend PR #165** (migration 0072). Also: `existing` on the upload, pin and bookmark answers; a reference's `year` is a whole number; a file import can also end `import_failed`. All additive except L3's new limit on `query` length.

| # | Gap | Closed by |
|---|---|---|
| L1 | Items had no date, file details, passage, reference details or "has references" | `created_at`, `mime`, `bytes`, `page_count`, `passage {text, page, source_title}`, `reference {authors, year, venue, doi, url, item_type}`, `has_references` |
| L2 | A file could not be opened | `url` on `GET /v1/library/items/{id}` when ready |
| L3 | Search was titles only; no kind filter | `query` (≤ 200) over title, note and tags; repeatable `kind` |
| L4 | No tag list | `GET /v1/library/tags` |
| L5 | A removal could not be undone | `POST /v1/library/items/{id}/restore` |
| L6 | Saving a passage twice made two | Pin and bookmark return the existing item |
| L7 | No rename; a note could not be cleared | `title` on `PATCH`; `note: null` clears |
| L8 | Connecting Zotero or Mendeley could not work from the app | Server-side OAuth state; Zotero's state through its callback; callbacks redirect to `/library/import` with a single-use handle the starting account claims (`POST …/complete`), closing the account-linking attack a cookie-free callback would open |
| L9 | A file import's outcome was invisible | `reference_file_imports`; `import_id`; `GET …/endnote/imports/{id}`; `last_import` |
| L10 | No published limits or storage use | `GET /v1/capabilities/library` |
| L11 | A removed item could be exported; no bibliography of several | removed items refused; `library_items` with `subject_ids` |
| L12 | A turn's scope had no bound | `ids` at most 50 |

## 14. Every state

The brief's §9 lists every state with its words. In summary: the list (loading, ready, loading more, empty, no results, failed, offline), files on their way (waiting, hashing, opening, uploading with its share, reading, ready, failed with why, refused with why and what to do), an item (loading, ready, not in your Library, failed; a file still being read or failed; a picture loading or failed), saving (saving, saved, already saved, failed), import (unavailable, not connected, connecting, connected, syncing, synced with counts, sync failed, needs reconnecting; a file being imported, imported with counts, failed with why), exports (on their way, ready, failed with Try again).

## 15. Verification

- **Unit (Vitest):** schemas against the backend's shapes; `requestPage`; the transfer loop and the uploads store (stages, concurrency, refusals, abort on sign-out); failures' words; the routes' search validation; optimistic edits and their rollback; the catalog's parity.
- **App (Playwright, `e2e/app/library.spec.ts`, the stand-in API):** every state of §14 in both languages, keyboard only, axe, at 320 px and 200% text.
- **Real backend (`e2e/backend/library.spec.ts`):** add a text file and see it ready; search and filter; tag, note, rename; remove and Undo; save a passage from an answer and find it; ask about an item and see the turn's scope; export a citation.
- **Budgets:** the Library's route chunks within 120 KB each; the first signed-in route unchanged (`pnpm size`).
