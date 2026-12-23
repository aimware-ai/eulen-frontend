# Notifications: design brief and architecture

- **Status:** written, approved and built on 2026-12-09 under the founders' delivery assignment of that day, which approved in advance the product, design and architecture decisions this area needs (`CLAUDE.md` §2: named once, here). Decisions N1–N10 are recorded as founder-authorized in advance.
- **Extends:** `19-workspace-architecture.md` (the workspace, its frame and rail, its providers), `03-ia-map.md` (the addresses), `23-settings-account.md` §3 (the switches that decide which notifications reach the app).
- **Sources, read for this document:** `eulen-backend` at `336285b3`: `eulen/retention/router.py` (the notification routes), `eulen/services/notifications.py` (`listing`, `mark_read`, the `Notifier`), `eulen/services/models.py` (`NotificationCategory`, `NotificationChannel`), `eulen/services/copy.py` (every notification's email words, in both languages), `eulen/chat/router.py` (`GET /v1/events`), `eulen/chat/streaming.py` (`EventKind.NOTIFICATION`), each category's sender (`eulen/retention/jobs.py`, `eulen/agent/tasks.py`, `eulen/agent/deep_research.py`, `eulen/agent/council.py`, `eulen/analytics/jobs.py`, `eulen/billing/seats.py`), `EULEN_BACKEND_ARCHITECTURE.md` §7.5, §17.4. This repository: `src/lib/api/sse.ts`, `src/features/people/presence.tsx` (the long-lived stream pattern), `src/components/rail/`, `src/components/workspace-frame/`, `15-sound.md` §4, `components/Toast.md`.

## 1. Why, how, what

- **Why.** Some of what Eulen does for a student finishes when they are not looking: a scheduled task's result, a Council session, the week's recap, a usage window running low or filling again, a seat about to end. The backend records each one as a durable notification and sends it by email, but until now the app showed none of them: a student who switched email off heard nothing at all, and the Settings switches for the in-app channel had nothing to control (`23-settings-account.md` S10).
- **How.** One place, at its own address, that lists what happened in the student's words, newest first, and leads to where it happened when that place exists. A count in the rail says how many are new. While the app is open, a new one is said once, where the student is, and never again.
- **What.** The address and the rail's entry (§3), the backend contract and the change it needed (§4), what each notification says and where it leads (§5), reading and the count (§6), the live stream (§7), every state (§8), words (§9), accessibility (§10), decisions (§11), verification (§12).

## 2. People and moments

| Moment | What the student needs |
|---|---|
| Back after a day away | to see what finished meanwhile, newest first, and open it in one step |
| Working in a thread when a task finishes | to learn it finished without losing their place, and to go there if they choose |
| A usage window is nearly spent | to know before the block, and where to see the plan |
| A seat through an institution ends in a week | the date, what happens then, and where billing settings are |
| Nothing has happened | a calm page that says so |

## 3. Address and place in the workspace

| Address | What it is | Guard |
|---|---|---|
| `/notifications` | The student's notifications, newest first, paged as they scroll | signed in |

- **The rail:** "Notifications", with a bell, after the surfaces (Chat, Library, Study groups), on every plan: every plan can receive usage-window and billing notices. When some are new, a count badge sits at the row's end ("3", "99+" beyond 99), read with the row's name ("Notifications 3 new notifications": one key, `notifications.newCount`, serves the rail and the narrow bar).
- **The narrow bar:** the rail is a sheet there, so its button carries a dot when some are new, and its description says how many; the count itself is in the sheet's row.
- **The page:** the bar's heading is "Notifications". Above the list, one link: "Choose what you're notified about" to `/settings#notifications`.

## 4. Backend contract

What the app reads and writes (`eulen-backend`, `eulen/retention/router.py`):

| Call | Use |
|---|---|
| `GET /v1/notifications?limit=&cursor=` | one page of the in-app notifications, newest first; the next page's cursor in `X-Next-Cursor` (`services/pagination.py`) |
| `GET /v1/notifications/unread-count` → `{count}` | the badge |
| `POST /v1/notifications/read` `{through}` → `{count, read_at}` | marks read every notification at or before `through`, newest first order; later ones stay unread; returns the unread count left and the one instant it wrote on every row it marked (null when none), which tells the page what this visit marked, loaded or not |
| `GET /v1/events` | the account's notification stream (SSE, `Last-Event-ID`): `notification` events carry `{id, category, payload}` |
| `GET/PATCH /v1/notifications/preferences` | Settings' switches (`23-settings-account.md`); switching a category off in-app keeps it out of the list and the stream |

**A notification** is `{id, category, payload, read_at, created_at, thread_id}`. `payload` holds facts, never sentences (`services/copy.py`): the app writes the words in the interface's language. `thread_id` is the backend's answer to "where did this happen", resolved when the list is read.

**Backend change this area made** (`CLAUDE.md` §1.3, by a subagent, reviewed by the lead): paging by cursor on the list, the unread count, marking read through a point, and `thread_id`. The list had no cursor (a student's notices outlive any fixed page), the count had to be fetched as a whole list, a page that marked each row read would send one request per row, and a task's result named a message but not its thread, so the app could not lead there. All four are additive.

## 5. What each notification says and where it leads

The words mirror the backend's emails (`eulen/services/copy.py`), so a student reads the same thing in both places: a title, and one line under it. Eulen speaks in the first person, the student in the second; no exclamation marks, no feeling about a number (`EULEN_VOICE.md`).

| Category | When | Title / line | Leads to |
|---|---|---|---|
| `agent_task_result`, with a result | a task finished with something new | "Your task has a new result" / "Your task “{task}” has finished and has something for you." | the thread the result is in (`thread_id`) |
| `agent_task_result`, degraded | a run could not finish | "Your task couldn't finish its latest run" / "Your task “{task}” couldn't finish its latest run, so I can't tell you whether anything has changed." | the thread, when there is one; else the task's page (N4 amended) |
| `agent_task_result`, paused | a task paused | "Your task is paused" / "Your task “{task}” is paused, so it won't run again until you resume it." | the task's page (N4 amended) |
| `council_ready` | a Council session finished | "Your Council session is ready" / "Your Council session has finished, and its answer is ready for you to read." | the session's thread (`thread_id`; D40, N4 amended). An older notification without a thread leads to `/council/$sessionId`, which redirects to the session's thread, or to a new chat when it has none |
| `weekly_recap` | a week with something to report | "Your week, summed up" / "Your recap for the week of {date} is ready." | `/dashboard` (N4, amended 2026-12-10) |
| `streak_milestone` | a streak reached a milestone | "{days} days in a row" / "You've studied with me every day for the last {days} days." | `/dashboard` (N4, amended 2026-12-10). The backend neither raises nor lists it on a plan with no Dashboard (founder, 2026-12-23) |
| `study_reminder` | the time the student chose, on a day not studied yet (`23-settings-account.md` S17) | "Time to study" / "This is the study time you asked me to remind you of." and, where any are, "You have {count} cards due for review." | `/cards/review` with cards due; nowhere without |
| `usage_window`, approaching | a pool nearly spent | "You're close to the end of your messages" (or web searches) / the email's line | `/plan` |
| `usage_window`, refilled | a pool full again | "Your messages have refilled" (or web searches) / the email's line | `/plan` |
| `billing` | a seat ends in seven days | "Your seat ends on {date}" / the charge or pause line, with the institution and the price | `/plan` |

A degraded or paused task adds "I've paused it, so it won't run again until you resume it." when the payload says it paused. A name a person typed (a task's, an institution's) keeps its own direction, isolated. Dates are the student's time zone and the interface's calendar and digits; a price is the currency the backend names, in the interface's digits.

**A category the app does not know** (the backend may add one; `FRONTEND_TECH_STACK.md` §4.2 item 4) is left out of the list and logged; marking read still covers it, so the count never sticks on something the student cannot see.

## 6. Reading and the count

- **Seen is read** (N2). Opening the page marks read everything up to the newest it shows (`POST /v1/notifications/read`), in one request. The rows that were new keep a "New" badge for this visit, so the student still sees what was new; the count in the rail goes to zero at once. A notification arriving while the page is open and visible is marked read the same way once it is drawn.
- **Never un-read.** The backend has no unread (reading is a fact about the past), so the app offers none.
- **The count** comes from `GET /v1/notifications/unread-count`, read with the workspace and again whenever the stream says something arrived, the page marks read, or the tab returns. It is the backend's number, never counted from what the app happens to hold.

## 7. Live

- **One stream per signed-in tab**, `GET /v1/events`, kept open by the shared SSE client and resumed with `Last-Event-ID` (`FRONTEND_TECH_STACK.md` §4.2). It loads after the first screen (`src/lib/idle.ts`), so it adds nothing to the first route's first paint. Events other than `notification` are not this area's and are ignored here. (Council's stages came on this stream until D40, which moved them to the session's thread.)
- **On an arrival** the list and the count are read again (the event carries facts, the list the whole row).
- **Said once, where the student is** (N3). Away from the page and with the tab visible, a toast: the notification's title and line, and one action, "Open" to where it leads, or "See notifications" where it leads nowhere yet. Several arriving together are each said, oldest first, with one `ready` cue for the moment (`15-sound.md` §4: a result arriving while the student is in Eulen; §5: one report per moment). On the page, no toast: the row appears at the top, and a polite announcement reads its title, again for a second arrival with the same words. A hidden tab is silent; the count waits for the student's return.
- **Replays are not news.** The stream sends what it holds when a tab connects; anything created before the newest notification this tab already knew is only refreshed, never toasted. The stream opens whether or not the list could be read first; if it could not, the first arrival's read becomes what the tab knows and is not said, since it cannot be told from a replay.
- **What stays in the cache.** Leaving the page keeps only the list's first page, so a long scroll is not read again whole on every arrival or return to the tab.
- **Marking read is tried once** for each newest row while the tab stays visible and online: a refusal is not repeated in a loop, and waits for the tab's return, the connection's, or the next visit.

## 8. States

| Where | States |
|---|---|
| The page | loading (rows held by placeholders); ready; loading more (at the end, "Loading more"); more failed (at the end, Try again); empty ("Nothing yet", with what will appear here and the way to choose what arrives: the page's own empty view, N7); reading on while rows this app cannot say (N5) fill a page and more follow (held places, never a blank page; a failure then is said in place with Try again); failed (`StateMessage`, Try again, the reference); offline (the cached list stays; a line says it can't connect; marking read waits for the connection) |
| A row | new (badge "New", the title in SemiBold) or read; a link where it leads somewhere, plain text otherwise; its time |
| The rail's count | none (no badge); a count; "99+" |
| The stream | connecting, open, reconnecting (silently: the list is the durable record), closed by a refusal (signed out hands over to the session) |
| Marking read | in the background; if it fails, the count stays as the backend says and the next visit tries again; nothing is shown to the student, because nothing they asked for failed |

## 9. Words

| Key | English | Arabic |
|---|---|---|
| Rail and heading | Notifications | الإشعارات |
| The rail's count and the narrow bar's description (`notifications.newCount`) | {count} new notifications | {count} إشعارات جديدة (all six plural forms) |
| Settings link | Choose what you're notified about | اختر ما تريد أن تُشعَر به |
| New | New | جديد |
| Empty | Nothing yet / When a task finishes, your week is summed up, or your plan needs your attention, you'll see it here. | لا شيء بعد / عندما تنتهي مهمة، أو يُلخَّص أسبوعك، أو تحتاج خطتك إلى انتباهك، ستجد ذلك هنا. |
| Failed | We couldn't load your notifications | تعذّر تحميل إشعاراتك |
| Offline | You're offline. This list may not be up to date. | أنت غير متصل. قد لا تكون هذه القائمة محدَّثة. |
| Toast actions | Open / See notifications | فتح / عرض الإشعارات |

The notifications' own words are §5's, both languages taken from `services/copy.py`. "رصيد" for the allowance, as everywhere (`22-plans-brief.md`).

## 10. Accessibility

- The list is a list of articles' worth of rows in one `ul`; each row that leads somewhere is one link whose name is its title, line and time; a row that leads nowhere is text. "New" is a word in a badge, not a color.
- The rail's count is part of the link's name; the narrow bar's dot is decorative and its meaning is in the button's description.
- An arrival on the page is announced politely, once; a toast is announced by the toast stack.
- Targets are 44 px; focus is visible; the page works at 200% text and in forced colors; nothing moves except the toast's own entrance, which follows reduced motion.

## 11. Decisions

Made by the lead on 2026-12-09 under the founders' advance approval of that day.

| # | Question | Decision | Why |
|---|---|---|---|
| N1 | A page or a popover | a page at `/notifications`, entered from the rail | the rail is the workspace's one navigation; a page has an address, works the same in the narrow sheet, and holds a list of any length; a popover over the rail would be a second navigation layer (`CLAUDE.md` §4.2, conventions and parsimony) |
| N2 | When a notification is read | when the page shows it; the "New" badge stays for the visit | the student came to see them; a per-row "mark read" is a chore that changes nothing they care about, and the badge keeps "what was new" visible |
| N3 | Saying an arrival | a toast away from the page, an announcement on it, silence in a hidden tab | one perceivable response where the student is; never twice |
| N4 | Rows without a destination | text, not a link, until their surface ships (the Dashboard). **Amended 2026-12-09 with Council and tasks** (`30-council-and-tasks.md` §7.2): `council_ready` leads to `/council/$sessionId` (since D40, 2026-12-15, to the session's thread, with `/council/$sessionId` kept as a redirect for older notifications); a task's notification without a conversation (degraded, paused) leads to `/tasks/$taskId`. **Amended 2026-12-10 with the Dashboard** (`33-dashboard.md` §5, D15): `weekly_recap` and `streak_milestone` lead to `/dashboard`, and the stream reads the Dashboard again when any notification arrives | a link that leads nowhere is a broken promise; when a surface ships, its rows gain their links in the same change |
| N5 | Unknown categories | left out, logged, covered by marking read | the backend may add one; inventing words for it would claim a meaning |
| N6 | Words | the backend's email words, title and one line | one voice in both places; the backend's are reviewed for honesty and voice |
| N7 | The character on the empty page | Eulen's character, `idle`, large, above "Nothing yet", its sentence and one action, "Choose what you're notified about" (`/settings#notifications`), which replaces the toolbar's link while the page is empty, so no link is left floating over a bare page (amended 2026-12-18, `17-character.md` E6) | the page is quiet by design; the character is still within 5 s and the words carry the state (`17-character.md` §9) |
| N8 | The count | the backend's unread count, "99+" beyond 99 | never counted from what the app holds (`CLAUDE.md` §1.1) |
| N9 | Grouping by day | none; each row shows its own time | notifications are rare (§17.4); groups would outnumber rows |
| N10 | "Mark all as read" | not offered | seen is read (N2); the control would do what opening the page already did |

## 12. Verification

- **Unit** (`src/features/notifications/content.test.ts`): every category's words in both languages (results, degraded, paused, approaching and refilled per pool, billing with and without a charge, the streak's plural forms), destinations, unknown categories, the replay rule and what is news, both catalogs complete; the rail's count read with its name and capped (`src/components/rail/Rail.test.tsx`).
- **Component** (`NotificationsScreen.test.tsx`): loading, empty (Eulen, and the one action that leads to what can be chosen, with no second link above it), failed with its reference, reading on past a page of rows it cannot say (held places, never a blank page; ending in "Nothing yet" or in the first row it can say; a failure said in place with Try again, which shows it is under way while it retries, and asked again with nobody pressing anything when a write to the list wipes the failure it holds), rows read and new, marking read through the newest once and a refusal tried once (not in a loop), "New" kept on a later page's rows this visit marked, a link only where a row leads somewhere. (`NotificationsStream.test.tsx`): a replay unsaid, an arrival said once with its action and one cue, two together said oldest first with one cue, none on the page itself, the stream followed when the first list read failed.
- **Real backend** (`e2e/backend/notifications.spec.ts`, against `e2e/backend-stack`): a notification raised in the backend appears live with a toast and the rail's count, the page lists it, opening the page clears the count, an arrival on the page is not toasted, a task result leads to its thread, Arabic and RTL, and in narrow space the content fills the width and the rail's button carries the notice; in Chromium, Firefox and WebKit. A category switched off in-app is Settings' test (`e2e/backend/settings.spec.ts`).
- **Visual** (`visual-qa`): the page in light, dark and increased contrast, forced colors, reduced motion, 200% text, LTR and RTL, 320 px to wide, and the rail's badge in each.
