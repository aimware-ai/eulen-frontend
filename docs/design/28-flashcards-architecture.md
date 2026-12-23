# Flashcards and quizzes: architecture

- **Status:** written, approved and built on 2026-12-09 under the founders' delivery assignment of that day, which approved in advance every product, design and architecture decision this area needs (`CLAUDE.md` §2: named once, here). Decisions F1–F16 (§12) are recorded as **founder-authorized in advance (2026-12-09 delivery assignment)**; F17–F19, added later, are approved by the founders 2026-12-14 (D37). The design brief is `29-flashcards.md` ("B §n" below).
- **Extends:** `19-workspace-architecture.md` (the workspace, its frame and rail), `03-ia-map.md` (the addresses), `25-library-architecture.md` / `26-library.md` (an item's page, which `26-library.md` §15 left "flashcards and quizzes from an item" to), `20-chat.md` (an answer's actions), `21-plans-usage-billing-architecture.md` / `22-plans-brief.md` P6 (the comparison row added when this surface shipped).
- **Sources, read for this document:** `eulen-backend` at `9084b04c`: `EULEN_UX_BLUEPRINT.md` §13.1–§13.3 ("a lightweight, purpose-built review surface"); `eulen/workspace/cards_router.py`, `cards.py`, `card_generation.py`, `models.py` (`CardSet`, `Card`, `CardSetAttempt`, `CardAttempt`), `exports.py` (subject `card_set`, CSV), `eulen/accounts/capabilities.py`, `entitlements.py`, `errors.py`, `metering.py` (`Action.WRITER_DRAFT`). This repository: `src/features/library/`, `src/features/notifications/`, `src/features/exports/`, `src/features/answer/`, `src/features/billing/compare.ts`, `src/features/chat/WorkspaceRail.tsx`, `src/components/message/Message.tsx`.

## 1. Why, how, what

- **Why.** Students forget most of what they study within days, and the way most of them study (re-reading, highlighting) feels productive while doing little for memory. Testing yourself does far more (Roediger & Karpicke 2006), and so does spreading reviews over time (Cepeda et al. 2006). The backend could already make and keep flashcards and quizzes and grade a pass through them, but nothing in the app showed them, and nothing told a student *when* to come back: the one piece of spacing that a student cannot judge for themselves.
- **How.** A surface of the student's sets beside the Library, a focused study mode that asks before it tells, and a schedule the backend computes from the student's own answers (FSRS, §7) that says which cards are due. Sets are made from the student's own material (a Library item, an answer) or written by hand.
- **What.** Addresses (§3), what the URL holds (§4), who owns what (§5), the backend contract and the changes it needed (§6), scheduling (§7), a study session (§8), making a set (§9), export and delete (§10), entry points (§11), decisions (§12), every state (§13), verification (§14).

## 2. Objects and tasks

| Object | Backend | Tasks |
|---|---|---|
| Set | `card_sets` | list, open, make (generate or write), rename, study, export, delete |
| Card | `cards` + `card_schedules` | read, study, see when it's next due, why its answer is right and where it is written; add, edit, remove; ask Eulen about it |
| Attempt | `card_set_attempts` + `card_attempts` | finish a session (saved), read history, open one card by card, retake the missed |
| Due queue | `GET /v1/card-reviews/due` | review what's due across every set, interleaved |
| Misses | `GET /v1/card-reviews/missed` | go over the cards last answered wrong, across every set or one course |
| Study session | `GET /v1/card-reviews/session` | exams' cards, what is due and what was missed in one session, then where to read on (`46-courses.md` §6.1) |
| Sharing | `GET /v1/card-sets/{id}/study-groups`, `/v1/study-groups/{id}/card-sets` | share a set with study groups, and copy a shared one (`24-study-groups.md` §4.8) |

## 3. Addresses and the route tree

