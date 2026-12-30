# The signed-in workspace: architecture, from Chat

- **Status:** written 2026-12-05 under the founders' instruction to design Chat's functional architecture, and **approved by the founders on 2026-12-05**, with their decisions on W1–W6, W3 and W8 recorded in §11. Screen-level work on Chat may now start. W7 and W9 wait on actions outside the code. The screen's design brief, `20-chat.md`, was approved on 2026-12-06 (D34) and its components built; where it settles something this document left to the screen, it is noted here. It decides structure, addresses, state ownership, contracts and states. It decides no visual design: that waits until the component library is complete and mature (founder instruction, 2026-12-04; `12-design-system.md` §10, step 12).
- **Extends:** `03-ia-map.md` (the spine), which this document does not change for the public screens.
- **Sources, read for this document:** `eulen-backend` at `62198b4b`: `EULEN_UX_BLUEPRINT.md` §4 (surfaces and navigation, founder decisions), §6.1–§6.7 (composer, citations, deep research, attachments, reasoning, scope), §10.3–§10.4 (usage window, limits); `EULEN_BACKEND_ARCHITECTURE.md` §7.3–§7.9; `eulen/chat/schemas.py`, `router.py`, `attachment_router.py`; `eulen/accounts/capabilities.py`, `router.py` (preferences); `eulen/agent/router.py`. This repository: `src/features/conversation/`, `src/features/answer/`, `src/lib/api/`, `src/routes/`, `build-tools/csp.ts`, `FRONTEND_TECH_STACK.md` §3.5, §4.2–§4.5, §8.1–§8.2.

## 1. Why, how, what

- **Why.** Chat is where a student spends most of their time (`EULEN_UX_BLUEPRINT.md` §4.1), and every other surface (Library, the Writer, deep research, Council, study groups) either sits beside a conversation or opens into one. The conversation engine and the answer renderer are built and tested, but no screen uses them. Their address, the provider's place and the ownership of state must be fixed once, before any surface copies a guess.
- **How.** The founders' navigation model, made concrete for the web: one signed-in frame with a persistent rail (surfaces, then threads), Chat as the default landing surface, every view that can be shared or restored at its own address, and the backend as the only judge of what a student may do.
- **What.** The workspace's addresses and route tree (§3), where each provider lives (§4), what the URL holds (§5), who owns each piece of state (§6), drafts (§7), the hand-off between a live turn and the cache (§8), the Composer's contract with the backend (§9), every Chat state (§10), the decisions this needs (§11), and the backend changes it relies on (§12). How it is verified against the real backend is §13.

## 2. Objects and tasks

