# The Writer: architecture

- **Status:** written and built on 2026-12-10 under the founders' instruction to design, build and deliver the Writer in this session, which stands in for the approval `CLAUDE.md` §4.1 requires (named once, here, as docs 23, 24 and 30 do). Decisions W1–W16 (§13) were lead decisions, approved by the founders 2026-12-14 (D37); the founders kept unsaved writing in the tab only (W13). The design brief is `32-writer.md` ("B §n" below).
- **Extends:** `19-workspace-architecture.md` (the workspace, its rail, the reserved `/writer` addresses), `03-ia-map.md` (the addresses), `21-plans-usage-billing-architecture.md` / `22-plans-brief.md` P6 (the comparison row added when this surface shipped), `28-flashcards-architecture.md` (the shape of a full-domain delivery, followed here).
- **Sources, read for this document:** `eulen-backend` at `e83b0848` and the branch `feat/writer` (§6.4): `EULEN_UX_BLUEPRINT.md` §1.4 (not a plagiarism shortcut: "drafts *with* the student, visibly"), §4.3 (one surface, three sub-editors, tier gate), §13.1–§13.3 (exports, every tier); `EULEN_BACKEND_ARCHITECTURE.md` §16.2, §16.4, §16.4.1, §18.5, §32.54, §32.110; `eulen/workspace/writer_router.py`, `writer.py`, `writer_content.py`, `drafting.py`, `models.py` (`Document`, `DocumentRevision`, `DocumentCitation`, `DocumentEditRequest`), `exports.py` (`DOCUMENT_FORMATS`), `eulen/accounts/entitlements.py` (`WriterAccess`, `permits`, `FREE_SESSION_ACTIONS`), `capabilities.py`. This repository: `FRONTEND_TECH_STACK.md` §3.9 and §8.1 D (Plate, 250 KB), `src/features/cards/`, `src/features/library/`, `src/features/exports/`, `src/features/answer/` (the server-drawn diagrams), `src/lib/api/`, `src/features/drafts/`.

## 1. Why, how, what

- **Why.** Writing is where a student's coursework becomes theirs, and where the temptation to let a tool write it for them is strongest. Every general-purpose assistant answers "write my essay" with a finished essay in a chat window. Eulen's founders ruled that out (blueprint §1.4): Eulen drafts *with* the student, visibly, and never hands over a finished paper. The backend already stores documents as structured content, keeps every revision, and lets Eulen draft a change, but nothing in the app showed any of it, and the drafting route wrote Eulen's change straight into the document, which is exactly the "silent replacement" the blueprint forbids.
- **How.** A document editor whose every word is saved as it is typed, against a version, so nothing is ever overwritten; Eulen's help arrives as a **suggestion the student reviews as tracked changes**, the way a lawyer reviews a counterparty's redline, accepting or rejecting each change; a history that tells who changed what, with what was asked, and brings any version back; and the student's work downloadable on every plan.
- **What.** Addresses (§3), what the URL holds (§4), who owns what (§5), the backend contract and the changes it needed (§6), saving (§7), suggestions (§8), history (§9), the editor (§10), export and delete (§11), entry points and plans (§12), decisions (§13), every state (§14), verification (§15), what is not built (§16), the spreadsheet and slide editors (§17).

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

- The list's search and course (`?q=`, `?course=`, 2026-12-23), checked by `search.ts`.
- The document, in the path. Nothing else of a document: the panel open beside the text (Ask Eulen, Feedback, History) and a version chosen in the history are moments of one visit, not places a link should reopen, and a suggestion under review is restored from the backend (§8.4), not from the address.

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
| `GET /v1/documents?query=&course_id=&limit=&cursor=` | the list, most recently edited first, by cursor (`X-Next-Cursor`); a course's documents; the search page |
| `GET /v1/documents/removed` | the last 100 deleted, newest first |
| `GET /v1/documents/{id}/feedback` | the feedback given on a document, newest first |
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
| `POST /v1/documents/{id}/restore` | Undo of a delete, and Bring back |
| `POST /v1/documents/{id}/copy` `{title}` | a copy, as last saved |
| `PATCH /v1/documents/{id}` `{course_id}` | files it under a course, or none |
| `POST /v1/documents/{id}/feedback` | asks for feedback on a version, with instructions and a rubric; changes nothing in the document |
| `POST /v1/references/citations` `{item_ids, style, language}` | a document's citations and bibliography, written by rule |
| `POST /v1/documents/{id}/proposals` `{instruction, target, source_ids?}` + `Idempotency-Key` | ask Eulen; answered with a suggestion that changes nothing (new) |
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

The plan or the window (`not_entitled`, `window_exhausted`, `cost_ceiling_reached`, `free_allowance_exhausted`, `rate_limited`, `too_many_actions`): the backend's own words and "See plan and usage". An answer the backend could not use, or a document too large to rewrite whole (`422`, `413`): "Eulen couldn't suggest this change. Try asking in other words, or for a smaller part." A connection failure: "We couldn't get a suggestion.", with the reference.

