# The Writer: architecture

- **Status:** written and built on 2026-12-10 under the founders' instruction to design, build and deliver the Writer in this session, which stands in for the approval `CLAUDE.md` §4.1 requires (named once, here, as docs 23, 24 and 30 do). Decisions W1–W16 (§13) are lead decisions, open to the founders' review. The design brief is `32-writer.md` ("B §n" below).
- **Extends:** `19-workspace-architecture.md` (the workspace, its rail, the reserved `/writer` addresses), `03-ia-map.md` (the addresses), `21-plans-usage-billing-architecture.md` / `22-plans-brief.md` P6 (the comparison row added when this surface shipped), `28-flashcards-architecture.md` (the shape of a full-domain delivery, followed here).
- **Sources, read for this document:** `eulen-backend` at `e83b0848` and the branch `feat/writer` (§6.4): `EULEN_UX_BLUEPRINT.md` §1.4 (not a plagiarism shortcut: "drafts *with* the student, visibly"), §4.3 (one surface, three sub-editors, tier gate), §13.1–§13.3 (exports, every tier); `EULEN_BACKEND_ARCHITECTURE.md` §16.2, §16.4, §16.4.1, §18.5, §32.54, §32.110; `eulen/workspace/writer_router.py`, `writer.py`, `writer_content.py`, `drafting.py`, `models.py` (`Document`, `DocumentRevision`, `DocumentCitation`, `DocumentEditRequest`), `exports.py` (`DOCUMENT_FORMATS`), `eulen/accounts/entitlements.py` (`WriterAccess`, `permits`, `FREE_SESSION_ACTIONS`), `capabilities.py`. This repository: `FRONTEND_TECH_STACK.md` §3.9 and §8.1 D (Plate, 250 KB), `src/features/cards/`, `src/features/library/`, `src/features/exports/`, `src/features/answer/` (the server-drawn diagrams), `src/lib/api/`, `src/features/drafts/`.

## 1. Why, how, what

- **Why.** Writing is where a student's coursework becomes theirs, and where the temptation to let a tool write it for them is strongest. Every general-purpose assistant answers "write my essay" with a finished essay in a chat window. Eulen's founders ruled that out (blueprint §1.4): Eulen drafts *with* the student, visibly, and never hands over a finished paper. The backend already stores documents as structured content, keeps every revision, and lets Eulen draft a change, but nothing in the app showed any of it, and the drafting route wrote Eulen's change straight into the document, which is exactly the "silent replacement" the blueprint forbids.
- **How.** A document editor whose every word is saved as it is typed, against a version, so nothing is ever overwritten; Eulen's help arrives as a **suggestion the student reviews as tracked changes**, the way a lawyer reviews a counterparty's redline, accepting or rejecting each change; a history that tells who changed what, with what was asked, and brings any version back; and the student's work downloadable on every plan.
- **What.** Addresses (§3), what the URL holds (§4), who owns what (§5), the backend contract and the changes it needed (§6), saving (§7), suggestions (§8), history (§9), the editor (§10), export and delete (§11), entry points and plans (§12), decisions (§13), every state (§14), verification (§15), what is not built (§16).

## 2. Objects and tasks

| Object | Backend | Tasks |
|---|---|---|
| Document | `documents` (kind `doc`, `sheet`, `slides`) | list, create, open, write, rename, download, delete and undo |
| Revision | `document_revisions` | read the history, compare a version with the one before, restore |
| Suggestion | `document_edit_requests` (status `proposed`) | ask, review change by change, accept some or all, reject |

## 3. Addresses and the route tree

| Address | Route file | What it is |
|---|---|---|
| `/writer` | `_app.writer.index.tsx` | The student's documents, most recently edited first |
| `/writer/$documentId` | `_app.writer.$documentId.tsx` | One document: the editor, Ask Eulen, history, download, delete |

Both are signed in (the `_app` guard) and code-split by the router plugin. The editor (Plate and everything only it uses) loads with the document route alone, never with the first signed-in route (§8.1 D: 250 KB, measured in §15). The Writer's words are a feature-local catalog merged inside its screens (`WriterI18n`, the pattern of `CardsI18n`); only the rail's "Writer" is in the app's catalog.