| Object | Tasks, most frequent first |
|---|---|
| Thread | continue one; start one; find one (by the most-recent-activity order and its day groups, and by search, archived ones included, `20-chat.md` §15); rename; archive (with undo) |
| Message (the student's) | send; attach files; narrow to a source; edit (forks); see its other branches; delete it with its answer, with undo (`20-chat.md` D35) |
| Answer | read while it streams; open a source; stop; ask again (regenerate); copy; export a report (`20-chat.md` C16) |
| Turn waiting in a queue | see it; reword it; withdraw it (no "send now": `PATCH /v1/turn-requests/{id}` takes `content` only, `20-chat.md` Q1) |
| Attachment | add; watch it become ready; retry if it failed; remove before sending |
| Source (a citation) | open the passage beside the answer; save to Library (Library brief) |
| Allowance | see it when it matters; learn when it resets; upgrade (plans brief) |

Continuing a thread and reading an answer dominate. They are kept where the attention already is: the thread list in the rail and the composer at the foot of the conversation (`CLAUDE.md` §4.2, Fitts and Hick).

## 3. Addresses and the route tree

The founders' model (`EULEN_UX_BLUEPRINT.md` §4, §4.6): Chat, Library and the Writer are coequal top-level surfaces, with the Dashboard and Council where the student's plan includes them (the backend's `dashboard` and `council` entitlements; absent from the rail otherwise, not greyed out) and Settings from the account area. (Amended 2026-12-15, D40: Council is a mode of Chat, turned on in the composer, and has no rail entry or surface of its own; `20-chat.md` §19, §21.) (Corrected 2026-12-06: this line named plans from the blueprint, which the backend's entitlements no longer match: Council is Max's today, `eulen/accounts/entitlements.py`. The client reads the entitlement and never a list of plans, `CLAUDE.md` §1.1.) Chat is the default landing surface.

| Address | Purpose | Built by | Guard |
|---|---|---|---|
| `/` | **A new chat.** The empty conversation: the composer, ready. A thread is created only when the first message is sent (§9.1), so no empty thread is ever made by visiting | this architecture | signed in |
| `/chat/$threadId` | One thread: its active path, its live turns and its queue | this architecture | signed in; a thread the student may not read is the "not available" state (§10) |
| `/settings` | unchanged (`03-ia-map.md`) | spine | signed in |
| `/library`, `/library/$itemId`, `/library/import` | Library | `25-library-architecture.md`, `26-library.md` (built 2026-12-08) | signed in |
| `/writer`, `/writer/$documentId` | the Writer: the documents, and one document with Ask Eulen, its history and download | `31-writer-architecture.md`, `32-writer.md` (built 2026-12-10) | signed in; Writer in the rail after the Library on every plan (W1) |
| `/dashboard` | the Dashboard: what needs the student now, their conversations, study days, the week's recap, the allowance | `33-dashboard.md` (built 2026-12-10) | signed in; in the rail right after Chat where the plan's `dashboard` entitlement is `basic` or `full`; absent on Idle and while a plan is paused (D1) |
| `/council`, `/council/$sessionId` | Redirects since D40 (2026-12-15), when Council became a mode of Chat (`20-chat.md` §19, §21): `/council` goes to `/`; `/council/$sessionId` reads the session and goes to `/chat/<thread_id>`, or to `/` for a session with no thread or one that cannot be read | `30-council-and-tasks.md` (built 2026-12-09; screens superseded by D40) | signed in; no rail entry |
| `/tasks`, `/tasks/new`, `/tasks/$taskId`, `/tasks/$taskId/edit` | Tasks: the student's agent tasks, their history and controls | `30-council-and-tasks.md` (built 2026-12-09; K2 gives tasks their own surface, which the Dashboard links to, `33-dashboard.md` §6.1) | signed in; in the rail where the plan's `agent_tasks` entitlement is true, or while the account is paused on a plan where it is (K1) |
| `/groups`, `/groups/$groupId`, `/groups/join` | the student's study groups, a group, an invite before it is used | `24-study-groups.md` | signed in; Study groups in the rail for a plan that joins groups, or anyone in one |
| `/notifications` | the student's notifications, newest first | `27-notifications.md` (built 2026-12-09) | signed in; Notifications in the rail on every plan, with the count of new ones |
| `/cards`, `/cards/new`, `/cards/review`, `/cards/$setId`, `/cards/$setId/study`, `/cards/$setId/attempts/$attemptId` | Flashcards: the sets, making one, a review across sets, a set, a session, a past session | `28-flashcards-architecture.md`, `29-flashcards.md` (built 2026-12-09) | signed in; Flashcards in the rail after the Library on every plan, with no count (F1, F8) |
| `/join#<token>` | an invite link: the token is kept in this browser and the student taken to `/groups/join` | `24-study-groups.md` G1 | anyone (sign-in follows when needed) |

No address in the tree is reserved any more: Council's was until 2026-12-09, the Dashboard's and the Writer's until 2026-12-10. Reserving them fixed the tree so the rail and deep links were stable before each surface was built. Each surface has its own brief and its own rows in `03-ia-map.md`, as the Library and study groups have.

**Route files** (TanStack Router, file-based, each route its own chunk, `FRONTEND_TECH_STACK.md` §3.2), as built (§14):

```
__root.tsx                     (unchanged)
_public.*                      (unchanged)
_app.tsx                       guard, SignedInScope, DraftsProvider, ConversationProvider (§4), the workspace frame (rail + outlet)
_app._chat.tsx                 Chat's layout: the conversation and the composer, for "/" and "/chat/$threadId" alike
_app._chat.index.tsx           "/"  — new chat
_app._chat.chat.$threadId.tsx  "/chat/$threadId" — one thread; validates its search params (§5)
_app.settings.tsx              Settings, inside the workspace frame
_app.search.tsx                "/search" — searching conversations; validates `q` (20-chat.md §15)
_app.archived.tsx              "/archived" — the archived conversations (20-chat.md §15)
_app.cards.*.tsx               "/cards" and below — Flashcards (28-flashcards-architecture.md §3)
_app.writer.*.tsx              "/writer" and "/writer/$documentId" — the Writer (31-writer-architecture.md §3)
_app.council.*.tsx             "/council" and "/council/$sessionId" — redirects only, no screen (D40)
```

**Moving between them.**
- Sending the first message on `/` creates the thread, then **replaces** the address with `/chat/$threadId` (`replace: true`), so Back does not return to an empty composer that no longer holds the message.
- "New chat" in the rail goes to `/`. When the composer on `/` already holds a draft, the draft stays (§7).
- Archiving the open thread goes to `/` with an undo toast (§12, gap 3).
- An address for a thread that does not exist, or that the student may no longer read, shows the "not available" state in place, with "New chat"; it never redirects silently.
- Home's account content moves: the name and address are in the account menu already (`AccountMenu.tsx`), and the unconfirmed-email notice becomes a notice above the composer, where its consequence is felt (the backend refuses credit-spending work with `email_unverified`). `HomeScreen.tsx` and its locale keys are removed when `/` becomes the new chat (`CLAUDE.md` §8.2).

**The rail adapts to the space, not to the device** (`05-layout.md`): beside the content when there is room, a sheet opened from the bar's leading edge when there is not. Same items, same order; in RTL the whole layout mirrors (blueprint §12.6).

## 4. Where each provider lives

| Provider / follower | Mounted in | Why there |
|---|---|---|
| `ConversationProvider` (the engine, its store, its streams) | `_app.tsx`'s component, inside `SignedInScope` | One engine for every signed-in surface, so a running answer stays followed while the student opens Settings or (later) Library, and the rail can show which threads are answering. Unmounted on sign-out or account change (`SignedInScope` is keyed by the user id), which closes every stream; leaving never stops a turn on the server (`FRONTEND_TECH_STACK.md` §4.5). |
| Thread-list query (`useThreads`) | the rail | Query only; no engine needed. |
| Thread query and activity stream (`useThread`) | `/chat/$threadId` only | The activity stream is per thread and is held only while that thread is shown. |
| Capabilities and usage queries (§9.4) | the rail and the composer, from one query key each | Read by several places; fetched once. |
| The notification stream (`GET /v1/events`) | `SignedInScope`, loaded when the page is idle (as Sentry is, `FRONTEND_TECH_STACK.md` §2.3) | One long-lived stream per signed-in tab: usage warnings, research progress, recap. It updates query caches; it renders nothing itself. Built with Notifications (`27-notifications.md` §7), which owns the connection and ignores every event that is not a notification. Until D40 it handed the rest to a listener registry (`src/lib/api/account-events.ts`) for Council's page; both are gone, and a Council session's progress shows in its thread (`20-chat.md` §21). |

**The constraint this placement must meet, measured:** the engine's code and schema construction must not reach the public routes' first paint. The 2026-12-05 measurement that moved the provider out of `SignedInScope` (205 ms Total Blocking Time on `/sign-in`, `FRONTEND_TECH_STACK.md` §4.5) applies: `_app.tsx`'s component is its own chunk, loaded only for a signed-in address, and the slice (§13) must show `/sign-in`'s initial JavaScript (`pnpm size`) and Lighthouse budgets unchanged. If they move, the provider goes into a pathless `_app/_workspace` layout instead, and this section is corrected.

## 5. What the URL holds

| State | Where | Why |
|---|---|---|
| Which thread | path, `$threadId` | shareable, restorable |
| Which branch is shown | search param `branch` = the id of a message on the chosen branch, absent for the thread's present | a reload or a shared link shows the same path; it is sent as `GET /v1/threads/{id}?through_message_id=`, and absent means the present the backend chooses (§12, gap 1) |
| An open source | search param `source` = a citation id | the passage panel survives reload and Back closes it |
| Where the conversation opens | search param `at` = the id of a message, absent for the latest | a search result opens at the message that matched, and a reload keeps it (`20-chat.md` §15) |
| A search's words | search param `q` on `/search` | a search survives reload and Back (`20-chat.md` H3) |
| Everything else (scroll position, an open menu, the composer's text) | component or store state | not a view anyone would share; restoring it from a URL would surprise |

Search params are validated with Zod in the route (`validateSearch`), so a malformed or stale value is dropped rather than crashing the view. A `branch` that no longer resolves (a deleted message) falls back to the newest path, and the address is replaced.

## 6. Who owns what

One owner for each piece of state (`FRONTEND_TECH_STACK.md` §3.5). Server data is never copied into Zustand.

| State | Owner | Key / store | Written by |
|---|---|---|---|
| The thread list, most recent activity first | TanStack Query | `["conversation", "threads"]` (infinite, on the server's opaque cursor) | create, rename, archive, restore; invalidated when a turn finishes (a thread is titled by its first turn) |
| The archived threads; a search's results | TanStack Query | `["conversation", "threads", "archived"]`, `["conversation", "threads", "search", q]` (infinite), under the list's key, so whatever invalidates the list reads them again | bringing a thread back; a turn finishing; renames and archives |
| What a finished answer's stream suggested (deep research) | the engine's Zustand store | `signals[answerId]` | the turn streams, as each turn finishes; kept for the tab's life, since the live turn leaves once the thread holds its answer (`20-chat.md` N4) |
| A thread: its path and `turns` | TanStack Query | `["conversation", "thread", id]` (+ `branch`, §12) | `GET`, the activity stream's `turns` snapshots, re-read when a turn finishes |
| Live turns: phase, streamed text, reasoning, status phrases, failure | the engine's Zustand store | `turns[key]` | the turn streams (`turn.ts` reducer) |
| Drafts: the composer's text, attachments, scope, skills and mode per thread | a drafts Zustand store | `drafts[threadId \| "new"]` | the composer (§7) |
| An attachment's upload progress | the drafts store (bytes sent, total) | per attachment, in its draft | the upload (§9.2) |
| An attachment's server state (`ingest_status`) | TanStack Query | `["attachments", id]` | polled until `ready` or `failed` (§9.2) |
| Capabilities (plan, entitlements, reasoning levels, limits) | TanStack Query | `["capabilities"]` | `GET /v1/capabilities`; invalidated by billing events |
| Remaining allowance | TanStack Query | `["usage"]` | `GET /v1/usage`; replaced by a turn's `usage` / `budget` events; invalidated when a turn ends |
| Attachment registry | TanStack Query | `["capabilities", "attachments"]` | `GET /v1/capabilities/attachments`, once per session (the backend says it may be cached for the session) |
| The account's reasoning default | TanStack Query (`/v1/me`), written optimistically | the existing preferences module | `PATCH /v1/me/preferences` `reasoning_default` (blueprint §6.5) |
| Thread, branch, open source | the URL | §5 | navigation |

## 7. Drafts

- **One draft per thread**, keyed by the thread id, and one for the new chat (`"new"`). A draft holds the text, the attachments (their ids, names, types, sizes and upload progress, never their bytes), a scope, chosen skills and the queue or steer choice.
- **Kept in the tab, not on the device.** The store persists to `sessionStorage`, so a reload or a crash in the same tab keeps the words, and closing the tab, signing out or switching account removes them. A draft is the student's unsent writing: on a shared or library computer it must not outlive the session (`CLAUDE.md` §7.4).
- **When the first message of a new chat is sent**, the `"new"` draft moves to the created thread's id before the address is replaced, so nothing is lost if the send is refused. What the student typed or attached while the thread was being made stays in the composer for the next message (`leftAfter`).
- **Clearing.** The composer clears as soon as a send is handed to the engine; the message then shows as the live turn's own (§8). If the submission is **refused before it was accepted** (`not_entitled`, `window_exhausted`, `context_too_large`, `queue_full`, `steer_not_permitted`, `email_unverified`, `read_only`), the words, attachments and scope go back into the composer, before anything written since, and the refusal shows beside it. The backend refuses these "before anything is stored … the student still has their words in front of them" (`EULEN_BACKEND_ARCHITECTURE.md` §7.9), and so must the interface. **A message accepted to wait behind a running answer and refused when its turn came** is put back the same way, by the tab that sent it and with the words it was last reworded to, as that tab knows them (founder decision 2026-12-30; it knows a rewording made in it, and one made elsewhere once it shows that conversation): nothing of it was stored either, and the usual case is Idle's one free answer, written while a second question is already typed. If the composer that sent it does not show that conversation when the refusal arrives (the student is in another one, or has left Chat since, which ends that composer even if they come back), a spent window or Idle's used allowance still puts the words back, because the composer states those from the allowance wherever they write next (always for a window; for Idle's allowance in all but two narrow cases, where the next Send says the reason); any other refusal keeps its words and its notice in the conversation, with "Try again". A waiting message whose connection failed is not put back then: the backend still holds it and may answer it. **A page loaded again while its message waits** no longer follows it, so the tab remembers what it sent that was accepted to wait: the submission's id, the draft's key and what was taken from the draft, kept with the drafts in `sessionStorage` and removed with them. Once the thread no longer lists that submission as waiting, the composer showing its conversation reads its record (`GET /v1/turn-requests/{id}`): refused before it started, its words are put back as above, as the record has them; started or taken back, it is forgotten. The reason is said from the record unless it is a limit (a spent window, Idle's used allowance, the cost limit): the record is read some time after the refusal, when a plan may have been bought, so the allowance is read again and states a limit that still stands, and sending says one it does not state. A message whose connection failed stays remembered and is read the same way once its notice is dismissed. A tab closed while its message waits, or opened only after the refusal, has nothing to ask by (the backend lists what waits, not what it refused): those words are not recovered.
- **Offline:** sending is held with the words kept, and the composer says it can't connect (`03-ia-map.md` §4, Offline). Nothing is queued silently for later.

## 8. The hand-off between a live turn and the cache

Built in the engine (`FRONTEND_TECH_STACK.md` §4.5). The rules the screen relies on:

1. A sent message appears at once, from the live turn (its `content`), with the answer following it as it streams.
2. While a turn is live, the thread's stored messages are shown up to the point where the live turn starts, and the live turn after them. No message is shown twice: when the turn finishes, the engine re-reads the thread and the live turn steps aside once the stored messages contain it.
3. A turn started elsewhere (another tab, a group member) arrives through the activity stream and is followed the same way.
4. A turn that ended with something to tell (failed, stopped by someone else, cut at its length limit, a message removed by someone else) stays as a notice under its message until dismissed.
5. A turn's `usage` and `budget` events update `["usage"]`. Its end invalidates `["usage"]` and the thread list (a first turn titles its thread).
6. **Missing from the engine, needed by the screen:** rewording a queued message (`PATCH /v1/turn-requests/{id}`, `eulen/chat/router.py:541`). It joins the engine with the slice, as a mutation that updates `turns` in the thread's cache.

## 9. The Composer's contract with the backend

Every rule here is the backend's; the client renders it and never recalculates it (`CLAUDE.md` §1.1).

### 9.1 Sending

| What the student does | Request | Notes |
|---|---|---|
| Sends the first message on `/` | `POST /v1/threads`, then `POST /v1/threads/{id}/messages` | Thread creation is not retried (a repeat would make a second thread, `api.ts`); the message carries its own `Idempotency-Key` (§4.2). |
| Sends in a thread | `POST /v1/threads/{id}/messages` with `TurnRequest` | `content` (stripped, at least one visible character, `schemas.py:65`), `attachment_ids` (published maximum, §12 gap 4), `scope`, `skills`, `mode`. |
| Sends while an answer is running | the same, `mode: "queue"` (default) or `"steer"` | Queue: it waits, visible to everyone in the thread, rewordable and withdrawable until it starts. Steer: the running answer stops where it is, keeps its words, and this runs next (`EULEN_BACKEND_ARCHITECTURE.md` §7.9). Steer is offered as a secondary choice beside Send, never the default. |
| Stops | `POST /v1/generations/{id}/cancel`, or withdraws a waiting submission (`DELETE /v1/turn-requests/{id}`) | The engine already does both (`useConversation().stop`). The Send button becomes Stop only for the student's own running turn. |
| Edits a message | `PATCH /v1/messages/{id}` `{ content, mode }` | Forks; the new branch becomes the active path. |
| Regenerates | `POST /v1/messages/{userMessageId}/regenerate` `{ mode }` | Named by the student's own message (`conversation.tsx`). |
| Continues an older branch | `POST /v1/threads/{id}/messages` with `through_message_id` = the branch shown | The message continues that branch, attached at its tip when the turn starts (queued messages on one branch chain), and becomes the thread's present for everyone, as an edit does. A branch hidden meanwhile refuses the turn `not_found` when it starts, uncharged. |

**Refusals** are the backend's typed codes, worded by the engine's catalog where the backend sends no message (`failures.ts`): up front (`read_only`, `not_entitled`, `queue_full`, `steer_not_permitted`, `context_too_large`, `email_unverified`, `window_exhausted` with its `reset_at`), and when a queued turn's time comes (`refused` with the same codes).

### 9.2 Attachments

1. **What may be attached** comes from `GET /v1/capabilities/attachments`: the accepted MIME types and extensions (the file picker's `accept`), each type's `max_bytes`, and the per-message maximum (§12 gap 4). A file over its cap is refused in the composer before any upload, with the cap in the student's digits ("disclosed, never discovered on rejection", `EULEN_BACKEND_ARCHITECTURE.md` §7.6). A type not on the list is not offered.
2. **Opening an upload:** the client computes the file's SHA-256 (`crypto.subtle.digest`), then `POST /v1/attachments` `{ filename, mime, bytes, sha256 }`. The backend admits the reading against the allowance here, so `window_exhausted` can arrive now, and is shown on the attachment. While as many files as the account may have are on their way or being read, it waits for one of them (`25-library-architecture.md` §8).
3. **Sending the bytes:** if the response has `upload`, the client `PUT`s the file to `upload.url` with exactly `upload.headers`, with progress. This goes **to the storage bucket, not to the API**: no bearer token, a different origin. If `upload` is null, the bytes are already stored and nothing is sent.
4. **Becoming ready:** the attachment is polled (`GET /v1/attachments/{id}`, backoff from 1 s to 5 s, paused while the tab is hidden) until `ready` or `failed`. A failed attachment shows its `error_reason` in words and offers Retry (the same `POST`, which reuses the row).
5. **Sending with it:** a message may be sent while its files are still being read. The turn waits for them, up to the backend's bound, and says so (`attachments_pending`). A failed file must be removed or retried first.

**Client-layer changes this needs** (built with the slice, reviewed as critical-path changes, `CLAUDE.md` §7.5):
- `ApiClient.upload` sends only to the API origin with the bearer token. A second, explicit operation is needed to `PUT` to a presigned address with no `Authorization` and only the headers the backend gave.
- **The content policy:** `connect-src` gains the storage bucket's origin (`build-tools/csp.ts`, from build configuration per environment). This is the one CSP change; `img-src` already admits `blob:` for local previews, and a ready attachment's presigned read `url` is fetched into a `blob:` address as profile pictures are, so `img-src` does not change.
- **Hashing large files:** the digest is required (the storage key is the file's SHA-256, `attachment_router.py:149`). `crypto.subtle.digest` needs the whole file in memory, which is fine for 25 MB documents, but a 200 MB recording on a phone is a risk. Hashing runs off the main thread and shows as the attachment's first progress. The slice measures it on a constrained device profile. If it fails, an incremental hasher becomes an architecture decision (`designing-architecture`), not an improvisation.
- **The bucket must allow the browser** (an operations task, W9): no CORS rule exists for the storage bucket (eulen-backend `config/base.py:279-295` configures the API's CORS only). The `PUT` is signed over `Content-Type` and `Content-Length` (`eulen/data/objects.py:378-416`), so the client sends exactly `upload.headers` and the declared size, within the 300 s the address lives.
- **Every failure reason has words:** each `IngestErrorReason` code (`eulen/knowledge/ingestion/upload.py:138-167`) gets a whole-message key in both languages, like the turn codes (`failures.ts`).

### 9.3 Beside the composer

| Control | Contract | Shown |
|---|---|---|
| How much Eulen should think (reasoning) | the account's `reasoning_default`, `PATCH /v1/me/preferences`; the levels and which are permitted come from `GET /v1/capabilities` (`reasoning`, `capabilities.reasoning_levels`) | every plan; a level the plan does not include is shown locked, not hidden (blueprint §6.5) |
| Deep research | `POST /v1/threads/{id}/deep-research` after a confirmation that names its cost; suggested by the stream's `deep_research_suggested` event | every plan; locked, with "Not in your plan" and "See plans", where the plan's `deep_research` entitlement is none (blueprint §6.3; `20-chat.md` C9) |
| Skills | `GET /v1/skills` for the menu; `POST /v1/skills/match` while typing (debounced) for a suggestion; at most one per category | as the backend lists them |
| Scope ("only this file") | `scope` on the turn: `library_item` or `attachment` with ids, or `course_context` | an @-mention or a picker (blueprint §6.7); the default stays automatic |

### 9.4 Capability and usage gating

- **What a student may do** is read from `GET /v1/capabilities` (plan, entitlements matrix, reasoning levels, limits) and **refused by the backend** regardless. The client uses it only to choose between shown, shown locked and absent, following the blueprint's rule: a capability the plan does not have at all is absent (the Dashboard, by its entitlement); a control that exists on every plan with a locked level or allowance is shown locked (reasoning, deep research, and the composer's Council toggle, `20-chat.md` §19).
- **How much is left** is `GET /v1/usage` (`general` and `web_search` windows, each `fraction_remaining`, overage credits, the free allowance), refreshed by a turn's `usage` and `budget` events. The composer shows it only when it matters (near or out, blueprint §10.3), with the reset instant in the student's time zone and digits. It uses the Usage Meter (D30) where a full view is needed.
- **When it runs out,** `window_exhausted` carries the binding window and its exact reset (`EULEN_BACKEND_ARCHITECTURE.md` §18.8): the composer keeps the words, says when the student can go on, and offers what the backend offers (overage, upgrade), never a countdown or a pressure line (`CLAUDE.md` §6, item 3).

## 10. Chat: every state

Both languages and both directions in every row. Each message, paragraph and input resolves its own direction (`CLAUDE.md` §5).

| Area | States |
|---|---|
| New chat (`/`) | idle (the composer focused on desktop, not on touch); a draft restored; email not confirmed (the notice above the composer, Send refused with the reason); out of allowance (the reset time, the words kept); offline |
| Thread, loading | the frame and composer at once, the conversation's place held (no layout shift); a draft already typed stays typeable |
| Thread, loaded | the active path; older messages paged upward on scroll, keeping the reader's place; a very long thread virtualized (`FRONTEND_TECH_STACK.md` §3.7) |
| Thread, not available | does not exist, archived by its creator, or no longer shared with the student: says so, with "New chat"; a student's own copy of a shared thread they no longer have access to (`snapshot_of_thread_id`) says it is exact to `snapshot_at`; what may still be done in it is whatever the backend accepts, with its refusals shown as for any thread |
| Thread, failed to load | in place, with "Try again" and a copyable reference; the composer still holds the draft |
| A turn | submitting; waiting (its place in this thread's queue, `position`); preparing (status phrases: searching sources, reading your files); answering (streamed text; reasoning on its own channel, for its author only); done; stopped (by the student, or by someone else, named); withdrawn; failed (why, and "Try again"); truncated at its length limit (says so); the connection dropped and resumed (no visible gap, no word twice) |
| The queue | the student's own waiting messages, rewordable and withdrawable; a group member's waiting messages, read-only (withdrawable by the thread's creator or the group's owner); full (`queue_full`) |
| Branches | "2 of 3" on any message with visible siblings (`branch_position`, `branch_total`); the arrows switch to `branch_previous_id` / `branch_next_id`, which become `?branch=`; switching shows that branch and its most recent descendants, for this reader only; sending continues the branch shown |
| Attachments in the composer | choosing; too large (refused before upload); opening; uploading (determinate); being read; ready; failed (why, Retry, Remove); at the per-message maximum (the trigger says so) |
| Attachments on a sent message | `MessageResponse.attachments`: name, type, size, status, pages (§12, gap 2); why a file failed (`error_reason`) only to its owner; opening a file (`GET /v1/attachments/{id}`) only for its owner, so a group member's files show by name |
| Sources | a marker in the text; open (the passage, on the menu surface); the source panel (`?source=`), with the page picture where the backend has one (`GET /v1/citations/{id}/page`); an answer grounded in nothing says so plainly (blueprint §6.2) |
| Allowance | within (nothing shown); near (shown by the composer); out (`window_exhausted`, the reset, the words kept); Idle's free allowance used (`free_allowance_exhausted`, `eulen/accounts/credits.py`; `GET /v1/usage` `free_allowance`); a queued turn refused when its time came |
| Offline | each action says it can't connect, in place; streams resume when the connection returns; nothing typed is lost |
| Large text and narrow space | the rail becomes a sheet; the composer grows to a cap and then scrolls; nothing is clipped at 200% text |

## 11. Decisions

**Founder decisions** (decided 2026-12-05):

| # | Question | Decision | Why |
|---|---|---|---|
| W1 | Where a signed-in student lands | `/` is a new chat; the account details on today's Home move to the account menu and a notice by the composer | The blueprint makes Chat the default landing surface (§4.1); a page that only repeats the account adds a step before every session (`CLAUDE.md` §4.2). |
| W2 | Thread addresses | `/chat/$threadId` | Readable and conventional; leaves room for the other surfaces' addresses. |
| W3 | Order of the thread list | **Most recent activity first.** The backend listed threads by when they were created (`eulen/chat/router.py`, `list_threads`), so a thread continued today stayed where it was started. The change is made in eulen-backend #152: a last-activity order with a stable cursor. | The order of the list is the main way back into work. |
| W4 | Drafts | kept for the tab's life (`sessionStorage`), cleared on sign-out | Keeps words across a reload without leaving unsent writing on a shared computer. |
| W5 | Choosing an older branch | the reader's own view, never thread state; sending continues the branch shown (§12 gap 1) | Matches the forked-chat convention students know; in a shared thread, one member's browsing must not move everyone's view. |
| W6 | Archiving | immediate, with undo (§12 gap 3), not a confirmation | `CLAUDE.md` §4.3 prefers undo; the backend archives rather than destroys. |
| W8 | A hidden newest reply hides the older branch | When the newest sibling at a fork is deleted, the path still passes through it, so the older sibling loses its arrows and cannot be reached. This predates this work. **Skip hidden siblings at a fork**, so the older visible branch is shown with its arrows (eulen-backend #152). | It changes what a deletion shows, so it is a product decision (eulen-backend #152). |
| W9 | Storage bucket CORS | Allow `PUT` and `GET` from Eulen's web origins with `Content-Type` and `Content-Length`, on the attachment bucket only | Without it no browser upload can work. It is an operations change on the storage provider, outside both repositories. |
| W7 | Real-backend tests in CI | a fine-grained token with Contents: read on `aimware-ai/eulen-backend` alone, stored as the repository secret `EULEN_BACKEND_READ_TOKEN` (§13) | `CLAUDE.md` §9 requires real-backend verification; today it runs only by hand. |

**How the chat components (PR #55) are fed.** They take data and callbacks only; the screen supplies:
- **The Composer** is fully controlled. Its `value`, `attachments`, `scope` and `mode` come from the drafts store (§7). `mode` returns to `queue` after every send, and the queue-or-steer menu appears only while a turn of the thread is running.
- **`AttachmentItem.status`** maps from the upload and the server row:
  - `pending`: the row exists and nothing has been sent;
  - `uploading`: the `PUT` is in progress, with `progress` as bytes sent over total;
  - `processing`: `ingest_status` is `pending` or `processing`;
  - `ready` and `failed`: as the server says, with `error` worded from `error_reason` (§9.2).
  - Hashing shows as `pending` with its own progress.
- **The words the engine does not give:** a status phrase for each turn phase ("Searching your sources" while preparing); a stopped turn's notice (`turnNotice` returns none for `stopped`; who stopped it comes from `stopped_by_user_id`); and the completion announcement for `MessageList.announcement`.
- **`RunStatusCard.away`** is true when the run's own surface is not on screen or the tab is hidden (`document.visibilityState`), so `ready` sounds only when the student is elsewhere (`15-sound.md`).

**Lead decisions** (made under `CLAUDE.md` §1.3 and the founders' delegation of this architecture; approved by the founders 2026-12-14, D37):
- Provider placement (§4), URL state (§5), state ownership (§6), the hand-off (§8), the attachment flow and its client-layer and CSP changes (§9.2).
- The Composer and the chat components are general components that take data and callbacks (`docs/design/components/`); only the routes and feature modules know the engine. A screen is assembled from them only after this document is approved.

## 12. Backend changes this relies on

Made by a subagent in `eulen-backend` under `CLAUDE.md` §1.3 and reviewed and approved by the lead: **eulen-backend PR #152**, approved for merging by the founders with this document. Gaps 1–4 are additive for existing clients. W3, added after approval, brings migration 0067 and one change of wire shape, the thread list's opaque cursor, which the client already accepts (#59, merged first). It merges after eulen-backend #153, which moves `filelock` past an advisory on backend `main` that fails every backend PR's dependency audit.

| # | Gap | Found at | Closed by |
|---|---|---|---|
| 1 | Reading and continuing an older branch: the active path was always the newest sibling, and nothing let a reader choose another or continue it | `eulen/chat/service.py` `active_path`; `schemas.py` `branch_position`/`branch_total` with no way to act on them | `GET /v1/threads/{id}?through_message_id=` (a read for this reader only); `MessageResponse.branch_previous_id` / `branch_next_id`, with positions counted over visible siblings; `TurnRequest.through_message_id`. **The active path now follows the most recent activity**: at a fork, the branch holding the thread's newest message. Edits, resends and regenerations behave as before, and a branch someone continues becomes the present again. This is a lead decision under delegation, recorded in eulen-backend's architecture §7.3. |
| 2 | A message's attachments were not listed | `eulen/chat/schemas.py` `MessageResponse`; `EULEN_BACKEND_ARCHITECTURE.md` §7.7 | `MessageResponse.attachments` (`MessageAttachmentResponse`: id, filename, mime, bytes, ingest status, pages, and `error_reason` for the owner only), one query per thread read. A member leaving a shared thread now keeps their own files in their copy. |
| 3 | An archived thread could not be restored | `eulen/chat/router.py:301` | `POST /v1/threads/{id}/restore`: creator only, idempotent; the thread returns to its place in the list |
| 4 | The per-message attachment maximum was not published | `schemas.py:452`; `AttachmentCapabilities` | `AttachmentCapabilities.max_per_message` |

Added after approval, in the same PR:
- **W3, the last-activity order.** `GET /v1/threads` lists threads by `(last_activity_at, id)`, newest first. `ThreadResponse.last_activity_at` is when a message was last written into the thread. A rename, an archive or restore, hiding a message or a queued submission does not count; a group member's message moves the shared thread up its creator's list. `ThreadPage.next_cursor` becomes an opaque token (migration 0067 adds and backfills the column). The client takes the cursor as an opaque string in eulen-frontend #59, which merges first and works with the backend before and after.
- **W8, hidden siblings.** The tree works on the visible messages: a hidden message's visible descendants take its place among the alternatives at its fork, so nothing visible becomes unreachable.

The bucket's CORS (W9): the rule is written, applied idempotently and checked by eulen-backend `tools/bucket_cors.py` and documented in its `OPERATIONS.md` (PR #155), and proven against a CORS-enforcing S3-compatible store in this repository's real-backend stack (§13); it is on no real bucket yet (§14). Learning that an attachment is ready still means polling `GET /v1/attachments/{id}`: nothing pushes it (the stream's `attachments_pending` carries a count only). That is enough for the composer (§9.2), so no change is asked for.

**The engine changes these need** (built with the slice, not before): `through_message_id` on `TurnInput` and the thread read; the restore mutation; and `attachments`, `branch_previous_id` and `branch_next_id` in the message schema.

## 13. Verification against the real backend

Built in PR #53 (`e2e/backend-stack/`, `e2e/backend/`; `README.md`, "Testing against a real backend"):

- **The stack** runs the real `eulen-backend`, built from a sibling checkout at the commit pinned in `e2e/backend-stack/backend-commit.txt`. That means its migrations, API and `interactive` turn worker, plus Postgres with pgvector and Redis at the backend CI's own digests, and the GoTrue release it deploys. Start it with `node e2e/backend-stack/up.mjs` and run the tests with `pnpm test:backend`. A warm start takes about 30 s.
- **One test double, at the external boundary:** a scripted model provider speaking exactly what `eulen/inference/client.py` calls. A turn's `router` decision and its streamed answer are 60 numbered words, 150 ms apart, then the usage block. Any other call is refused loudly rather than guessed. A run against a real provider key is supported but not yet exercised.
- **Five focused tests** drive the engine in a real browser through `/preview/engine`, a bare test page compiled out of production. It is not a chat screen.
  - **send:** one submission with its key, answered and stored.
  - **stream:** word by word, in order, each word once.
  - **stop:** cancelled midway; the stored message keeps the words written and who stopped it.
  - **resume:** a dropped connection continues the same answer from `Last-Event-ID`, with nothing repeated or lost and **never followed twice**.
  - **a queued submission re-sent after a drop** is the same submission.
- **Seeds:** a new Idle account has one free chat turn, so the tests that need more move the account onto a paid plan through the backend's own plan transition (the function its billing webhook calls). Nothing is faked in the API.
- **What it found:** the thread's activity stream can name a turn this tab sent before that turn's own stream does. The engine then followed it twice, replaying the answer from its start. Fixed in PR #54, with unit tests and the stricter resume assertion. The fix was verified against this stack: without it the assertion fails 2 of 2, and with it all five tests pass.
- **CI:** `.github/workflows/real-backend.yml` runs the five tests in Chromium, Firefox and WebKit. It needs the repository secret `EULEN_BACKEND_READ_TOKEN` (W7). Until the secret exists, the run says so and the tests show as skipped, never as passed.

## 14. As built (2026-12-06)

Built at the founders' instruction of 2026-12-06 to implement the complete Chat experience (`src/features/chat`, with `attachments`, `drafts`, `capabilities`, `skills`, `research` and the engine's contract changes in `conversation`). What the build settled that this document left open, as lead decisions (approved by the founders 2026-12-14, D37):

- **One Chat layout for two addresses.** `/` and `/chat/$threadId` are children of a pathless layout (`_app._chat.tsx`) that holds the conversation and the composer, so replacing the new chat's address with its thread's (§3) redraws nothing the student is typing into or watching stream. The frame, rail and engine are in `_app.tsx` as §4 places them; the bar's header and the source panel are chosen by the frame from the address and the query cache (no portals between routes).
- **A send's end is a callback, not an effect.** `useConversation().send` takes an `onEnded(turn)` the engine calls once, from the stream, when the submission finishes: a submission that ended with none of it sent (`endedUnsent`: refused before it was accepted, or refused when its turn came after waiting) puts the draft (words, files, narrowing) back into the composer, before anything written since, and says why beside it (§7). `send` also takes an `onWaits(turn)`, called once when the backend has named a submission that waits: the composer remembers it then, and for a page loaded again `useSubmissionFate` reads what became of it (§7). A limit (`window_exhausted`, the free allowance) becomes the Composer's block, naming the reset in the student's time and digits, and lifts at the reset; without a reset it lifts when the allowance, read after the refusal, has some again.
- **Edits replace in place.** While an edit is answered, and until the thread is read again, the edited message and what followed it give way to the live edit (`items.ts`), so the old branch never flashes back.
- **Thread actions speak through promises.** Rename, archive and restore are one hook (`threadActions.ts`) for the rail and the header; their toasts arrive even when the control that started them is gone (archiving the open thread leaves its header).
- **Attachments, client side.** The hasher is a module worker (`hash.worker.ts`; `vite.config.ts` `worker.format: "es"`), named in the one Trusted Types policy. Files go to storage with `ApiClient.putToStorage` (no token, exactly the signed headers, retried only as a repeatable `PUT` is) and are read back with `readFromStorage`. A file over its cap, of a type not read, or empty is refused in place before any upload; a refusal from the backend uses its own words; after a reload, a file that was on its way can only be removed. Retry is offered only where it can help (`retryable: false` on the chip otherwise, an addition to `components/Attachment.md`). Sending waits while a file is uploading or has failed, and says so.
- **The storage origin is build configuration.** `VITE_STORAGE_URL`, required like the API's, is the one origin `connect-src` gains (`FRONTEND_TECH_STACK.md` §8.2).
- **A shared copy** says so in a Banner of a new information tone (`components/Banner.md`).
- **Deep research in the thread.** The thread read lists its runs still waiting or working, with whose they are (eulen-backend PR #156), and the activity stream's `research_progress` updates them; a run that ends here keeps its card with how it ended, and its report is read into the thread. Cancel is offered to the run's owner only. Started from the composer, its question is the draft; from an answer's suggestion, the question that answer answered.
- **What is not shown.** `system_note` and `tool` messages are not drawn. No brief designs them, and none is needed yet: eulen-backend writes no `system_note` (checked 2026-12-07; the context-change acknowledgement is a signal of the profile edit, `20-chat.md` §11), and `tool` rows are the model's own.
- **Where "See plans" and "Add credits" lead** belongs to the plans brief (`20-chat.md` §11), built on 2026-12-07 (`21-plans-usage-billing-architecture.md`, `22-plans-brief.md`): a locked control offers See plans, and a limit's block Add credits where the plan allows it.

**W9, status.** No Eulen bucket is hosted yet (no Eulen project on Railway), and the development bucket's only credential is object-scoped, which cannot set CORS. Applying the rule needs an R2 token with Admin Read & Write on the bucket, used for that one command (eulen-backend `OPERATIONS.md`, "The attachment bucket's CORS rule"). Until then a browser upload to a hosted environment is refused by its storage.

**Verified against the real backend** (`e2e/backend/chat.spec.ts`, §13's stack with object storage and the ingestion worker): the first message making its thread and taking its address with no extra history step; a text file uploaded to storage and read to `ready`, a picture's bytes under a text name refused `type_rejected` in words, and the message sent with the file; rename, archive with Undo and restore; a waiting message reworded and withdrawn; an edit's versions, reading the older one at `?branch=` and continuing it; an Idle student's second message refused and put back in the composer.

## 15. Finding conversations and memory (2026-12-09)

Built with `20-chat.md` §15–§17, founder-authorized in advance (2026-12-09 delivery assignment).

- **Backend additions** (eulen-backend, this work's PR): `GET /v1/threads/search?q=&cursor=` (the student's own threads, archived ones included, by title or one visible message holding every word; substring, case-insensitive, Arabic-folded; highlights in UTF-16 units; the list's cursor), `GET /v1/threads?archived=true` (the archived threads, same order and cursor), and `MessageResponse.memories` (the facts an answer drew on, recorded as `messages.memory_ids`, migration 0073, resolved against the panel on each read, to the turn's author only).
- **Where it lives.** The search and archive pages are `src/features/history/`, each route its own chunk, with their own words (`messages.ts`, merged by `HistoryI18n`, as the Library's are), so nothing of them reaches the first signed-in page. The archived thread's banner is loaded only where shown (`ChatScreen.tsx`); memory under an answer is part of the conversation's chunk.
- **A defect found and fixed:** deep research's suggestion under an answer was read from the live turn, which leaves the engine's store once its thread holds the answer, so the suggestion disappeared as soon as the answer was written. The engine now keeps each finished answer's signals (`useAnswerSignals`).
- **Verified against the real backend** (`e2e/backend/history.spec.ts`): a search found by a word in a message, and by an Arabic word typed without its hamza and vowel, marked where it is written; the result opening at its message with focus; nothing matching; archiving, finding the thread in the archive and in search marked "Archived", its banner, and bringing it back, for the backend too; an answer naming the one memory its question touched, with Manage memory, and naming none once that memory is deleted; deep research's suggestion still under its answer after the thread is read again; the search and archive pages in Arabic, right to left; WCAG 2.2 AA with axe on each.