## 9. History

Every save is a revision, so a sitting of typing is dozens. The history tells them as a word processor's version history does (`history.ts`): the student's saves no more than 30 minutes apart are one entry ("Your edits"); each change of Eulen's ("Eulen's change", with "You asked: …"), each restore ("A version restored") and the document's creation ("Created") are entries of their own. Choosing an entry shows what changed in it — its last revision compared with the revision before it, in the same tracked changes as a suggestion — and **Restore this version** on any but the current one. A restore is a new revision (nothing is removed from the history) and offers Undo.

## 10. The editor

### 10.1 Plate

Plate (`platejs` 53.x, `FRONTEND_TECH_STACK.md` §3.9) on its core alone: no Plate plugin package beyond `platejs` itself, because each node the backend's model holds is a few lines of plugin and an element (`schema.tsx`), and the packages' own nodes (indent lists, marks with their own toolbars) would need translating back to the model anyway.

### 10.2 The tree, and the model

`content.ts` is the one translation, tested both ways (`content.test.ts`): headings `h1`–`h3`; paragraphs `p`; lists `ul`/`ol` of `li` (one level, as the model); links an inline `a` around text; bold and italic as marks; a citation as a mark carrying its passage; diagrams and unknown blocks as void elements. Neighbouring text with the same formatting is joined and empty text dropped, so what is saved is canonical; a document that is one empty paragraph is an empty document.

### 10.3 Keeping the tree in the model