## 4. What the URL holds

- The document, in the path. Nothing else: the panel open beside the text (Ask Eulen, History) and a version chosen in the history are moments of one visit, not places a link should reopen, and a suggestion under review is restored from the backend (§8.4), not from the address.

## 5. Who owns what

| State | Owner |
|---|---|
| The document list, a document as last read, revisions, open suggestions | TanStack Query (`features/writer/queries.ts`), keys under `["writer", …]` |
| The document's content while it is edited | **the editor** (Plate's value), translated to the backend's model on every change (`content.ts`) |
| What is saved, what is not yet, the version it stands on | the autosave (`autosave.ts`), a plain object with its own state, subscribed to with `useSyncExternalStore` |
| Writing not yet saved | the tab (`sessionStorage`, `unsaved.ts`), until the backend has it |
| A suggestion's changes and the student's decisions | the review screen (`Review.tsx`), from the backend's proposal; the decisions are local until Finish |
| Whether the plan includes suggestions | **the backend** (`writer_drafting`), never inferred from the plan's name |

A document is read afresh each time it is opened (`refetchOnMount: "always"`; the editor waits for that read), then never again while it is edited (no refetch on focus): the editor is the truth for its content, and a background refetch could only race the student's typing. The cache follows every version the autosave stores (`onStored`), so the document's page and the list agree with what was saved. A change elsewhere is found by the next save (§7.4), not by polling.

## 6. The backend contract, as the screens use it

### 6.1 Content (`writer_content.py`)

A `doc` is a flat list of blocks: `heading` (`level` 1–3, plain `text`), `paragraph` (`runs`), `bullet_list` and `numbered_list` (`items` of runs, `start`), `diagram` (`format` `mermaid` or `chart`, `spec`). A run is `text` with optional `bold`, `italic`, `link` (`http`, `https`, `mailto` only) and `citation` (`chunk_id`, `quote`, `page`). Bounds: 2,000 blocks, 200 runs a paragraph, 200 items a list, 20,000 characters a run, 500 a heading, 2,000,000 bytes a document. A block of a kind this app does not know is kept and shown as such (§10.4).

### 6.2 Reads