| Address | Route file | What it is |
|---|---|---|
| `/cards` | `_app.cards.index.tsx` | The student's sets, newest first, with what's due across them |
| `/cards/new` | `_app.cards.new.tsx` | Making a set: from a Library item or written by hand (`?from=library_item&id=` preselects a source) |
| `/cards/review` | `_app.cards.review.tsx` | A session over every due card, interleaved across sets; `?missed=true` goes over the cards last answered wrong instead (with `course`, that course's); `?session=true` is a study session over all of these |
| `/cards/$setId` | `_app.cards.$setId.index.tsx` | One set: its cards and when each is due, Study, history, export, delete |
| `/cards/$setId/study` | `_app.cards.$setId.study.tsx` | A session over one set: `?scope=all` (default), `due`, or `retake&attempt=` |
| `/cards/$setId/attempts/$attemptId` | `_app.cards.$setId.attempts.$attemptId.tsx` | One past session, card by card |

Every route is signed in (the `_app` guard). The routes are code-split by the router plugin, as every other `_app` route is, so none of this reaches the first signed-in route's chunk; the feature's words are a feature-local catalog merged at runtime (`CardsI18n`, the pattern of `LibraryI18n`/`NotificationsI18n`).

## 4. What the URL holds

- `/cards/$setId/study?scope=all|due|retake&attempt=<id>`: which cards a session covers. A reload starts the same session over (answers given are not kept across a reload; leaving asks first, §8.4).
- `/cards/new?from=library_item|message&id=<uuid>&kind=flashcards|quiz|terms`: where a set is made from, so the Library and an answer can link straight to it. For a file, `page_from` and `page_to` name a section of it and `title` the set's title to start with, which is how the reader's contents link here. Pages that are half given, backwards or not a file's are dropped, and the form keeps them inside the file's own length.
- Nothing about a session in progress is in the URL: one card's answer is not an address.

## 5. Who owns what

| State | Owner |
|---|---|
| Sets, cards, schedules, attempts, the due queue | TanStack Query (`features/cards/queries.ts`), keys under `["cards", …]` |
| A session in progress (order, position, answers, verdicts) | the session's own reducer (`features/cards/session.ts`), local to the study screen |
| A generation in flight | a TanStack mutation with a stable `Idempotency-Key` per request, so a retry never pays twice |
| When a card is due, how a verdict moves it | **the backend only** (`CLAUDE.md` §1.1). The client never computes a due date or a grade. |

After a session is saved, the set, its cards, its history and the due queue are invalidated, so every count shown is the backend's.

## 6. The backend contract, as the screens use it

### 6.1 Reads

| Call | Use |
|---|---|
| `GET /v1/card-sets?limit=&cursor=&source_kind=&source_id=` | the list, newest first, by cursor (`X-Next-Cursor`); filtered to one source for an item's page |
| `GET /v1/card-sets/{id}` | one set (new) |
| `GET /v1/card-sets/{id}/cards[?due=true]` | its cards in order, each with `schedule` and `due`; `due=true` only the due ones, soonest first |
| `GET /v1/card-sets/{id}/attempts` | its history, newest first (at most 100) |
| `GET /v1/card-sets/{id}/attempts/{attempt_id}` | one attempt, card by card |
| `GET /v1/card-reviews/due?limit=` | due cards across every set, interleaved, with `total_due` (new) |
| `GET /v1/card-reviews/missed?limit=&course_id=` | cards whose last answer was wrong, most recent first, with `total` |
| `GET /v1/capabilities` | `card_sets` (writing and studying sets) and `card_generation` (making one from material), for the account and each plan: the plans row and the make screen (new) |

A set is `{id, title, kind, created_by, skills, created_at, card_count, due_count, new_count, next_due_at, last_reviewed_at, source}` with `kind` one of `flashcards`, `quiz`, `terms` and `source` `{kind: "document"|"library_item"|"message", id, thread_id, first_page, last_page}` or null. A card is `{id, kind, prompt, answer, choices, explanation, evidence: {quote, page, title, file} | null, due, schedule: {state, due_at, last_reviewed_at, reps, lapses}}`, `state` one of `new`, `learning`, `review`, `relearning`.

### 6.2 Writes

| Call | Use |
|---|---|
| `POST /v1/card-sets` `{title, kind, cards}` | a set written by hand |
| `POST /v1/card-sets/generate` `{source, source_id, kind, count, title?, page_from?, page_to?}` + `Idempotency-Key` | a set made from a Library item, a document or an answer (`source: "message"` is new) |
| `POST /v1/card-sets/{id}/cards/{card_id}/check` `{answer}` → `{correct, expected}` | grading one quiz answer for immediate feedback, recording nothing (new) |
| `POST /v1/card-sets/{id}/attempts` `{results, scope?, retake_of?}` | saving a session over one set; `scope: "cards"` (new) saves a session over some of its cards (a due review, or the answered part of a session left early) |
| `POST /v1/card-reviews` `{results}` → `{attempts}` | saving a session over due cards from several sets: one attempt per set, in one transaction (new) |
| `POST /v1/threads/{id}/missed/review` | what a private conversation shows is not known yet: charged, saves nothing, and given three minutes rather than the client's 15 seconds, because an answer given up on is lost |
| `POST /v1/threads/{id}/missed` `{reviewed_through, missed}` + `Idempotency-Key` | keeps the ones the student agreed with, as cards answered wrong once; free |
| `PATCH /v1/card-sets/{id}` `{title}` | renaming a set |
| `POST /v1/card-sets/{id}/cards` + `Idempotency-Key` | one card added by hand; from the reader it carries the file, the page and the selected words, which the backend finds in the file or refuses (`passage_not_in_file`) |
| `PUT /v1/card-sets/{id}/cards/{card_id}` | what a card says, whole; its schedule and its source stay |
| `DELETE /v1/card-sets/{id}/cards/{card_id}` | one card removed; no restore |
| `DELETE /v1/card-sets/{id}` | delete, with its cards, schedules and history; no restore |
| `POST /v1/exports` `{subject_kind: "card_set", subject_id, format: "csv"}` | the set as CSV |

Each submitted card is `{card_id, answer?, correct?, confident?}`: `answer` for a quiz card (graded by the backend), `correct` for a flashcard (the student's own verdict), and, for a short-answer card, `correct` beside `answer` when the student overrides Eulen's comparison ("I had it right", recorded `self_graded`). `confident: false` marks a guess (new). A recorded card answers `{card_id, answer, correct, confident, self_graded}`; an attempt carries `scope: "set"|"retake"|"cards"` (new).

### 6.3 Refusals and their words

- `invalid_scope` (400) on a write: the backend's own message, in the account's language, under the control that sent it.
- Generation: `window_exhausted`, `cost_ceiling_reached` (with `reset_at`), `exceeds_window`, `free_allowance_exhausted`, `not_entitled`, `too_many_actions`, `rate_limited`: the backend's message where it sent one, with a link to Plan and usage; the catalog's words otherwise (B §9).
- `not_found` on a set or an attempt: said in place ("This set isn't here"), with a way back to the list.
- Network and timeout: in place, Try again, the reference (`X-Correlation-ID`) copyable.

### 6.4 Backend changes this relies on (`CLAUDE.md` §1.3)

Made by a subagent in `eulen-backend` (branch `feat/flashcards`), reviewed by this area's owner. All additive; one migration.

1. **Per-card scheduling** (`card_schedules`: `card_id` primary key, `user_id`, `state`, `step`, `stability`, `difficulty`, `due_at`, `last_reviewed_at`, `reps`, `lapses`; index `(user_id, due_at)`), computed with FSRS (§7) whenever any attempt is recorded, in the attempt's transaction.
2. **`confident`** on each submitted card and **`self_graded`** for a short-answer override, stored on `card_attempts`.
3. **`scope`** on attempts (`set`, `retake`, `cards`), stored on `card_set_attempts`; existing retakes backfilled as `retake`.
4. **The set's counts and source**: `card_count`, `due_count`, `new_count`, `next_due_at`, `last_reviewed_at`, `source` on every set response; `source_kind`, `source_id`, `source_thread_id` stored on `card_sets` by generation; the list filtered by source; `GET /v1/card-sets/{id}`.
5. **Each card's `schedule` and `due`**, and `?due=true`.
6. **Checking one answer** without recording it, so feedback is immediate and the grading rule stays on the server.
7. **The due queue and saving across sets**: `GET /v1/card-reviews/due`, `POST /v1/card-reviews`.
8. **Generating from an answer** (`source: "message"`): an answer in a thread the student can read.
9. **`card_sets`** and **`card_generation`** in the capability matrix: writing and studying sets is on every plan; making one from material reserves a model call (`Action.WRITER_DRAFT`), which Idle's plan does not include, so `card_generation` is computed by the same `permits` rule that refuses it (found against the real backend: an Idle student's generation was refused `not_entitled`).

## 7. Scheduling

- **The model.** FSRS (Free Spaced Repetition Scheduler; Ye et al. 2022, 2023; the scheduler Anki adopted in 23.10), through the maintained reference implementation (`fsrs` on PyPI, by the algorithm's authors). Default parameters, desired retention 0.9, no fuzz (a due date the student can be told the reason for). Short-term learning steps are the library's defaults.
- **The grade.** From what the student actually did: a wrong answer (or "Missed it") is *Again*; a right answer marked as a guess is *Hard*; any other right answer is *Good*. *Easy* is not offered: two honest choices are easier to give consistently than four, and a lucky guess no longer counts as knowing (F6).
- **When.** Every recorded attempt reviews each of its cards once, at the attempt's time: a whole-set pass, a retake, a due review, the saved part of a session left early.
- **What is shown.** Only what the schedule holds: "due now", "next review {date}", how many are due or new. No predicted-recall percentage, no mastery score, no streak (F7).
- **Cards reviewed before this change** start as new: their past attempts are kept, but they were never scheduled.

## 8. A study session

### 8.1 Order

`all`: the set's cards, shuffled once per session (shuffling is presentation; it prevents learning a card by its position). `due`: the backend's order (soonest due first). `retake`: the attempt's missed cards, shuffled. Review across sets: the backend's interleaved order.

### 8.2 One card

- **Flashcard:** the prompt; Show answer (Space or Enter); then "Missed it" (1) or "Got it" (2). The verdict is the student's (`correct`).
- **Multiple choice:** the prompt and its choices (1–9 choose, as radio buttons); an optional "I'm guessing" switch; Check (Enter). `check` answers at once; the choice is marked right or wrong (icon and words, never color alone), and the right one shown.
- **Short answer:** a text field (its own direction from its content); "I'm guessing"; Check (Enter). If Eulen's comparison says it doesn't match, the expected answer is shown beside the student's, with "I had it right" (records `correct: true`, `self_graded`).
- **Next** (Enter) after feedback. The session's progress is a count of real cards: "3 of 12".

### 8.3 The end

All answered: the session is saved (`attempts` or `card-reviews`), then the summary shows the backend's result: score of total, the missed cards with their answers, how guesses went (B §6.4), and when the set is next due. "Retake the {n} missed" starts `retake` against the saved attempt.

### 8.4 Leaving early

Leaving (Esc, the close control, Back, any link, or after a final save that failed) with answers not yet saved asks, through the router's blocker: "Save the {n} you've answered?" — Save and leave (`scope: "cards"`), Leave without saving, Keep studying. The browser's own prompt covers closing the tab.

### 8.5 Failure to save

The answers stay on screen; the summary waits; "Try again" resends the same request. Nothing is lost by a failed save.

## 9. Making a set

- **From the student's material** (`/cards/new`): a source (a Library item, chosen by search; or the item/answer the link named), a kind (Flashcards / Quiz), a count (5–50, default 10), an optional title. Make sends one request with a fresh `Idempotency-Key`, kept for that request's retries. While it runs: "Making {count} cards from {source}…" with a spinner and no percentage (none exists); the student may keep using Eulen, and the set appears in the list when it's ready, with a toast that leads to it. A refusal shows the backend's words under Make.
- **By hand:** a title and rows of prompt and answer (flashcards), add/remove rows, 1–500 cards, 2,000 characters each (the backend's bounds). Save creates it and opens it.

## 10. Export and delete

- **Export:** the set's menu → "Export as CSV": `POST /v1/exports` (`card_set`, `csv`), followed and downloaded like the Library's exports.
- **Delete:** the set's menu → a destructive confirmation naming the set and what goes with it (its history and schedule), because the backend keeps nothing to restore (F11).

## 11. Entry points

- **The rail:** "Flashcards", after the Library, on every plan (F1). No count badge (F8).
- **A Library item's page:** "Make flashcards" (to `/cards/new?from=library_item&id=`) and the sets already made from it (`source_id`).
- **An answer's actions:** "Make flashcards from this answer" (to `/cards/new?from=message&id=`).
- **The plans comparison:** a "Flashcards and quizzes" row, from `tiers[*].card_sets` and `tiers[*].card_generation` (P6).

## 12. Decisions

| # | Decision | Choice | Why |
|---|---|---|---|
| F1 | Where sets live | A rail surface after the Library, on every plan | Writing and studying are on every plan (`card_sets` true on every tier; making from material is gated, F17); a study tool is revisited, so it needs a place, not a link inside one item (blueprint §13.2 "something to revisit"). |
| F2 | Who schedules | The backend, with FSRS | `CLAUDE.md` §1.1; FSRS predicts forgetting better than fixed intervals on hundreds of millions of real reviews (open benchmark, `open-spaced-repetition/srs-benchmark`). |
| F3 | Grading quiz answers | The backend, once at check and again at save, by the same rule | Immediate feedback without a second grading rule in the client. |
| F4 | Feedback timing | Immediately after each answer, with the right answer | Feedback after an error is what makes testing correct the error (Butler & Roediger 2008; Pashler et al. 2005); a self-paced student does not wait for a delay. |
| F5 | Short-answer override | "I had it right", recorded as `self_graded` | Exact comparison refuses true paraphrases; the student is the honest judge, and the record says so. |
| F6 | Confidence | An optional "I'm guessing" before Check; a right guess is *Hard* | Calibration: high-confidence errors are the ones feedback corrects best (Butterfield & Metcalfe 2001); a lucky guess should not push a card out as far as knowing it. Optional, so it never slows a card. |
| F7 | Progress shown | Due, new, next review date, score of total | Only what the student's answers produced (`CLAUDE.md` §6.3). No mastery %, no streaks. |
| F8 | No rail badge | Due counts live on the surface | A count in the rail on every screen becomes pressure; the surface says what's due when the student comes to study. |
| F9 | Interleaving | The cross-set review interleaves sets; a set's own session is shuffled | Mixing topics improves discrimination and retention (Rohrer & Taylor 2007; Kornell & Bjork 2008). |
| F10 | Leaving early | Offer to save the answered cards (`scope: "cards"`) | A retrieval already done is never thrown away. |
| F11 | Delete | Destructive confirmation, no Undo | The backend hard-deletes with no restore; a soft delete across every read is more than this area's scope buys. Confirm what is irreversible (`CLAUDE.md` §4.3). |
| F12 | Writing by hand | Flashcards only | Writing your own cards is itself learning (the generation effect, Slamecka & Graf 1978); writing distractors for a quiz is a poor use of study time. |
| F13 | Generation progress | Indeterminate, honest, non-blocking | One request with no progress to report; no fabricated percentage (`CLAUDE.md` §4.2 goal gradient). |
| F14 | Card content | Rendered by the Answer renderer, each block's direction its own | Generated cards can hold Markdown and math; code and formulas stay LTR. |
| F15 | Keyboard | Space/Enter reveal and check, 1–9 choose, 1/2 grade, Enter next, Esc leave; shown on screen | Keyboard-first study, by physical key (`KeyboardEvent.code`), the same in either language. |
| F16 | Previously reviewed cards | Start as new | Replaying history through FSRS in a migration would schedule from reviews made under other rules; past attempts remain in history. |
| F17 | A plan without generation | The make screen opens on "Write your own" and says, before anything is filled in, that making sets from material isn't part of the plan, with See plans; the entry points stay | `card_generation` from the backend; a refusal discovered after filling a form is the dishonest order (`CLAUDE.md` §4.2 peak-end); hiding Make flashcards would hide a reachable path to writing a set and to the plans. |
| F18 | A choice's words | Plain text, isolated in its own direction, inside the radio's label | A label holds nothing interactive (WCAG 4.1.2): rendered Markdown can carry links and a code block's Copy button; a choice is one short phrase. Prompts and answers keep the Answer renderer. |
| F19 | Keys per save | One `Idempotency-Key` per distinct payload | A retry of the same save reuses its key; a part saved, then the whole, are two saves, so the backend never returns the first for the second (A §8.5). |
| F20 | Why and where from | Shown with the answer, never before it; a page is named only where the backend found the words in the file | Either would give the answer away; and a page the answer is not on is worse than none. |
| F21 | Going over misses | The last answer decides; a card answered right leaves the list | Nothing to mark done by hand, and the list is only what the answers say. |
| F22 | Key terms | A kind of set, not a separate object: studied, scheduled and exported as flashcards; read as a searched, alphabetical glossary | One place to study, one schedule, and nothing new to learn. |
| F23 | A section quiz | A set made from chosen pages, reached from the file's own contents | The section is the file's; no lessons are invented over it. |
| F24 | Counts by learning stage | Not shown | F7: due, new, next review and score are what a student can act on. |

## 13. Every state

B §9 lists each with its words. List: loading, empty (no sets), failed, offline, more loading/failed; a set: loading, missing, failed, no cards due, some due, none reviewed yet; a session: loading, nothing to study, a card asking, checking, feedback right/wrong/overridden, saving, save failed, summary; making: idle, making, refused (over a limit, a source with no text), failed; history: empty, listed, failed; export: on its way, ready, failed; delete: confirming, deleting, failed.

## 14. Verification

Unit and component tests beside each module (`pnpm test`); real-backend end-to-end specs in `e2e/backend/cards.spec.ts` against `eulen-backend`'s branch (making a set by hand, studying it with a wrong and a right answer, the schedule's due state and history after saving, a retake, leaving early and saving, the cross-set review, export, delete); the visual-QA matrix on every screen (light, dark, increased contrast, forced colors, 200% text, 320–390 px and wide, English and Arabic).