A normalizer (`schema.tsx`) holds the tree to the model after any change, a paste included: blocks at the top; a list item on its own becomes a paragraph; a list inside a list gives up its items, in order; a diagram inside a list leaves it; a block inside a paragraph or an item moves out after it as a block of its own; a block with no type (another editor's, pasted) is a paragraph, or its words where it stands inside one; headings hold plain text (no link, no formatting); a link holds only text. Pasted HTML keeps headings (`H4`–`H6` as level 3), paragraphs, lists, links the backend keeps (`http`, `https`, `mailto`; any other is kept as its words), bold and italic, by each plugin's HTML rules (`paste.test.ts`).

**Text copied from Writer is pasted from the fragment it carries** (`pasting.ts`), as it was, references and formulas included. The editor's own clipboard format says so where a browser hands it over; Firefox does not, and no browser does for text copied in another, so it is then read from the HTML, which holds it too. Anything can be put on a clipboard, so every piece is held to the shape the editor and a save read, in place of Plate's own reader, which checks nothing; a fragment that is damaged or in another shape is refused whole, and the copy pasted as any page's HTML is.

**What another app gets** (`copying.ts`, 2027-01-01) is the student's text and no word of Eulen's. A citation and a reference list are their words, a formula its TeX, once, and a diagram the source saved of it, both read from left to right; each says so copied alone too. A block this version cannot show says nothing there.

**Another page's text** is read in a document where nothing runs or is fetched (`inertDocument`, `lib/security/trusted-types.ts`), since production's policy refuses a library that parses HTML itself, as Plate does: there, until 2027-01-01, nothing was pasted. Its inline styles, which the policy drops, are put back first: word processors tell bold words by them. Scripts and styles are not words. A `b` or `i` whose own style says it is plain is plain: Google Docs puts all it copies in such a `b`. **Writer's own text that comes back from another page** is taken from the mark it carries only where the HTML still says the same words and holds as many objects. Otherwise something was written, changed or deleted around it there, and the HTML is pasted as any page's is, its citations as words. The editor's own marks and class names are taken out of it first: Plate reads what has them as its own, by none of our rules, and lost its structure or broke on it. What another page wrote where the editor held only the caret is kept. Lines a page marks as boxes (`div`), as mail programs do, stay apart: each is a paragraph, or a line of the item, cell, code or link it stands in, and a line breaks only where a browser would break it. Code keeps its indentation, and a paste into a code block takes the plain text as it is. The tests of pasting and copying run under the policy the build wrote (`e2e/policy.ts`).

### 10.4 Blocks the editor does not edit

A diagram shows the server's picture (`POST /v1/diagrams/preview`, as chat does, never drawn by the client, D19) and its source under a disclosure, editable, with **Update diagram**. Text resting on a cited passage is underlined in Eulen's evidence colour; where the cursor rests on it, the passage is said beside the text ("Cited: “…”, page …", a polite live region), and read-only views say it to assistive technology. A block of a kind this app does not know is shown as "This part can't be shown here. It's kept exactly as it is." and saved back unchanged.

### 10.5 Direction

Every block is `dir="auto"`, so each paragraph, heading and list item reads in its own direction; the surface is `[data-reading-text]`, so each block takes its script's family and reading sizes (`tokens.css`). Diagram sources and link addresses are LTR. No letter-spacing anywhere; italic is Inter's drawn italic, loaded with the Writer only, and Arabic text in an italic run stays upright (no synthetic slant, `04-type.md` §4).

## 11. Export and delete

- **Download** → Word or PDF (a document's formats, `exports.DOCUMENT_FORMATS`), saved first, then asked for, followed and downloaded as every export is (`useFollowedExport`). Every plan (blueprint §13.3).
- **Delete** from a row's menu or the document's: deleted at once, with **Undo** in the toast (`restore`). No confirmation: the backend keeps it and Undo brings it back (`CLAUDE.md` §4.3).

## 12. Entry points and plans

- **The rail:** "Writer" (`PenLine`), after the Library, on every plan (every plan has the document canvas).
- **From Chat:** **Save to Writer** under a finished answer (founder, 2026-12-22), which replaced W27. What follows is the reasoning W27 stood on. `eulen-backend` served no way to start a document from a conversation or a Library item, and the obvious one, an answer of Eulen's copied into a new document, is the finished paper in one click that blueprint §1.4 rules out: the words would be Eulen's and the history would call them the student's. A source the student is reading is cited from the document instead, as the backend's citation model already holds. A way in worth having (for example a document started from the student's own notes in a conversation, attributed as Eulen's suggestion for review) is a product decision, listed for the founders (§17.9, E2).
- **The plans comparison:** a "Writer" row (P6): "Your documents", or "Your documents, spreadsheets and slides" where the plan's `writer` is past `document`, each followed by ", with changes Eulen suggests for you to accept" where `writer_drafting`; left out while any plan's is unknown. `high_throughput` is not said apart from `structured`: nothing about it can be pictured or checked today (P9).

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
| W9 | Plans row | Documents for every plan; spreadsheets and slides where `writer` allows; suggestions where `writer_drafting` | P6, P9: only what can be used and pictured today. |
| W10 | Title of a new document | "Untitled document", in the interface's language, renamed in place | A title is required by the backend; inventing one from the student's text would be fabricated. |
| W11 | Plate's footprint | Core only (`platejs`), own nodes | The model is small and flat; the plugin packages would each need translating. |
| W12 | Word comparison | jsdiff with `Intl.Segmenter` | Maintained, small, Arabic-aware with the segmenter; a hand-written diff would be a second, untested one. **Approved by the founder, 2026-12-10.** |
| W13 | Unsaved writing | In the tab, not the device | The composer's rule for shared computers (19-workspace §7). |
| W14 | History | Sittings of the student's saves grouped; Eulen's changes and restores apart | A history of every save is unreadable; one of only named versions loses the trail. |
| W15 | Spreadsheets and slides | Built in the second delivery (§17), after the document editor; set by the founder as the next delivery, before launch (2026-12-10) | Finishing the document editor to the full bar came first; no half-built editor ships. |
| W16 | Idle and suggestions | Ask Eulen shown locked, with See plans | Idle may not make a model call outside its free session (§32.110); the control is shown, never hidden. **Confirmed by the founder, 2026-12-10:** Idle has the document canvas and no Eulen drafting; the blueprint's wording was corrected to match (eulen-backend #176). |

## 14. Every state

B §9 lists each with its words. The list: loading, empty, failed, offline, more loading/failed; a document: opening, missing, failed, not editable here (a sheet or deck, or content this page cannot read); saving, saved, offline, refused (each reason), conflict and settling it; asking: open, locked by plan, drafting, refused by plan or window, refused as unusable, failed, unsaved first; review: changes to decide, decided, applying, applied (with Undo), rejected, none suggested, stale; history: loading, failed, entries, a version's changes, the first version, no text changes, restoring, restored (with Undo); download: preparing, ready, failed, expired, unsaved first; delete: deleted (with Undo), restoring, restored, failed.

## 15. Verification

- Unit: `content.test.ts` (both translations, canonical runs, lossless splits, unknown blocks, the bounds), `diff.test.ts` (changes, composing decisions, words in English and Arabic), `autosave.test.ts` (pause and maximum wait, latest change only, changes during a save, offline and back, a lost answer taken as saved, conflicts both ways, refusals before and after sending, leaving), `history.test.ts`, `messages.test.ts` (parity and formatting), the rail's and the plans comparison's tests, the API client's `If-Match`.
- Real backend: `e2e/backend/writer.spec.ts` in Chromium, Firefox and WebKit: writing and formatting in both languages saved as typed; a suggestion reviewed with one change accepted and one rejected, then the earlier version restored from history; a plan without suggestions; a conflict with another device; a dropped connection; download, delete and Undo.
- Formulas: `formulas/corpus.test.ts` (the 78 cases, cycles, Arabic input, an edit), `excel.test.ts` (Excel's meaning past the corpus: running totals, text and lists at their limits, wildcards, ranges side by side, rounding, statistics' errors, SEARCH, WEEKDAY, dates, a sheet of shares), `hostile.test.ts` (the bounds, the backend's longest nesting, the whole grid as a range, prototype names, a 50,000-cell chain, a fuzz), `engine.test.ts` (what an edit recalculates and what it does not, sheets renamed, dates, whole columns, a tab at its size limit), `normalize.test.ts`; the grid's results, errors and their words in both languages in `sheet-editor.test.tsx`; and, against the real backend in three browsers, formulas typed in both digit systems saved as spreadsheets read them, calculated, recalculated on an edit and on reopening, and exported as written (`e2e/backend/writer-sheets-slides.spec.ts`), with the visual matrix of computed cells and errors (`writer-sheets-slides-visual.spec.ts`).
- Bytes (`pnpm size`): the Writer's chunks against their 250 KB; the formula engine's chunk against the 120 KB of any other chunk; the first signed-in route against its budget (`FRONTEND_TECH_STACK.md` §8.1 D).

## 16. What is not built, and why

- **A result kept with the file.** A spreadsheet stores each formula as written (`SheetCell.formula`); the XLSX export writes it live for the spreadsheet application to calculate, the CSV export writes its text, and the backend keeps no result. The browser calculates results to show them (§17.11) and never saves them, so the file and the app cannot disagree about what was stored (W35).
- **Number formats.** The sheet model has none, so a cell is never "formatted as a date": a formula whose result is a date shows as one (W33), but a formula that reads a date from another cell (`=A1+1`, where A1 holds `=TODAY()`) shows the day's serial number, as an unformatted cell does in any spreadsheet application.
- **Slide layouts, themes and pictures.** The backend's deck is titles, bullets, speaker notes and one diagram a slide (`writer_content.Slide`), exactly what its PPTX and PDF exports draw; the editor offers nothing the model would not save (B9).

## 17. Spreadsheets and slides

The second and third sub-editors of blueprint §4.3, on the same route, saving, suggestions, history, export and delete as a `doc` (§3–§12). Only the editing surface, the comparison and the scope of an ask differ by kind. Each kind's contract is one module (`content.ts` for `doc`, `sheet.ts`, `slides.ts`) behind one interface (`kinds.ts`): its Zod schema, what the backend would refuse it for, equality by value, an empty document, and how two versions compare and compose.

### 17.1 Who may use them

`writer` in `GET /v1/capabilities` is the ladder `document` → `structured` → `high_throughput` (eulen-backend `accounts/entitlements.py` `WriterAccess`). Where it is `document`, the backend refuses creating or saving a `sheet` or `slides` with `not_entitled` (`writer_router._require_editor_entitlement`); reading and exporting are every plan's. So:

- **New spreadsheet** and **New slides** sit beside New document on every plan. Where `writer` is `document`, each carries a lock, and choosing it explains in place, "Not in your plan", with **See plans** (C9). Never hidden.
- A spreadsheet or deck the plan cannot edit (made before a change of plan) opens **read-only**, with a banner that says why, **See plans**, its history and its download.
- Asking Eulen follows `writer_drafting`, as for a document (W16).

### 17.2 Content

| Kind | Model (`writer_content.py`) | Bounds checked before sending |
|---|---|---|
| `sheet` | `sheets`: 1–50 tabs, each a `name` (1–31 characters; none of `[ ] : * ? / \`; not padded; not `History`; not starting or ending with `'`; unique ignoring case) and `cells`, a sparse map of `A1` addresses to `{value: text, number, boolean or null; formula: text or null}` | 50,000 cells a tab; 32,767 characters a cell; 1,000 a formula; 1,000,000 cells of CSV layout (rows used × widest column) |
| `slides` | `slides`: 1–300, each a `title` (≤ 200), `bullets` (≤ 50), an optional `diagram` (a document's diagram block) and optional `notes` (≤ 5,000) | each of them, named |

A formula is stored without its `=`, as the exports expect (`xlsx_export.py`). One the backend refuses (it reaches the network or another program, or reads another workbook: `validate_formula`) comes back `422`, and the save banner says so in words; the client does not re-implement that rule (`CLAUDE.md` §1.1).

### 17.3 The spreadsheet editor (`SheetEditor.tsx`, `sheet.ts`)

- **A grid** in ARIA's grid pattern: column headers `A, B, …`, row headers `1, 2, …`, one cell in the tab order (roving). Arrow keys move; Home/End and Ctrl+Home/End jump; Page Up/Down page; Shift with any of them extends the selection. Tab leaves the grid while moving about (no keyboard trap) and moves to the next cell while a cell is being written, as every spreadsheet does.
- **Rows and columns virtualized** (TanStack Virtual, in the stack since the chat, §3.7), so a large tab stays inside the 3,000-element budget (FRONTEND_TECH_STACK.md §8.1 C). The grid shows the used extent and a margin to grow into, and grows as the student moves past it.
- **Text however it is entered.** The active cell holds an unseen typing field, which has the focus while the student moves about: a key that types a character starts writing at once, and text entered without one (an input method's composition, a mobile keyboard, dictation, text inserted by an automation) lands in the field and starts writing from it, so no way of typing is lost. A tap moves about without raising the on-screen keyboard; a double tap writes. A cell that cannot be written (read-only) is focused itself.
- **The reader's text size.** Rows and columns are sized in rem and follow a change of text size while the grid is open (a probe one rem wide is watched).
- **The formula bar** above the grid names the active cell (`B4`) and holds its content to edit at full width, a formula as written; typing on a cell edits it in place. Enter or Tab writes it; Escape abandons it.
- **A formula's result in its cell** (§17.11): calculated in the browser, in the interface's digits; an error as its code, with what went wrong said and shown in the bar.
- **The bar keeps a line for its note** whether or not there is one, so moving onto a formula whose error is explained there does not push the grid down; and **a press becomes a drag** that selects only once the pointer itself moves, never because a cell slid under a pointer held still.
- **Input is understood, and what was understood is shown** (`CLAUDE.md` §4.2): `=…` is a formula; a number in Western or Arabic-Indic digits, with `.` or `٫` as the decimal mark and optional grouping, is a number; `TRUE`/`FALSE` a boolean; a leading `'` keeps the rest as text; anything else is text. Numbers align to the end and text to the start. **Every number in a cell, typed or calculated, is shown in the interface's digits** (W38): Arabic-Indic in Arabic. The bar, editing in the cell, what is stored and what is exported keep the number as it was typed, so nothing is converted on a round trip; text that reads like a number keeps its own digits, and addresses stay Western (W21).
- **Clipboard:** a selection copies and cuts as tab-separated text; pasting tab-separated text (from any spreadsheet) fills from the active cell, each value understood as if typed.
- **Tabs** under the grid: choose, add, rename in place, delete (with Undo), each a real button.
- **Undo and redo** (Ctrl/⌘+Z; Shift+Ctrl/⌘+Z or Ctrl+Y) over the editor's own history of the visit; the document's history (§9) keeps every saved version.

### 17.4 The slides editor (`SlidesEditor.tsx`, `slides.ts`)

- **An outline beside the slide**, as every presentation tool has: the slides in order, each with its number and title; choosing one shows it. **Add slide** puts a new one after the current one; each slide's menu has Move up, Move down and Delete slide (with Undo). Below 56 rem the outline sits above the slide.
- **The slide**, at 16:9: its title, its bullets (one field each: Enter starts the next, Backspace in an empty one removes it), and its diagram (the server's picture and its source, editable, as in a document, §10.4, with Remove diagram). **Speaker notes** sit under the slide.
- **Undo and redo** as in the grid.

### 17.5 Comparing and reviewing

- **Slides** are compared slide by slide (`diffArrays` over each slide's canonical value), as a document's blocks are: a change is a run of slides removed and added, and a slide rewritten in place shows the words that changed in its title, bullets and notes.
- **A spreadsheet** is compared tab by tab, matched by name, and inside a tab cell by cell in reading order (row, then column). Cells changed in the same or neighbouring rows of one sheet are one change, carrying the unchanged cells between them on both sides, so a column edited down a table is one change; a comparison shows at most 12 changes (any past the eleventh are the last one) and each change's table at most 40 cells, then how many more, so any review stays within the page's element budget. Each change lists its cells by address, the value before struck through and the value after underlined. A tab added or removed whole is one change.
- **A partial acceptance** takes each change's later or earlier units, so it holds only the document's saved units and the suggestion's, which is what the backend checks (§6.4). Numbers are compared by value (`5` and `5.0` are one cell), since the browser cannot keep JSON's difference between them (eulen-backend `feat/writer`, §17.10).

### 17.6 Asking

A deck's ask is about **this slide** (`{type: "slide", index}`) or the whole deck; a spreadsheet's, **the selected cells** (`{type: "sheet_range", tab, range}`, at most 400 cells, the backend's `REGION_LIMIT`) or the whole spreadsheet. A larger selection says so and offers the whole spreadsheet.

### 17.7 Direction

The grid and the deck mirror in Arabic: column A at the inline start, the outline on the inline start, the tabs reading from the start. Cell addresses, column letters and row numbers are the references formulas use, so they keep Western digits, isolated left to right (FRONTEND_TECH_STACK.md §5.4: reference identifiers keep their own digits); a cell's number is content and is shown as stored. Every cell, title, bullet and note resolves its own direction (`dir="auto"`); a formula reads left to right.

### 17.8 Decisions

| # | Decision | Choice | Why |
|---|---|---|---|
| W17 | A kind the plan cannot edit | Offered with a lock and See plans; an existing one opens read-only, with its history and download | C9: disclose limits, never hide them; the student's file stays theirs (exports are every plan's). |
| W18 | The grid | ARIA grid, virtualized, formula bar, tabs under it | The convention every student already knows (Jakob); the DOM budget (§8.1 C). |
| W19 | Formulas | Stored as written. *Shown as written until 2026-12-11; superseded by W28–W38 (§17.11): the cell shows the result the browser calculates, and a formula it does not calculate is still shown as written (W30).* | A number the app did not compute would be fabricated (`CLAUDE.md` §6.3); now the app computes it. |
| W20 | Typed input | Understood as formula, number (both digit systems), boolean or text, and aligned to show it | Input tolerance, with what was understood visible (`CLAUDE.md` §4.2). |
| W21 | Addresses in Arabic | Western digits, isolated left to right | References formulas use keep their own digits (FRONTEND_TECH_STACK.md §5.4). |
| W22 | Slides | Outline beside a 16:9 slide; one field a bullet; notes under the slide | The presentation tools' convention, bounded to what the model saves (B9). |
| W23 | Undo in a sheet or deck | The editor's own history of the visit; the document's history for saved versions | A grid and a set of fields have no single text undo; the browser's per-field undo mixed with structural changes would undo the wrong thing. |
| W24 | Reviewing a sheet | Cell by cell in reading order; neighbouring rows one change; at most 12 changes of at most 40 drawn cells | The backend's unit is the cell (§6.4); a run of rows is how a change to a table reads; the element budget (§8.1 C) holds however scattered the edit. |
| W25 | Ask scope | A slide; a selection of up to 400 cells | The backend's targets (`SlideTarget`, `SheetTarget`) and `REGION_LIMIT`. |
| W26 | A new tab, a new slide | "Sheet {n}" in the interface's language; an empty title, shown with the hint "Slide title" | A tab needs a name (W10's rule); a slide may have none, and a hint is not content. |
| W27 | Ways in from Chat and the Library | None at launch; the rail is the way in | The backend serves none, and copying an answer into a document is the one-click finished paper blueprint §1.4 forbids. **Decided by the founder, 2026-12-11 (E2): none at launch.** **Replaced 2026-12-22:** Save to Writer makes a document of an answer (`32-writer.md` §4.7), and a document is a source for a message, for a suggestion (from the Library) and for a card set. |

### 17.9 Escalated to the founders

**E1. Computing formula results.** (a) As built: formulas shown as written, calculated by the spreadsheet application the file is opened in. (b) A client formula engine: the one complete, maintained engine (HyperFormula) is GPL-3.0 or commercial, and the MIT ones are unmaintained or provide functions without a parser, so this is a stack decision and a licence purchase. (c) The backend computes results when a sheet is saved (for example `xlcalculator`, MIT), a backend change larger than medium scope, with its own security review, since formulas are untrusted. Recommendation: (a) for launch; (c) if students show they need results inside the app.

*Founder instruction, 2026-12-11: look for a reliable engine under a permissive licence (MIT, Apache-2.0, BSD) instead of HyperFormula; adopt one that meets the bar, else report.* Evaluated the same day (`research/2026-12-11-formula-engines.md`): nine candidates against licence, maintenance, coverage with ranges and cross-sheet references, a 78-case Excel-semantics corpus, hostile input, the CSP, bytes, Arabic-Indic digits and integration. **None meets the whole bar, so none is adopted** and formulas stay shown as written (W19):
- the maintained, correct pure-JavaScript engine (`@lofcz/tinysheet-formula-parser`, MIT, 78 of 78) is 117 KB brotli, over what the Writer's 250 KB leaves, and has one maintainer and no users to speak of;
- the WebAssembly engines (IronCalc, MIT or Apache-2.0, 77 of 78; Formualizer) are refused by the production CSP (no `'wasm-unsafe-eval'`) and weigh 530 KB and 2.9 MB; IronCalc also breaks for the session on a 996-character formula the backend accepts;
- Univer's engine (Apache-2.0, 78 of 78) is 281 KB and asynchronous;
- the small ones are unmaintained or wrong (`fast-formula-parser`, `hot-formula-parser`, `@fortune-sheet/formula-parser`, `xlsx-calc`, which also calls `constructor(…)` as a function).
No engine reads Arabic-Indic digits, `٫` or `،` in a formula; mapping them outside strings and sheet names before evaluating fixes every engine. Options for the founder, in the evaluation's order: (A) tinysheet as an on-demand chunk of its own, loaded only for a sheet with formulas, within the 120 KB any other chunk may weigh, with its single-maintainer risk accepted (pinned, reviewed, or forked) and a host layer of ours for dependencies, cycles and recalculation; (B) IronCalc, with `'wasm-unsafe-eval'` added to the CSP and the nesting crash guarded; (C) a parser of ours over `@formulajs/formulajs` (23 KB of functions), the corpus as its acceptance test.

**Founder decision, 2026-12-11: (C)**, an engine of our own on formulajs, the 78-case corpus its acceptance test. Built as §17.11.

**E2. A way into the Writer from Chat or the Library.** (a) As built: none; the rail is the way in. (b) Start a document from a conversation as a suggestion: the backend makes a proposal for a new document from the student's own messages (not Eulen's answers), which the student reviews like any suggestion, so nothing arrives as theirs unreviewed; a backend change of medium scope. (c) Copy an answer into a new document: rejected, the finished paper of blueprint §1.4. Recommendation: (a) for launch, (b) if the founders want a bridge from Chat. **Founder decision, 2026-12-11: (a), no way in from Chat or the Library at launch.**

### 17.10 Backend change this relies on

Made by a subagent on eulen-backend `feat/writer` (PR #176) and reviewed by this area's owner: see the PR for the commit. Everything else the two editors use was already served.

### 17.11 Formulas calculated (`formulas/`, `FormulaCell.tsx`, `sheetResults.ts`)

**What it is.** A parser and evaluator of our own for the formulas the backend accepts (`writer_content.validate_formula`, on openpyxl's tokenizer), with Excel's meaning, on `@formulajs/formulajs` (MIT) for numeric functions. The founders chose it on 2026-12-11 (E1, option C). The 78-case corpus of the evaluation passes in full (`corpus.test.ts`).

**How it reads a formula.**
- `tokens.ts` reads the lexicon: numbers, text with `""`, booleans, the seven error literals, references with `$`, sheet names bare or quoted with `''`, operators, parentheses, commas, semicolons and braces.
- `parse.ts` builds a tree with Excel's precedence:
  - comparison, then `&`, then `+ -`, then `* /`, then `^` (left-associative), then postfix `%`, then unary minus (tighter than `^`, so `-2^2` is 4), then intersection (a space);
  - whole columns and rows (`A:A`, `1:3`), cross-sheet references (`'Sheet 2'!A1`) and array constants;
  - the `_xlfn.` and `_xlws.` prefixes are dropped.
- **Bounds:** 8,192 characters (Excel's), 4,096 tokens, and 256 levels of nesting. Past these a formula is not read, and is shown as written. The backend's 996-character `ABS(`×199 is read and calculated.

**How it calculates.**
- `values.ts` holds Excel's coercion:
  - an empty cell is 0 or "";
  - text that reads as a number counts in arithmetic;
  - booleans count when written into a call, and are ignored in a range;
  - comparison is case-insensitive, puts numbers before text before booleans, and works at 15 significant digits.
- `functions.ts` holds the functions, each a `Map` entry: 125 function names (`STDEV` and `STDEV.S` count as two) of mathematics, statistics, counting and conditions, logic, information, text, lookup and dates. The statistics over lists (MIN, MAX, MEDIAN, MODE, STDEV, VAR, LARGE, SMALL, RANK, GCD, LCM) are written as loops of ours, so a list as long as a column is never spread into one call, and their errors are Excel's (`MODE` with no repeat is `#N/A`, `LARGE` out of range `#NUM!`).
- What is Excel's to define is ours:
  - collection rules and criteria with wildcards, matched as fixed-length pieces between the `*`s, each found at its earliest place after the one before (the native search where it has no `?`): about the text's length, never a backtracking regular expression, and checked against a regular expression on 2,000 random patterns; SEARCH reads wildcards too;
  - ranges read side by side (the `…IF`/`…IFS` family, SUMPRODUCT, CORREL, SLOPE, INTERCEPT) by one shape: each must have the first's, except SUMIF's and AVERAGEIF's sum range, which takes it, and all are read to the same depth;
  - VLOOKUP and MATCH, exact and approximate;
  - dates in the 1900 system, with its 29 February 1900.
- formulajs is given only clean numbers and text. Its own SUM reads numeric text in a range as a number, which Excel does not.
- Errors propagate as in Excel.

**How it stays safe.**
- No `eval`, no `Function`, and no property is looked up by a name a formula writes: functions and sheets are `Map` lookups.
- Text results stop at 32,767 characters before they are built (`REPT`, `SUBSTITUTE`, `TEXTJOIN`, `CONCAT`).
- Whatever a formula still does that the engine did not expect is caught where the formula is calculated: the formula is shown as written, and the problem is logged.
- A range is read only as far as any sheet is used; the empty cells past that are counted, never visited (`COUNTBLANK(A:A)` is right), and ranges read side by side are read to one depth.
- A chain of 50,000 cells is calculated with an explicit stack, not recursion.
- `hostile.test.ts` holds this, with a fuzz of 3,000 formulas.

**How it recalculates.**
- `engine.ts` keeps which formulas read each cell, and which read each column through a range.
- An edit compares each cell with the one it replaces. The changed cells, everything that reads them, directly or through a range, and so on, lose their results; nothing else does.
- Results are calculated when asked, so only the cells in view are calculated, with what they read. Until the next edit, each range is read once and each call of references and literals (`SUM(A:A)` in every row) is calculated once.
- Measured in Node at a tab's 50,000-cell limit (25,000 rows): running totals (`SUM($A$1:An)`), about 240 ms to open and 175 ms an edit for the rows in view; shares of a total (`An/SUM(A:A)` and their `SUM`), about 235 ms and 105 ms; at 10,000 cells, 30–55 ms. Tests hold both under 1.5 s.
- Some sheets' work grows with the square of their rows wherever it is done (each of 8,000 rows counting its value in the whole column, and a total of them; a total of running totals). One request for a result may go through at most 1,000,000 cells (W37); past that, the formulas it reaches are shown as written, and an edit tries again.
- Criteria, looked-up text and SEARCH's text are at most 255 characters, as in Excel (`#VALUE!` past it), which also bounds the pieces a wildcard has.

| # | Decision | Choice | Why |
|---|---|---|---|
| W28 | Engine | Our own parser and evaluator, with Excel's semantics in our code; formulajs for numeric functions only | Founder decision (E1, C). The one engine that fit in bytes had one maintainer; ours is held to the corpus. |
| W29 | A circular reference | `#CIRC!` in every cell of the cycle and in each cell that reads one; corrected as soon as an edit breaks the cycle. Only a cell met again while its own precedents are being calculated closes a cycle (a depth-first walk with an explicit stack): two cells a formula reads that depend on each other are not one | Excel shows 0 with a warning, which would be a fabricated number here (`CLAUDE.md` §6.3); Sheets says `#REF!`, which already means a missing sheet. The code is ours and is never saved: the file carries formulas only (W35). |
| W30 | What is not calculated here | Shown as written, marked as a formula, with "This formula isn’t calculated here. It’s calculated when the file is opened in a spreadsheet app." under the bar. Covers a function Excel has and we do not (`excel-names.ts`), a union `(A1,B1)`, a result spread over several cells, `INDEX` with 0, `@`, and anything past the bounds. A name Excel does not have is `#NAME?`. | A wrong or invented number is worse than none; the formula still works in the exported file. |
| W31 | Formulas typed in Arabic | Arabic-Indic and Eastern Arabic-Indic digits, `٫`, `،` and `؛` become `0–9`, `.`, `,` and `,` when a formula is typed or pasted (`understand`), outside text and sheet names, quoted or bare; a stored formula is calculated exactly as written | What is saved is what every spreadsheet application reads (input tolerance, `CLAUDE.md` §4.2), and the bar shows what was understood. Calculating a stored formula as written keeps the app and the exported file in agreement: a stored `٣+٢` is `#NAME?` in both. |
| W32 | When results change | On every edit, the edited cells and what reads them, transitively; a formula with `TODAY()` on every edit; on the main thread | Only what an edit reaches is calculated; the cost at the size limit was measured (above), which a Worker would add a boundary to without need. |
| W33 | How a result is shown | A number in the interface's digits, without grouping, to 15 significant digits; a date (the result of `DATE` or `TODAY`, or one moved by days) in the interface's medium date; text in its own direction; `TRUE`/`FALSE` as the formula language writes them; an error as its code, left to right, centred, in the failure tone, with what it means said and shown in the bar. Numbers, dates and booleans at the end, text at the start. | Interface numbers follow the interface (FRONTEND_TECH_STACK.md §5.4); text the formula builds is content and keeps its own digits; the error code is what the student meets in the exported file. |
| W34 | Loading | The engine is a chunk of its own, loaded the first time the open spreadsheet holds a formula; until then, or if it cannot load (logged; tried again on the next visit), formulas are shown as written | A document, a deck or a sheet of values never downloads it; 33.5 KB brotli, inside the 120 KB of any other chunk (FRONTEND_TECH_STACK.md §8.1 D). |
| W35 | Exports | Unchanged: XLSX writes each formula live, CSV its text; no result is saved in the content | The spreadsheet application calculates the file it opens; a result saved by the browser could disagree with it. |
| W36 | Words for an error | Each says what happened "in this formula, or a cell it uses" ("This formula, or a cell it uses, divides by zero.") | An error reaches every cell that reads it with the same code; the app cannot tell the student which, and a sentence that blamed the wrong cell would be false (`CLAUDE.md` §6.3). |
| W37 | Work for one result | At most 1,000,000 cells gone through by functions in one request for a result; past it, the formulas reached are shown as written, as W30, until an edit | A sheet whose work grows with the square of its rows would otherwise hold the page for seconds to a minute on the main thread (`CLAUDE.md` §4.2: acknowledge within about 100 ms); showing the formula is honest, and the exported file calculates it. |
| W38 | Digits in cells | Every number in a cell, typed or calculated, in the interface's digits (Arabic-Indic in Arabic), without grouping, to 15 significant digits; the bar, editing, storage and export keep what was typed; text, booleans and addresses (W21) unchanged. **Founder decision, 2026-12-11.** | Interface numbers follow the interface (FRONTEND_TECH_STACK.md §5.4); a column of typed numbers and its total read in one digit system. A stored number has no digits of its own (`٣٫٥` and `3.5` are the same 3.5), so showing it in the interface's is not rewriting the student's text. |