| Call | Use |
|---|---|
| `GET /v1/documents?limit=&cursor=` | the list, most recently edited first, by cursor (`X-Next-Cursor`) |
| `GET /v1/documents/{id}` | one document: `kind`, `title`, `content`, `version`, `updated_at` |
| `GET /v1/documents/{id}/revisions?limit=&cursor=` | the history, newest first, by cursor (new: paged; each revision's `sequence`, `instruction`, `restored_from`) |
| `GET /v1/documents/{id}/revisions/{rid}` | one revision with its content, to compare and restore |
| `GET /v1/documents/{id}/proposals` | the suggestions still waiting for a decision (new) |
| `GET /v1/capabilities` | `writer` (the ladder) and `writer_drafting` (new) for the account and every plan |
| `POST /v1/diagrams/preview` | a diagram block's two pictures, drawn by the server, as in chat |

### 6.3 Writes

| Call | Use |
|---|---|
| `POST /v1/documents` `{kind: "doc", title, content: {blocks: []}}` | a new document, titled "Untitled document" in the interface's language until renamed |
| `PATCH /v1/documents/{id}` `{content}` + `If-Match: <version>` | a save; `409 version_conflict` when the version moved (§7.4) |
| `PATCH /v1/documents/{id}` `{title}` | a rename (titles are not versioned) |
| `DELETE /v1/documents/{id}` | delete (the backend keeps it, `deleted_at`) |
| `POST /v1/documents/{id}/restore` | Undo of a delete (new) |
| `POST /v1/documents/{id}/proposals` `{instruction, target}` + `Idempotency-Key` | ask Eulen; answered with a suggestion that changes nothing (new) |
| `POST /v1/documents/{id}/proposals/{pid}/accept` `{content?}` + `If-Match: <base_version>` | apply all of it, or (with `content`) the changes the student accepted (new) |
| `POST /v1/documents/{id}/proposals/{pid}/discard` | reject it (new) |
| `POST /v1/documents/{id}/revisions/{rid}/revert` | restore a version, as a new revision |
| `POST /v1/exports` `{subject_kind: "document", subject_id, format}` | Word or PDF (a sheet: XLSX or CSV; a deck: PPTX or PDF) |

`If-Match` joined the API client (`RequestOptions.ifMatch`, `src/lib/api/client.ts`); the backend has allowed the header since the start (`ALLOWED_HEADERS`).

### 6.4 Backend changes this relies on (`CLAUDE.md` §1.3)

Made by a subagent in `eulen-backend` (branch `feat/writer`, head `de513c35`), reviewed by this area's owner. One migration (`0077_writer_proposals_and_revision_provenance`, after `0076`). The real-backend tests are pinned to that head (`e2e/backend-stack/backend-commit.txt`).

1. **Suggestions that wait for the student.** `POST /v1/documents/{id}/proposals` runs the same drafting as `/drafts` (same entitlement, same charge, same idempotency, same validation and citation checks) but stores the result on the request row (`proposed_content`, `base_version`, status `proposed`) and leaves the document untouched. `accept` applies it as one `origin=assistant` revision, only onto the version it was written for; with `content`, every unit in it (a block, a slide, a cell) must be the document's own saved text or Eulen's suggestion, so nothing the student did not save and Eulen did not suggest can enter under Eulen's name. `discard` records the rejection. The list returns those still waiting.
2. **Restore a deleted document** (`POST /v1/documents/{id}/restore`): deleting was already soft; Undo needed a way back.
3. **A history that can be told** — revisions paged, each with its `sequence`, the `instruction` behind an assistant revision, and `restored_from` for a revert (column `restored_from_revision_id`).
4. **`writer_drafting`** in the capability matrix, computed by `permits(…, WRITER_DRAFT)`, the same rule that refuses a suggestion; the architecture's text that still promised Idle prose drafting (§16.2, §18.5) corrected to the rule in force since §32.110.
5. **Found while building, fixed with tests:** two saves carrying the same `If-Match` could both pass the version check (the document is now read `FOR UPDATE` by every write); and the old `/drafts` route wrote its answer over a save made while the model answered (it now writes only onto the version it was made from).

The shapes as built: `POST …/proposals` answers `201` with `{id, document_id, status, instruction, target, base_version, content, applied_skills, created_at}`, `content` being the whole document as it would be; the open list holds at most 20, newest first, and still lists one whose `base_version` the document has moved past (the client offers Discard, §8.4); `accept` answers `409 version_conflict` off its version, `422 invalid_scope` with `details.code` `content_not_proposed` or `proposal_discarded`, and the document otherwise; `discard` answers `204`, `422` `proposal_applied` once accepted; `restore` answers the document as it was (nothing purges a deleted document, so there is no window); revisions page by `(sequence, id)`, 50 a page.

## 7. Saving

### 7.1 When

A change is saved after a pause of 1.5 s in typing, and at least every 10 s while typing goes on (`autosave.ts`: `PAUSE_MS`, `MAX_WAIT_MS`). Ctrl/⌘+S saves at once. Asking Eulen, opening the history, restoring a version and downloading first save everything (`flush`), so each acts on exactly what the student sees. Leaving the page keeps what is unsaved in the tab at once, then sends it, a change typed while a save was under way included, after that save. The autosave starts and stops with the screen (`start`, `dispose`), so React's StrictMode, which mounts a screen twice in development, never leaves it stopped. A save answered after the editor started again from another version (an accepted suggestion, a restore) is ignored, and the text is read-only while one of those, an Undo or a conflict's settling runs, so nothing typed meanwhile is dropped.

### 7.2 What the status says

"Saved", "Saving…", and, when it needs the student, a banner: offline, refused (with why), or a conflict. The status line is not a live region (it changes every few seconds); the banners are announced once.

### 7.3 Offline and kept writing

A save that cannot reach the backend leaves the change kept in the tab (`sessionStorage`, keyed by account and document) and tries again: at once when the device is back online, and after a growing wait otherwise (the client's background rounds, 5 s doubling to 5 min). "Try now" tries at once. A reload, or reopening the document in the same tab, finds the kept change and saves it, against the version it was made on, so a change made elsewhere meanwhile is a conflict, not an overwrite. Kept in the tab, not on the device, for the reason the composer's drafts are: signing out, or closing the tab, leaves none of the student's unsaved writing on a shared computer (`DraftsProvider` forgets it on sign-out and when another account opens).

### 7.4 Conflicts

Every save names the version it was edited from. A `409 version_conflict` is first checked against the document as stored: if it holds exactly something this tab sent and never heard back about, that save had happened and only its answer was lost, so it is taken as saved, and whatever was typed since goes next. Otherwise the editor pauses and the banner offers **Keep my version** (saved on top of the other, which stays in the history) or **Use the other version** (mine is saved first, so it stays in the history, then the other is put back on top). Either way nothing is lost; the history holds both.

### 7.5 Refusals

What the backend would refuse is checked before sending, and said in words the student can act on: a heading over 500 characters, a paragraph with more than 200 changes of formatting, more than 2,000 blocks. A run over 20,000 characters and a list over 200 items are split losslessly instead (the words and numbering unchanged). What only the backend can judge (`413` too large, `422` an invalid diagram) is said in the catalog's words, never the backend's technical reason.

## 8. Suggestions

### 8.1 Asking

"Ask Eulen" opens a panel beside the text: what should change, in the student's words (up to 2,000 characters), and its scope: **the part the cursor is in** (one block, the backend's `target`, counted as the backend stores the blocks: a list longer than 200 items is several) or **the whole document**. The panel cannot be closed while it asks, so a refusal is always seen. Asking saves first, then sends one request with a new `Idempotency-Key` (kept for the client's retries, so a lost answer is never paid twice). While Eulen drafts, editing is paused ("so the suggestion fits what you wrote"); the student may read, scroll and leave.

### 8.2 Reviewing

The suggestion is compared with the document as the backend stores it at the suggestion's `base_version` (never the editor's own translation of it, which joins and splits runs: what the student rejects must be found, exactly, in the stored document), block by block (`diff.ts`, `diffArrays` of jsdiff over each block's canonical value): each run of blocks removed and added in their place is one **change**. A block rewritten in place shows the words that changed inside it (`diffWords` with the platform's word segmenter, which knows Arabic; without the segmenter the block is shown whole rather than marked inside its words). Removed text is struck through, added text underlined, each on a wash, and each said to assistive technology ("Removed", "Added"). Each change is a group with Accept and Reject; Accept all and Reject all decide every one; **Finish review** applies the decisions once every change is decided.

### 8.3 Applying

All accepted: `accept` with no content. None: `discard`. Some: `accept` with the composed content (`compose`), which the backend checks (§6.4). The document is then the backend's answer, and the editor starts again from it; the toast offers **Undo**, which restores the revision before. A suggestion with no changes says so ("Eulen suggested no changes to this part") and is discarded on Close.

### 8.4 A suggestion left waiting

A suggestion is the backend's until decided, so a reload or another visit finds it in `GET …/proposals` and opens the review again. One written for a version the document has since moved past (edited on another device) is not offered for acceptance: a banner says so with Discard; one whose content this page cannot read says that instead.

### 8.5 Refusals

The plan or the window (`not_entitled`, `window_exhausted`, `cost_ceiling_reached`, `exceeds_window`, `free_allowance_exhausted`, `rate_limited`, `too_many_actions`): the backend's own words and "See plan and usage". An answer the backend could not use, or a document too large to rewrite whole (`422`, `413`): "Eulen couldn't suggest this change. Try asking in other words, or for a smaller part." A connection failure: "We couldn't get a suggestion.", with the reference.

## 9. History

Every save is a revision, so a sitting of typing is dozens. The history tells them as a word processor's version history does (`history.ts`): the student's saves no more than 30 minutes apart are one entry ("Your edits"); each change of Eulen's ("Eulen's change", with "You asked: …"), each restore ("A version restored") and the document's creation ("Created") are entries of their own. Choosing an entry shows what changed in it — its last revision compared with the revision before it, in the same tracked changes as a suggestion — and **Restore this version** on any but the current one. A restore is a new revision (nothing is removed from the history) and offers Undo.

## 10. The editor

### 10.1 Plate

Plate (`platejs` 53.x, `FRONTEND_TECH_STACK.md` §3.9) on its core alone: no Plate plugin package beyond `platejs` itself, because each node the backend's model holds is a few lines of plugin and an element (`schema.tsx`), and the packages' own nodes (indent lists, marks with their own toolbars) would need translating back to the model anyway.

### 10.2 The tree, and the model

`content.ts` is the one translation, tested both ways (`content.test.ts`): headings `h1`–`h3`; paragraphs `p`; lists `ul`/`ol` of `li` (one level, as the model); links an inline `a` around text; bold and italic as marks; a citation as a mark carrying its passage; diagrams and unknown blocks as void elements. Neighbouring text with the same formatting is joined and empty text dropped, so what is saved is canonical; a document that is one empty paragraph is an empty document.

### 10.3 Keeping the tree in the model

A normalizer (`schema.tsx`) holds the tree to the model after any change, a paste included: blocks at the top; a list item on its own becomes a paragraph; a list inside a list gives up its items, in order; a diagram inside a list leaves it; a block inside a paragraph or an item moves out after it as a block of its own; headings hold plain text (no link, no formatting); a link holds only text. Pasted HTML keeps headings (`H4`–`H6` as level 3), paragraphs, lists, links the backend keeps (`http`, `https`, `mailto`; any other is kept as its words), bold and italic, by each plugin's HTML rules (`paste.test.ts`).

### 10.4 Blocks the editor does not edit

A diagram shows the server's picture (`POST /v1/diagrams/preview`, as chat does, never drawn by the client, D19) and its source under a disclosure, editable, with **Update diagram**. Text resting on a cited passage is underlined in Eulen's evidence colour; where the cursor rests on it, the passage is said beside the text ("Cited: “…”, page …", a polite live region), and read-only views say it to assistive technology. A block of a kind this app does not know is shown as "This part can't be shown here. It's kept exactly as it is." and saved back unchanged.

### 10.5 Direction

Every block is `dir="auto"`, so each paragraph, heading and list item reads in its own direction; the surface is `[data-reading-text]`, so each block takes its script's family and reading sizes (`tokens.css`). Diagram sources and link addresses are LTR. No letter-spacing anywhere; italic is Inter's drawn italic, loaded with the Writer only, and Arabic text in an italic run stays upright (no synthetic slant, `04-type.md` §4).

## 11. Export and delete

- **Download** → Word or PDF (a document's formats, `exports.DOCUMENT_FORMATS`), saved first, then asked for, followed and downloaded as every export is (`useFollowedExport`). Every plan (blueprint §13.3).
- **Delete** from a row's menu or the document's: deleted at once, with **Undo** in the toast (`restore`). No confirmation: the backend keeps it and Undo brings it back (`CLAUDE.md` §4.3).

## 12. Entry points and plans

- **The rail:** "Writer" (`PenLine`), after the Library, on every plan (every plan has the document canvas).
- **The plans comparison:** a "Writer" row (P6): "Your documents, with changes Eulen suggests for you to accept" where `writer_drafting`, else "Your documents"; left out while any plan's is unknown. Spreadsheets and slides are not mentioned while their editors are not in the web app (P6: list only what can be used today).

## 13. Decisions

| # | Decision | Choice | Why |
|---|---|---|---|
| W1 | Where documents live | A rail surface after the Library, on every plan | Chat, the Library and the Writer are the coequal surfaces (blueprint §4); `writer` is on every tier. |
| W2 | Eulen's help | A suggestion the student reviews, never applied before they decide | Blueprint §1.4, §4.3; architecture §16.2. A draft applied first and undone after is still a silent replacement for as long as it stands, and in every export made meanwhile. |
| W3 | Reviewing | Tracked changes, change by change, as in legal drafting and every word processor | The reviewing convention students meet in their own tutors' feedback; accepting part of a suggestion is the commonest real decision. |
| W4 | Attribution of a partial acceptance | `origin=assistant`, checked by the backend to hold only saved text and Eulen's suggestion | Honest attribution without trusting the client (`CLAUDE.md` §7.4). |
| W5 | Editing while Eulen drafts | Paused | A suggestion is made against a version; edits meanwhile would make it unacceptable. Drafting takes seconds; the pause is said. |
| W6 | Delete | Immediate, with Undo | The backend keeps a deleted document; prefer undo (`CLAUDE.md` §4.3). |
| W7 | Saving | Automatic, against a version, kept in the tab until saved | No Save button to forget; no silent overwrite; nothing lost to a dropped connection. |
| W8 | Conflicts | Keep mine or use the other, both kept in the history | The version-control rule: nothing is lost by choosing. |
| W9 | Plans row | Documents for every plan; suggestions where `writer_drafting` | P6, P9: only what can be used and pictured today. |
| W10 | Title of a new document | "Untitled document", in the interface's language, renamed in place | A title is required by the backend; inventing one from the student's text would be fabricated. |
| W11 | Plate's footprint | Core only (`platejs`), own nodes | The model is small and flat; the plugin packages would each need translating. |
| W12 | Word comparison | jsdiff with `Intl.Segmenter` | Maintained, small, Arabic-aware with the segmenter; a hand-written diff would be a second, untested one. **Approved by the founder, 2026-12-10.** |
| W13 | Unsaved writing | In the tab, not the device | The composer's rule for shared computers (19-workspace §7). |
| W14 | History | Sittings of the student's saves grouped; Eulen's changes and restores apart | A history of every save is unreadable; one of only named versions loses the trail. |
| W15 | Spreadsheets and slides | Not built in this delivery (§16); **the next delivery, before launch** (founder decision, 2026-12-10) | Finishing the document editor to the full bar came first; no half-built editor ships. |
| W16 | Idle and suggestions | Ask Eulen shown locked, with See plans | Idle may not make a model call outside its free session (§32.110); the control is shown, never hidden. **Confirmed by the founder, 2026-12-10:** Idle has the document canvas and no Eulen drafting; the blueprint's wording was corrected to match (eulen-backend #176). |

## 14. Every state

B §9 lists each with its words. The list: loading, empty, failed, offline, more loading/failed; a document: opening, missing, failed, not editable here (a sheet or deck, or content this page cannot read); saving, saved, offline, refused (each reason), conflict and settling it; asking: open, locked by plan, drafting, refused by plan or window, refused as unusable, failed, unsaved first; review: changes to decide, decided, applying, applied (with Undo), rejected, none suggested, stale; history: loading, failed, entries, a version's changes, the first version, no text changes, restoring, restored (with Undo); download: preparing, ready, failed, expired, unsaved first; delete: deleted (with Undo), restoring, restored, failed.

## 15. Verification

- Unit: `content.test.ts` (both translations, canonical runs, lossless splits, unknown blocks, the bounds), `diff.test.ts` (changes, composing decisions, words in English and Arabic), `autosave.test.ts` (pause and maximum wait, latest change only, changes during a save, offline and back, a lost answer taken as saved, conflicts both ways, refusals before and after sending, leaving), `history.test.ts`, `messages.test.ts` (parity and formatting), the rail's and the plans comparison's tests, the API client's `If-Match`.
- Real backend: `e2e/backend/writer.spec.ts` in Chromium, Firefox and WebKit: writing and formatting in both languages saved as typed; a suggestion reviewed with one change accepted and one rejected, then the earlier version restored from history; a plan without suggestions; a conflict with another device; a dropped connection; download, delete and Undo.
- Bytes (`pnpm size`): the Writer's chunks against their 250 KB; the first signed-in route against its 400 KB.

## 16. What is not built, and why

The spreadsheet and slide sub-editors (blueprint §4.3, Plus and above) are not in this delivery; the founder set them as the next delivery, before launch (2026-12-10). The backend serves both; the document editor, its saving, suggestions and history were built first and to the full bar, and a second and third editor (a grid with formulas the client cannot evaluate, a slide editor with diagrams) are each a surface of their own. Until they are built: nothing creates a sheet or deck from the web app; one created another way is listed and opens to "This document can't be edited here", with its download; the plans comparison does not mention them (W9); and their entitlement gate (shown locked, with See plans, where `writer` is `document`) ships with the editors, not before.
