# Information architecture: the application spine

- **Status:** written 2026-12-04 with the application spine, under the founders' instruction to deliver it; **approved by the founders on 2026-12-06**. It covers what the spine builds: the addresses, who may open each, how a student moves between them, and every state each screen has. The product's own screens (chat, Library, the Writer, research) join this map as each is designed, under its own brief.
- **Sources:** `eulen-backend` (sign-in by its self-hosted Supabase Auth, `GET /v1/me`, `PATCH /v1/me/preferences`, the email-verification gate of §6.2), `FRONTEND_TECH_STACK.md` §3.15, §7.2, §8.2, and `CLAUDE.md` §4.

## 1. Addresses

| Address | Who | What it is | Guard |
|---|---|---|---|
| `/` | signed in | A new chat: the composer, ready (`20-chat.md`; W1) | signed out → `/sign-in?next=/` |
| `/chat/$threadId` | signed in | One thread; `?branch=` the version shown, `?source=` a source open beside it, `?at=` the message to open at (where a search found it) (`19-workspace-architecture.md` §5) | signed out → `/sign-in?next=…` |
| `/search` | signed in | Searching conversations: the student's own, archived ones included, by title or by what was said, `?q=` the words (`20-chat.md` §15) | signed out → `/sign-in?next=…` |
| `/archived` | signed in | The archived conversations, to open or bring back (`20-chat.md` §15) | signed out → `/sign-in?next=…` |
| `/settings` | signed in | The profile and picture; the account's email and password; the language; how Eulen answers (thinking, web search, time zone); what Eulen remembers (`#memory`); this browser's appearance and contrast; the way to Plan and usage; sounds and motion; study groups; notifications, in Eulen and by email (`#notifications`); deleting the account (`23-settings-account.md`) | signed out → `/sign-in?next=/settings` |
| `/plans` | signed in | Plans: the paid plans compared, `?interval=` yearly or monthly, and choosing one (`22-plans-brief.md`) | signed out → `/sign-in?next=…` |
| `/plan` | signed in | Plan and usage: the plan and its state, the allowance, extra credits, billing settings, an institution's plan and its fallback card, an activation key (`22-plans-brief.md`) | signed out → `/sign-in?next=/plan` |
| `/billing/return` | signed in | Where the payment pages send the student back, `?outcome=`; replaces itself with the destination (`21-plans-usage-billing-architecture.md` §8.3) | signed out → `/sign-in?next=…`, kept whole |
| `/library` | signed in | The Library: the student's files, saved passages and references, newest first; `?q=` the search, `?kind=` files, passages or references, `?tag=` one tag (`26-library.md`) | signed out → `/sign-in?next=…` |
| `/library/$itemId` | signed in | One item: what it is and holds, Ask about this, Make flashcards, Open, tags, note, rename, remove, the sets made from it (`26-library.md` §4.3, `29-flashcards.md` §4.7); an item that is not the student's, removed or absent says so in place | signed out → `/sign-in?next=…` |
| `/library/import` | signed in | Importing references: Zotero, Mendeley, a file; where a reference manager's sign-in comes back to (`?vendor=&result=&reason=`, read once) | signed out → `/sign-in?next=…` |
| `/read/library/$itemId` | signed in | A Library file in the reader: `?page=` the page (followed as the student reads), `?citation=` a citation's passage shown and highlighted (`34-reader-architecture.md` §3–§4); a file that is not the student's, removed or not a file says so in place | signed out → `/sign-in?next=…` |
| `/read/attachment/$attachmentId` | signed in | A file attached in a conversation, in the reader, with the same parameters; another student's attachment says so in place | signed out → `/sign-in?next=…` |
| `/council` | signed in | A redirect to `/` (a new chat). Council is a mode of Chat, turned on in the composer (`20-chat.md` §19, §21; `12-design-system.md` D40) | signed out → `/sign-in?next=…` |
| `/council/$sessionId` | signed in | A redirect to the session's thread (`/chat/<thread_id>`), where its deliberation and answer are; a session with no thread, or one that cannot be read, goes to `/` (D40) | signed out → `/sign-in?next=…` |
| `/tasks` | signed in | Tasks: standing ones first, then finished; a task the student ended is gone (`30-council-and-tasks.md` §6.2, K17) | signed out → `/sign-in?next=…` |
| `/tasks/new` | signed in | Set up a task; `?type=` the kind, `?thread=` the conversation its results go to (§6.3) | signed out → `/sign-in?next=…` |
| `/tasks/$taskId` | signed in | One task: what it does, when it runs, its history and its controls (§6.4) | signed out → `/sign-in?next=…` |
| `/tasks/$taskId/edit` | signed in | Change a standing task (§6.3) | signed out → `/sign-in?next=…` |
| `/dashboard` | signed in | The Dashboard: what needs the student now (cards due; Max's deadlines and findings), the conversations to pick up, the study days, the week's recap and the allowance; Plus, Pro and Max; Idle and a paused plan are told so in place (`33-dashboard.md`) | signed out → `/sign-in?next=…` |
| `/notifications` | signed in | Notifications: what finished or changed while the student was away (a task's result, Council, the week's recap, a streak, usage, a seat ending), newest first; seen is read (`27-notifications.md`) | signed out → `/sign-in?next=…` |
| `/cards` | signed in | Flashcards: the student's sets of flashcards and quizzes, newest first, with what is due across them (`29-flashcards.md` §4.1) | signed out → `/sign-in?next=…` |
| `/cards/new` | signed in | Making a set from a Library item or an answer, or writing one; `?from=library_item\|message&id=&kind=` names the source (`29-flashcards.md` §4.3) | signed out → `/sign-in?next=…` |
| `/cards/review` | signed in | A session over every due card, interleaved across sets (`29-flashcards.md` §4.4) | signed out → `/sign-in?next=…` |
| `/cards/$setId` | signed in | One set: its schedule, Study, its cards and when each is due, its history, export, delete (`29-flashcards.md` §4.2); a set that is gone says so in place | signed out → `/sign-in?next=…` |
| `/cards/$setId/study` | signed in | A session over one set: `?scope=all` (default), `due`, or `retake&attempt=` (`29-flashcards.md` §4.4) | signed out → `/sign-in?next=…` |
| `/cards/$setId/attempts/$attemptId` | signed in | One past session, card by card, with Retake the missed (`29-flashcards.md` §4.6) | signed out → `/sign-in?next=…` |
| `/institution` | signed in | The institution's page, for its one designated admin: the plan and its term, seats activated, who holds each and their use, an export of the students as a file, and the support address; anyone else is told what it is for, in place (`36-institution.md` §5) | signed out → `/sign-in?next=…` |
| `/activate` | signed in | Use an activation key, filled in when one waits in this browser (`36-institution.md` §6.3). The signed-in guard sends the first signed-in screen here once when a key brought through sign-up or a key link has not yet been offered (I5) | signed out → `/sign-in?next=…` |
| `/key#<key>` | anyone | A key link: the key kept in this browser, the fragment dropped, then `/activate` (signed in) or `/sign-up` (`36-institution.md` §3, I4) | none |
| `/writer` | signed in | The Writer: the student's documents, spreadsheets and slides, most recently edited first; New document, New spreadsheet, New slides (the last two locked, with See plans, where the plan's `writer` is `document`); delete with Undo (`32-writer.md` §4.1, §14) | signed out → `/sign-in?next=…` |
| `/writer/$documentId` | signed in | One document, spreadsheet or deck: its editor (text, grid or slides), saved as it is typed; Ask Eulen (a suggestion reviewed as tracked changes); History; Download; delete with Undo (`32-writer.md` §4.2–§4.6, §14); read-only, with why and See plans, where the plan cannot edit its kind; a document that is gone, or of a kind this app does not know, says so in place | signed out → `/sign-in?next=…` |
| `/sign-in` | signed out | Sign in: Google, Facebook, or email and password | signed in → `next`, or `/` |
| `/sign-up` | signed out | Create an account, the same three ways | signed in → `next`, or `/` |
| `/forgot-password` | signed out | Ask for a link to choose a new password | signed in → `/` |
| `/reset-password` | a recovery session | Choose a new password, after a reset link | none: without the recovery session it says the link no longer works |
| `/verify` | anyone | Where email links land (confirmation, reset, sign-in, an email change): finishes the link once; the link's own `type` names its flow | none |
| `/auth/callback` | anyone | Where Google and Facebook return: finishes the sign-in once | none |
| `/security-check` | the iOS app, in a web view | Runs the security check and hands the app its token; opened in a browser, says where to go instead (`57-ios-security-check.md`) | none |
| any other | anyone | "This page doesn't exist", with the way home | none |

`next` is a path inside the app only: another origin, a protocol-relative address or an auth address is ignored (`src/lib/auth/redirect.ts`, `safeReturnPath`). OAuth keeps it in the tab for the provider's round trip, so the redirect address stays exactly what the sign-in server allows.

## 2. Frames

- **Public frame** (the sign-in steps, not-found): a bar with the mark at its start and the other language, named in itself, at its end; one centered column below. No navigation: each step has one primary action.
- **Signed-in frame:** the workspace (`components/WorkspaceFrame.md`, `20-chat.md` §4): the rail at the inline start (the mark leading to a new chat, New chat, Chat, Dashboard (where the plan includes it; `33-dashboard.md` D1), Search (which leads on to the archived conversations), Library, Writer (on every plan; `31-writer-architecture.md` W1), Flashcards (on every plan, with no count; `29-flashcards.md` §4.7), Tasks (where the plan includes it, or while the account is paused on one that does; `30-council-and-tasks.md` K1), Study groups (for a plan that joins groups, or anyone in one), Notifications (with the count of new ones; `27-notifications.md` §3), Institution (only for its institution's admin, last; `36-institution.md` §3), the conversations, and the account at its foot: its name and address, Plan and usage, Settings, Sign out), a bar heading the content, and the content below; under 64 rem the rail is a sheet opened from the bar. Announcements, when the backend reports one open, in the bottom inline-end corner.
- Both start with "Skip to content". The bar is 3.5rem high in both, as in the boot skeleton (`index.html`), so the swap from the skeleton to the app moves nothing (CLS budget, §8.1 B).

## 3. Moving between them

- **Signing in** (any way) lands on `next`, or home. A reset link lands on "Choose a new password"; saving it lands home with a "Password saved" toast.
- **Signing out** (the account menu) ends the session on this device only and lands on `/sign-in`, without a return address.
- **A session that ends on its own** (another tab signed out, or the server refused to refresh it) leaves every signed-in page at once for `/sign-in?next=<the page>`, so signing in again comes back to it.
- **Another tab signing in** moves a tab waiting on a sign-in step on to its `next`, or home.
- **The language** before sign-in is this device's choice (the bar's switch), or the browser's first preferred language Eulen has. Signed in, it is the account's `preferred_language`, changed in Settings and saved to the account; the device keeps it for the next visit.

## 4. States, screen by screen

| Screen | States |
|---|---|
| Boot | the static skeleton (bar, page ground), announced as "Opening Eulen" in the page's language, until the stored session is read |
| Sign in | idle; a field missing (focus moves to it, the error is under it); submitting ("Signing in", the button busy); refused (the server's reason above the button: wrong email or password, unconfirmed email with "Send a new link", too many attempts, can't connect, the security check failed or didn't load); leaving for Google or Facebook (that button busy, the other waiting); the provider could not be reached |
| Sign up | as sign in, plus a password too weak (the server's rule); an optional activation key, kept in this browser for after the account exists (`36-institution.md` §6.1); success: "Check your email", worded so it stays true for an address that already has an account, with "Send a new link" and "Back to sign in", and, with a key, where it will wait |
| Forgot password | idle; missing address; sending; sent ("If an account uses …"); refused (rate, connection, security check) |
| Reset password | no recovery session: "This link doesn't work anymore" with "Get a new link"; idle; missing; saving; refused (too weak, the same as before, connection) |
| `/verify`, `/auth/callback` | working ("Opening your link", "Signing you in"); finished (moves on); link expired or used; opened in another browser (sign-up: "Your email is confirmed", sign in; reset: open it where it was asked for, or get a new link); an email change half confirmed ("One more step", Open Eulen), or done (Settings, "Your email is changed"); the provider didn't finish; can't connect; anything else |
| The account, before the workspace (`23-settings-account.md` §6) | a new account challenged (`captcha_required`: "One more step", the security check, Continue); one the backend will not make from this connection (`account_restricted`: Try again, Sign out); a deleted account (`account_deleted`: Sign out). Each in the public frame, in the workspace's place |
| New chat, thread | `19-workspace-architecture.md` §10 and `20-chat.md` §9; an unconfirmed email is a banner above the composer with "Send a new link" |
| Search (`/search`) | no words yet (what it finds, with the field focused); searching (placeholder rows); results (the title and the matched line, the words marked, "Archived" where it is, loading more at the end, failed to load more with Try again); nothing matches (try other words); more than eight words (says so, nothing asked); failed (in place, Try again, the reference); offline (a banner) (`20-chat.md` §15) |
| Archived (`/archived`) | loading; the archived conversations, each with Bring back (busy while it runs; the row leaves and focus moves to the next); nothing archived; failed (Try again, the reference); offline (a banner); an archived thread opened says so in a banner, with Bring back for its creator (`20-chat.md` §15) |
| Study groups (`/groups`) | the student's groups with their role and, for an owner, reports to review; New group (Max); loading, failed, empty (invite-only; no plan that joins) (`24-study-groups.md` §4.2) |
| A group (`/groups/$groupId`) | conversations shared through it; members with presence and role; for the owner open invites, reports and the steering setting; rename, delete or leave from the header; paused (plan) and unavailable (gone) states (§4.3) |
| An invite (`/join#<token>` → `/groups/join`) | previewed before it is used; already a member; no longer works; no invite; a plan that doesn't join (§4.5) |
| Settings | `23-settings-account.md` §3, §8: the page's contents and its five chapters (Profile, Eulen, Look and sound, Notifications, Account). The account loading (the chapters keep their places, each part's place held) or failed (said once, in place, with Try again and the reference; the display's part and the way to Plan and usage stay); the profile and picture, and how others see the student; how Eulen answers; Memory (loading, failed, empty, listed, set aside, full, adding, editing, forgetting); the language (saving in the background; if it fails, the language goes back and a toast says why, with "Try again" and the reference); appearance and contrast (this browser, at once); sounds and motion; notifications; the email change and the password change; the way to Plan and usage; deleting the account. A chapter or part named in the address (`#profile`, `#eulen`, `#memory`, `#look`, `#notifications`, `#account`) is brought into view once loaded, its heading focused, and kept there while the page takes shape |
| Plans, Plan and usage, the return | `21-plans-usage-billing-architecture.md` §14 and `22-plans-brief.md` §9 |
| Library, an item, import | `25-library-architecture.md` §14 and `26-library.md` §9 |
| The reader (`/read/…`, and beside a conversation) | `35-reader.md` §8: the file (finding it, not found, still being read, couldn't be read, not a PDF, failed, offline); its bytes arriving with their share; the viewer (opening, a password needed, damaged, failed, ready); a passage (highlighted, its area marked, its page); Find (no text, searching, no matches, n of m); selection's actions; opened where the student left off |
| Flashcards (`/cards` and below) | `28-flashcards-architecture.md` §13 and `29-flashcards.md` §9: the list (loading, empty, failed, offline, more loading or failed, the due card only when something is due), a set (loading, missing, failed, some due or none, history empty or failed, export on its way or failed, delete confirming or failed), making (idle, making, refused, failed, no source), writing (invalid), studying and a past session |
| Writer (`/writer`, `/writer/$documentId`) | `31-writer-architecture.md` §14 and `32-writer.md` §9: the list (loading, empty, failed, offline, more loading or failed); a document (opening, missing, failed, of an unknown kind, read-only on this plan); saving (saved, saving, offline, each refusal, conflict); asking (open, not in the plan, drafting, refused, failed); review (deciding, applying, applied with Undo, rejected, nothing suggested, stale); history (loading, failed, a version's changes, restoring, restored with Undo); download; delete with Undo |
| Council (a mode of Chat since D40; `/council`, `/council/$sessionId` only redirect) | `20-chat.md` §21.1 |
| Tasks (`/tasks`, a task, setting one up, changing one) | `30-council-and-tasks.md` §8: the list (loading, empty with the three kinds, or asleep without them on a paused plan, standing and finished, at the limit, paused plan, failed, offline); the form (each field's refusal, saving, saved, not changeable, failed with the input kept); a task (active, paused, paused after failures, finished, not found: absent, another account's or ended; each control pending and failed, the history's states) |
| Dashboard (`/dashboard`) | `33-dashboard.md` §9: loading, success (only the sections that hold something), partial, empty (a new student's invitation), failed (reference, Try again), offline (never read, or the last reading with its time), not in the plan, paused, over the limit (the allowance's meters), Max with no task (an invitation), a broken streak, long content |
| Notifications (`/notifications`) | loading, ready, loading more, more failed, empty, failed (reference, Try again), offline; a row new or read, a link or text; an arrival on the page announced, elsewhere a toast; the rail's count none, a number or "99+" (`27-notifications.md` §8) |
| Institution (`/institution`) | `36-institution.md` §7: the account loading; not the admin; loading; active, lapsed, ended; no seat activated, some, all; use failed (partial); export preparing, done, failed, offline, refused; failed; offline with and without data |
| Activation key (`/activate`), a key link, sign-up's key | `36-institution.md` §7: empty or filled from a waiting key, "Read as", activating, success, each refusal with its next step, offline, an unknown outcome settled by reading the plan; sign-up's field closed, open, filled from a link, and "Check your email" with a key |
| Not found | one state |
| A screen fails | "Something went wrong" with Reload; after an update made a file disappear, "Eulen was updated" with Reload; never reloads on its own |
| Offline | each action says it can't connect, in place, and keeps what was typed; nothing is lost on the way |

## 5. What this map does not decide

The product's screens and their navigation, the plan and usage surfaces, and onboarding are decided in their own briefs. The signed-in workspace's navigation, addresses and Chat's states are decided in `19-workspace-architecture.md` (approved 2026-12-05); this map took their rows when the Chat screen was built (2026-12-06), so it describes the app as it is.
