# Council and tasks: design brief and architecture

- **Status:** written, approved and built on 2026-12-09 under the founders' delivery assignment of that day. The assignment approved in advance every decision this area needs: product, design, architecture and merge (`CLAUDE.md` §2, named once here). Decisions K1–K16 are therefore recorded as founder-authorized in advance.
- **Amended 2026-12-15 (D40):** Council is now a mode of Chat, turned on in the composer like Deep research (`12-design-system.md` D40, `20-chat.md` §19 and §21). Its standalone screens (§5), its rail entry, the thread menu's "Ask Council about this" and the account-stream relay (§7.1–§7.3) are removed; the sections below say where. Tasks are unchanged.
- **Amended 2026-12-18 (K17, founder instruction):** a task the student ended is gone from their tasks: it leaves the list as soon as the list is read again and does not come back on a reload, ending from a task's own page leads back to a list drawn without it and without the count that included it, and the task's address says it is not there. What it found stays: in its conversation, on the Dashboard's findings and in the week's recap (`33-dashboard.md` D20). The list's second part is "Finished" alone. The empty view is the page's own, as every screen's is (`17-character.md` E6).
- **Extends:** `19-workspace-architecture.md` §3, which reserved `/council` and `/council/$sessionId` and named the Dashboard's place for tasks. Also `03-ia-map.md` (addresses), `20-chat.md` (the thread menu, the composer, the run status card), `21-plans-usage-billing-architecture.md` P6 (the comparison's rows) and `27-notifications.md` N4 (rows without a destination).
- **Sources, read for this document:** `eulen-backend` at `9084b04c`:
  - code: `eulen/agent/router.py` (Council and task routes), `schemas.py`, `council.py` (stages, panelist labels, the `council_stage` event, `COUNCIL_READY`), `tasks.py` (create, pause, resume, cancel, each kind's run, every failure, the `AGENT_TASK_RESULT` payload), `scheduling.py` (the recurrence rules and their refusals), `deep_research.py` `_report_origin`, `eulen/accounts/capabilities.py`, `entitlements.py`, `eulen/workspace/models.py` (`ExportSubjectKind.COUNCIL_SESSION`), `eulen/retention/router.py` (a notification's `thread_id`);
  - documents: `EULEN_UX_BLUEPRINT.md` §4.4, §4.6, §4.7, §7.4, §7.6, §11.3; `EULEN_BACKEND_ARCHITECTURE.md` §13, §14.
  - This repository: `src/components/run-status/`, `src/components/composer/`, `src/features/exports/`, `src/features/notifications/`, `src/features/chat/`.

## 1. Why, how, what

- **Why.** Max includes two capabilities the backend has run since launch but the app never showed: **Council**, which answers a hard question by deliberating first, and **tasks**, which keep working while the student is away. A Max student paid for both and could reach neither. The notifications page could only say "your Council session is ready" without leading anywhere.
- **How.**
  - **Council** is a surface of its own (blueprint §4.7: "an independent, top-level surface, not a mode inside Chat"). The student asks; the deliberation unfolds where they can watch it: four independent takes, each take's review of the others, then Eulen's own answer. Seeing the deliberation is the feature (blueprint §7.6), so it is shown, never hidden behind a setting. *Superseded by D40: Council is a mode of Chat, and the deliberation shows in the thread as the Council trail (`20-chat.md` §21).*
  - **Tasks** are a list the student owns. Each task is a standing instruction with a schedule they can read in plain words, a history of every run with its honest outcome, and controls to pause, resume, change or end it at any time (blueprint §7.4's contract). Results land in a conversation, where every answer already lives.
- **What.** Addresses and the rail (§3); the backend contract and the changes it needed (§4); Council (§5); tasks (§6); entry points from Chat, notifications and Plans (§7); states (§8); words (§9); accessibility (§10); decisions (§11); verification (§12).

## 2. People and moments

| Moment | What the student needs |
|---|---|
| A question with no settled answer (an essay's argument, a hard derivation) | to see it weighed from several sides before trusting one answer |
| Reading a conversation that went in circles | to hand that conversation to Council without retyping it |
| Council is thinking (tens of seconds to minutes) | to see real progress, leave, and be told when it is done |
| An exam in three weeks | to set it once and have material arrive ahead of it, without asking again |
| A course page that changes without warning | to be told when it changes, and only then |
| Three research questions for one paper | to hand them off at once and get each back where they can read it |
| A task that stopped working | to learn why, in their own language, and what to do |
| A plan that no longer includes them | to know their tasks are paused, not gone, and their past sessions still readable |

## 3. Addresses and the rail

| Address | What it is | Guard |
|---|---|---|
| `/council` | Since D40, a redirect to `/` (a new chat), where Council is turned on in the composer | signed in |
| `/council/$sessionId` | Since D40, a redirect: reads the session (`GET /v1/council/sessions/{id}`) and goes to `/chat/<thread_id>`; a session with no thread, or one that cannot be read, lands on `/` | signed in |
| `/tasks` | The student's tasks: standing (active and paused) first, then finished | signed in |
| `/tasks/new` | Set up a task. `?type=` preselects the kind (not `kind`, the Library's filter in the shared search); `?thread=` names the conversation its results go to (K11) | signed in |
| `/tasks/$taskId` | One task: what it does, when it runs next, its history, and its controls | signed in; not the student's, absent, or ended (K17) is "not found" in place |
| `/tasks/$taskId/edit` | Change a standing task | signed in; a finished task says it can't be changed; an ended one is "not found" in place (K17) |

- **The rail** (K1): "Tasks" (a list with checks), after Library and before Study groups. It is shown where the plan includes it (`capabilities.agent_tasks`), and also while the account is dormant on a plan that includes it (`dormant` and `tiers[held_tier]`). That way a paused Max student still finds their tasks (blueprint §4.6; backend §14.5: "dormant, not deleted"). On any other plan it is absent, not greyed out, as blueprint §4.6 asks. Council's rail entry was removed by D40; Council is reached from the composer.
- **Tasks has its own surface** (K2). Blueprint §7.4 places tasks on the Dashboard, which is not built. A list of standing work with history and controls is a surface in its own right, and the Dashboard, when it ships, shows widgets that link here (upcoming deadlines, monitoring results).
- **The bar's heading** is the page's: "Tasks".

## 4. Backend contract

| Call | Use |
|---|---|
| `GET /v1/capabilities` | `council`, `agent_tasks`, `dormant`, `held_tier`, `tiers` (the rail, the gates) |
| `POST /v1/council/sessions` `{question, thread_id?, skills}` + `Idempotency-Key` | start; the response is the session. Since D40 the client always sends the thread's `thread_id` (`20-chat.md` §21) |
| `GET /v1/council/sessions?limit=&cursor=` | past sessions, newest first; next page in `X-Next-Cursor`; **not gated**, so a dormant student reads their own. Not used since D40: a session is found in its thread |
| `GET /v1/council/sessions/{id}` | the deliberation: `takes` ordered by stage then position, each `{stage, position, agent_role, content, diagrams}` |
| `POST /v1/council/sessions/{id}/cancel` | Cancel; the session ends `cancelled` once the worker stops |
| `GET /v1/council/sessions/{id}/stream` | the ending (`done`, `stopped`, `error`), resumable. Since D40 it also carries the trail and the answer (`20-chat.md` §21) |
| `GET /v1/events` (`council_stage` `{session_id, stage}`) | a stage finished; read the session again. Retired by D40: the backend no longer sends it, and a member watching reads `council_progress` on the thread's activity stream |
| `PATCH /v1/me/preferences` `council_reasoning_default` | Council's own Thinking (blueprint §7.6) |
| `POST /v1/exports` `{subject_kind: "council_session", subject_id, format}` | the answer as Word or PDF. Removed from the client by D40: the answer is a thread message, exported as a report is when the backend marks it one |
| `GET /v1/capabilities/tasks` | `{max_standing, standing, monitoring_check_credits}` |
| `GET /v1/tasks?status=&limit=&cursor=` | tasks, newest first, filtered by status |
| `GET /v1/tasks/{id}`, `GET /v1/tasks/{id}/runs?limit=&cursor=` | one task; its history, newest first |
| `POST /v1/tasks` + `Idempotency-Key` | create; `thread_id` optional (K11), `run_now` (K10) |
| `PUT /v1/tasks/{id}` | change a standing task |
| `PATCH /v1/tasks/{id}?action=pause\|resume\|cancel` | the controls |
| `GET /v1/skills` | citation styles for a session or a task |

**Refusals.**
- Council's start refuses with the backend's typed codes, worded by the chat's catalog: `not_entitled`, `window_exhausted` (with `reset_at`), `insufficient_credits` (`needed_credits`), `email_unverified`, `provider_unavailable`.
- A task's refusals carry `details.code` (§4.1). The form words each one and places it at the field it concerns.

### 4.1 Backend changes this area made

Made by a subagent under `CLAUDE.md` §1.3 and reviewed by the lead. Each one closes something the app could not do honestly without it.

| # | Change | Why |
|---|---|---|
| B1 | Task refusals carry `details.code` (`task_limit_reached`, `monitoring_url_required`, `monitoring_url_not_public`, `deadline_required`, `recurrence_required`, `recurrence_invalid`, `recurrence_too_dense`, `timezone_invalid`, `local_time_nonexistent`, `no_future_occurrence`, `lead_exceeds_deadline`, `run_now_not_allowed`, `task_not_editable`) | The only reason was English prose. An Arabic student would have read it in English, or a generic error |
| B2 | `TaskResponse` gains `thread_id`, `monitoring_target_url`, `created_at`, `last_run_at` | A task could not say which page it watches or where its results go |
| B3 | `TaskRunResponse` gains `result_message_id`, `research_run_id`, `result_excerpt` and `failure_code` | `result_ref` was a message id, a research run's id or raw text, depending on the kind, and `failure_reason` was English prose |
| B4 | `thread_id` is optional on create: without one, the backend opens a conversation for the task | A task set up from the Tasks page needs a place for its results |
| B5 | `run_now` for a one-time research or preparation task | Parallel research is work handed off now (blueprint §7.4 item 3), and the schedule could only say "later" |
| B6 | `PUT /v1/tasks/{id}` changes a standing task | Blueprint §7.4: "can cancel or edit a standing task at any time"; there was no edit |
| B7 | `GET /v1/capabilities/tasks` | The task limit and a check's most cost were known only after creating a task |
| B8 | Paging and a `status` filter on the task list; paging on run history; `GET /v1/tasks/{id}`; the unstarted next occurrence left out of history | A recurring task's history grows without bound; one task could only be read through the whole list |
| B9 | `CouncilResponse.created_at`; idempotent task creation | A session's date for its page; one task per press |

## 5. Council

> **Superseded by D40 (2026-12-15).** The Council screens below are removed and kept here as the record of what shipped on 2026-12-09. Council is a mode of Chat: it is turned on in the composer (`20-chat.md` §19), and the deliberation shows in the thread as the Council trail, the answer stored as the thread's message (`20-chat.md` §21; `components/CouncilTrail.md`, `PerspectiveRow.md`; `12-design-system.md` D40). `/council` and `/council/$sessionId` now redirect (§3).

### 5.1 `/council`

*Superseded by D40: asking happens in the thread's composer with Council on (`20-chat.md` §19).*

- **The question first.** The Composer, as built, not floating. Its label is "Ask Council", with one primary action, Send. Its controls are Thinking (Council's own level, saved to `council_reasoning_default`, K5) and Skills (one per category). Enter sends; the draft survives a failure, and while offline it stays and sending waits.
- **A conversation to go with it** (K4): opened from a thread's menu, "Ask Council about this" leads to `/council?thread=<id>`, and the composer carries the thread's title as a removable scope chip ("About: Thermo HW 3"). The backend reads that thread's recent messages under its own boundaries, so nothing private crosses into the session.
- **How it works**, one line under the composer: "Four independent takes, each reviewed by the others, then one answer." The why, then the how (`CLAUDE.md` §4.2, narrative surfaces).
- **Past sessions** below, newest first, virtualized, paged as the student scrolls. Each row shows the question (two lines, cut at the end), its state as a badge (Waiting, Thinking, Finished, Stopped, Didn't finish), and the day it was asked. The row is the link.
- **Sending** posts with a fresh `Idempotency-Key` for this draft (kept until it succeeds, so Try again cannot start two), then goes to `/council/$id`. The draft is cleared only after the backend accepts.

### 5.2 `/council/$sessionId`

*Superseded by D40: the deliberation and the answer show in the session's thread (`20-chat.md` §21); this address redirects there.*

In reading order:

1. **The question** as the page's heading (`h2`, under the bar's "Council"), in its own direction, with the day it was asked and, while it runs, the run status card. The card stays once the session ends in front of the student, so its end is said and sounded; a session opened after it ended shows no card (visual QA, 2026-12-09: the card only repeated the question), and Ask again sits with Ask another question at the foot. The card shows real progress only: the last stage that finished ("Step 2 of 3", "Reviewing each take"), from the takes present and the `council_stage` event. It has Cancel while the session waits or runs, plays the working light under D8, and makes its sounds.
2. **Eulen's answer** (the synthesis) under the heading "Answer", drawn by the Answer component (Markdown, code, formulas, the server's diagrams). It carries Copy and Export (Word, PDF; K8). Until the synthesis exists, this section says where things stand ("The answer comes after the takes are reviewed").
3. **How Council got there** (K6): "Independent takes" and "Reviews", each a set of Tabs, one tab per perspective, in the backend's order: "Take 1: Precise", "Take 2: Lateral", "Take 3: Practical", "Take 4: Skeptical". The numbers matter because a review names "Take 2". A tab appears when its row is stored, so the deliberation visibly fills in. A perspective the app has no words for is shown as "Take N" (K7).

**Live.** The `council_stage` event on the account's stream (shared with notifications, §7.3) and the session's own stream's ending each trigger one read of the session. Returning to a visible tab reads it once too. Nothing polls.

**Endings.**
- Finished: the answer is read out once (polite) and the `success` cue plays; it plays `ready` instead if the student is elsewhere, and the notification's toast says so there.
- Stopped: "Stopped", with what had finished kept.
- Didn't finish: "This session didn't finish. Nothing was charged for the part that didn't run.", only where the backend released the hold. A failed session's hold is released (`council.py` docstring), so this is true.
- Ask again copies the question into `/council`'s composer.

## 6. Tasks

### 6.1 The three kinds, in the student's words

| Kind | Name | What it does | Schedules it takes |
|---|---|---|---|
| `recurring_monitoring` | Watch a page | Checks one public page and writes to you only when it changes | every day or chosen weekdays, at a time |
| `deadline_prep` | Prepare for a deadline | Builds study material toward a date: practice questions, a plan, what to cover next | several times ahead of the deadline, from the lead on: 1 week (the default) runs 7, 3 and 1 days before, 3 days runs 3 and 1 days before, and 1 day, 1 hour or at the deadline runs once; a start already passed runs once right away (unless the next run is within half a day), then what is still ahead, and a run that has begun is not repeated; or every day or chosen weekdays until the deadline |
| `parallel_research` | Research a question | Runs deep research and puts the report in a conversation | now (K10); once, at a time; or every day or chosen weekdays |

### 6.2 `/tasks`

- **The count:** "8 of 50 standing tasks", from `GET /v1/capabilities/tasks`. **New task** is the one primary action, and it is disabled at the limit with the reason beside it.
- **Standing** (active and paused) first, then **Finished**, paged. A task the student ended is in neither (K17): the list asks the backend for `active` and `paused`, and for `completed`, and never for `cancelled`, so an ended task is not read back after a reload either. A row shows the instruction (two lines), the kind's icon and name, the schedule in words ("Every Monday and Thursday at 09:00", "Once, 1 day before 12 January at 10:00", "Once, now"), the state (Active, Paused, Finished), and the next run when one is set. A task that has missed runs shows "Couldn't run lately".
- **A row's menu** (⋯, named "More for {instruction}"), at the row's end, beside the link and never inside it: what the task's page offers (§6.4), with the same words, so a task is paused, resumed, changed or ended without opening it. Active: Pause, Change, Open conversation, End task. Paused: Resume in Pause's place. Change is absent for a task handed off to run now (K10). A finished task keeps only Open conversation, and has no menu when it has no conversation. Pause and Resume act at once with the page's toasts ("Task paused", "Task resumed") and the row shows the new state; End task asks first in the page's own confirmation (K13), then the task leaves the list (K17) and focus goes to the standing task that follows it (else the one before it, else New task).
- **Empty:** nothing standing and nothing finished (so also once the last task is ended): the page's own empty view, as every screen's is (`17-character.md` §9, E6): Eulen, ready (`idle`, large), the line and its sentence, then the three kinds, each with one sentence and its own "Set up" link to `/tasks/new?type=…`. On a paused plan (`dormant`) the same view is drawn with Eulen asleep (`sleeping`, as a paused account's Dashboard is) and without the kinds, which that plan cannot start: the plan's own notice above it says so, once. It is not drawn, and "Tasks aren't in your plan" is not said either, while the Finished part could not be read or is being read again: it may be holding tasks.
- **Dormant:** a Banner: "Your plan doesn't include tasks right now. They're paused, not deleted, and pick up where they were when it does." with See plans.

### 6.3 `/tasks/new` and `/tasks/$taskId/edit`

One form for both (K12), in this order:
1. **Kind.** Three radio cards (§6.1), shown on create only, because the kind is fixed afterwards.
2. **Instruction.** A textarea, labelled by kind: "What should I look for on this page?", "What are you preparing for?", "What should I research?".
3. **The page** (Watch only). A URL, with the cost under it: "Each check of a page costs at most {credits}, and a PDF that much for each of its pages read." (the backend charges a PDF per page read, `TaskResponse.check_credits`), or "Checks cost nothing." where the ceiling is 0. Both come from `monitoring_check_credits` (B7).
4. **When.** The kind's choices (§6.1):
   - a recurrence: Every day / On these days (seven checkboxes in the locale's week order) and a time (the Time Picker, `components/TimePicker.md`);
   - a deadline: a date (the Date Picker), a time (the Time Picker) and when to start preparing (a Select), with how many times it will run, on which days, and that each run uses the allowance, said under it before saving;
   - Now or At a time for research.

   The time zone is the account's (`me.timezone`, set by Settings S11), shown as a fact: "Times are in Asia/Amman." The device's zone is used only when the account has none.
5. **Citation style.** A Select per skill category ("None" first), from `GET /v1/skills`.
6. **Results go to.** "A new conversation", or the conversation's title when `?thread=` named one. Fixed afterwards.

The recurrence is built as an RFC 5545 rule the backend proves (`FREQ=DAILY` or `FREQ=WEEKLY;BYDAY=…`, with `BYHOUR`, `BYMINUTE` and `BYSECOND=0`). The client never checks the five-minute floor or DST itself: the backend refuses with a code, and the form says it at the field (§9).

**Saving.**
- Create posts with an `Idempotency-Key` held for the form's life; edit puts. Saving shows on the button.
- On success the page goes to `/tasks/$id` and a toast says "Task set up" or "Changes saved".
- A refusal focuses its field and says why under it. A refusal with no field (the limit, not editable) shows above Save.
- The form keeps everything typed on any failure.

### 6.4 `/tasks/$taskId`

- **Header:** Eulen at the start, small, in the task's state from the task and its newest run (`17-character.md` §9: a run under way `working`, could not run lately or paused by failures `failed`, paused by the student or the plan `sleeping`, finished `completed`, otherwise `idle`), still on arrival and moving only when that state changes while the page is open; then the instruction as the `h1`, the kind, the state badge.
- **Controls:** Pause or Resume (one at a time), Change, Open conversation, and End task. Ending is for good (the backend has no way back), so it asks first in a destructive confirmation (K13) that says the task is removed from the student's tasks and that what it found stays in its conversation; then the student is back at the list, which no longer has it (K17). Everything else acts at once with a toast.
- **Facts** (`components/Facts.md`): the schedule in words (with the deadline and its lead), the next run, or every upcoming run of a preparation that has several (date and time in the account's zone), the page watched (a link, LTR), the citation style, the time zone (LTR), and when it was set up. Each label sits beside its value, and above it where the page has less than 24 rem (the task page stacked them under 30 rem before Facts; the shared width keeps every screen alike).
- **History**, newest first, paged. One row per run, with when it was due and what happened, in words (§9). Each result links to its place: "Read the result" (`/chat/{thread}?at={message}`), "Follow the research" (the conversation) while a launched run works, or the excerpt itself when there is no message. A row shows what the run cost ("Cost 0.4 credits", "No charge") wherever the backend recorded a figure.
- **Empty history:** "Nothing has run yet. The first run is {when}."
- **Paused by failures:** the backend pauses a task after repeated failures and notifies. The page shows a Banner ("I paused this task after it couldn't run three times in a row. Resume it when the page is back.", with the count from `consecutive_failures`) and Resume.

## 7. Entry points and neighbours

### 7.1 From Chat

*Amended by D40: "Ask Council about this" is removed; Council is turned on in the thread's own composer (`20-chat.md` §19). "Make this a task" stands.*

The thread menu, in the header and the rail's rows, gains two items, each only where the plan includes it:
- **Ask Council about this** → `/council?thread=<id>`. *(Removed by D40.)*
- **Make this a task** → `/tasks/new?thread=<id>`, on the student's own conversations only (the backend takes a task's conversation from its creator alone; a shared one a member reads is not offered). The instruction is left for the student to write; inventing one would guess at what they meant (`CLAUDE.md` §4.2, input tolerance).

### 7.2 Notifications (`27-notifications.md` N4, amended)

- `council_ready` leads to the session's thread (`notification.thread_id`), since D40. An older notification without a thread leads to `/council/$sessionId` (`payload.council_session_id`), which redirects to the session's thread, or to `/` when it has none (`27-notifications.md`).
- `agent_task_result` keeps leading to the result's conversation when it has one. When it has none (a degraded run, a pause), it leads to `/tasks/$taskId` (`payload.task_id`), where the reason and Resume are.

### 7.3 The account's stream, shared

*Superseded by D40: the relay `src/lib/api/account-events.ts` is deleted, since nothing listens to it any more. `NotificationsStream` ignores every event that is not a notification; a session's progress reaches its student on the session's own stream and a member watching on the thread's activity stream (`council_progress`; `20-chat.md` §21).*

`GET /v1/events` carries both notifications and Council's stages. It stays one connection per tab, owned by `NotificationsStream`. That stream now hands every event it does not handle itself to a small listener registry (`src/lib/api/account-events.ts`), and the Council page subscribes there. A second connection to the same stream would double the server's work for nothing.

### 7.4 Plans (`21-plans-usage-billing-architecture.md` P6)

The comparison gains two rows now that their surfaces exist: "Council" and "Tasks", read from each plan's `council` and `agent_tasks`.

## 8. States

| Screen | States |
|---|---|
| `/council` (superseded by D40: a redirect; Council's states are `20-chat.md` §21.1) | the composer ready; sending (the button busy); refused (the reason in the composer's block, with its action: See plans, Add credits, Send a new link); offline (the draft kept, sending waits); not in the plan (a StateMessage with See plans, for a direct visit on another plan with no sessions); dormant (past sessions readable, the composer replaced by a Banner and See plans). Past sessions: loading (placeholders), empty ("Your sessions will appear here"), failed (in place, Try again, the reference), loading more |
| `/council/$id` (superseded by D40: a redirect to the session's thread) | loading; not found; queued; running at each stage; cancelling; finished; stopped; didn't finish; failed to read (in place, Try again); a stage event while hidden (read when visible) |
| `/tasks` | loading; empty (the three kinds; asleep and without them on a paused plan); standing and finished; at the limit; paused plan; failed (the page, or the Finished part alone, in place, and read again in place); offline (writes disabled, reads from cache) |
| `/tasks/new`, edit | the form; each field's refusal; saving; saved; not editable; failed with the input kept; offline |
| `/tasks/$id` | loading; not found (absent, another account's, or ended: K17); active; paused by the student; paused by failures; finished; dormant; each control pending and failed; history loading, empty, failed, loading more |

## 9. Words

Every string is in `src/features/tasks/messages.ts`, in English and Arabic, at full parity. They load with their pages, not with the first route (FRONTEND_TECH_STACK.md §8.1). Council's words moved with D40 to the Council trail (`src/components/run-status/council-trail-messages.ts`; `components/CouncilTrail.md`, `PerspectiveRow.md`), which names a perspective as a view ("The precise view"), not a take; the two rules below on Council's words record the removed page. Rules:
- Council is "Council" and "المجلس"; a take is "Take" and "رأي"; a review is "Review" and "مراجعة"; the synthesis is "Answer" and "الإجابة".
- The perspectives:

  | `agent_role` | English | Arabic |
  |---|---|---|
  | `precision` | Precise | الدقيق |
  | `lateral` | Lateral | غير المألوف |
  | `practical` | Practical | العملي |
  | `skeptic` | Skeptical | المتشكك |

- No word names an agent, a panelist, a model or a provider (`CLAUDE.md` §6.1). The takes are Council's; the answer is Eulen's.
- **Run outcomes** (`failure_code`):

  | Code | Words |
  |---|---|
  | `target_lost` | "Couldn't find what this task watches on the page" |
  | `target_removed` | "The page is gone" |
  | `not_attempted` | "The page couldn't be checked this time" |
  | `window_full` | "Skipped: your allowance couldn't cover it then" |
  | `allowance_exhausted` | "Skipped: your allowance for checks was used up" |
  | `schedule_invalid` | "Paused: its schedule can't continue safely. Change it to start again." |
  | `not_entitled` | "Skipped: your plan didn't include tasks then" |
  | `research_not_started` | "The research couldn't start then" |
  | `research_failed` | "The research didn't finish" |
  | `writing_failed` | "Couldn't write the material this time" |
  | `internal_error` | "Something went wrong on my side" |
  | `account_deleted`, `no_thread` | worded likewise |
  | a code the app doesn't know | "This run didn't finish" (K15) |

  A run with no failure and no result reads "Checked, nothing new".
- **Schedules** are whole messages with named placeholders: days through `Intl.ListFormat`, times through `formatTime` with the account's zone, and plurals by rule.
- **Mixed direction:** a URL, a time zone and a question are each isolated (FSI…PDI, or `dir="auto"` on their own element).

## 10. Accessibility

- **Council's page** (superseded by D40; the Council trail's accessibility is in `components/CouncilTrail.md`): the question is the `h1`. "Answer", "Independent takes" and "Reviews" are `h2`. Tabs are Base UI Tabs (arrows, Home, End). The run status card's `output` is read at each step, and nothing else is announced.
- **Lists:** a task's row is a link named by its instruction, with its state and date read after, and its menu after the link, named for the task. Tab moves through them in order, row by row: each row's link and then its menu is a stop, as in every paged list (`components/PagedList.md`: rows hold their own focusable content, and the list adds no stops and no arrow-key movement). Enter follows the link; Enter or Space opens the menu, which the arrow keys then move through.
- **The form:** every control is labelled; the weekday checkboxes are a `fieldset` with a `legend`; an error is tied to its field (`aria-describedby`) and focus moves to the first one; time inputs accept either digit system.
- **End task** is a destructive confirmation with focus on Keep task, the same from the task's page and from its row's menu. A row is a list item holding its link and its menu button as siblings; the menu button is named for its task.
- **Throughout:** the 44 px targets, forced colors, increased contrast and reduced motion, as the components already do.

## 11. Decisions

| # | Question | Decision | Why |
|---|---|---|---|
| K1 | Where Council and Tasks sit in the rail | after Library, before Study groups; shown where the plan includes them or while dormant on a plan that does. Council's entry superseded by D40 (Council is turned on in the composer); Tasks' stands | blueprint §4.6 (absent, not greyed); dormant is "paused, not gone" (§14.5) |
| K2 | Tasks' home | its own surface, `/tasks`; the Dashboard will link to it | the Dashboard is not built, and a list with history and controls is a surface in its own right |
| K3 | Council's landing | the composer above the past sessions, on one page. Superseded by D40: Council is asked from the thread's composer | asking is the primary action; the list is how a session is found again (no other index exists) |
| K4 | A conversation as context | from the thread menu, as a removable scope chip. Superseded by D40: the session belongs to the thread it is asked in | the backend supports it (`thread_id`); retyping a conversation is a chore |
| K5 | Council's Thinking | the composer's Thinking control, writing `council_reasoning_default` | blueprint §7.6: Council's own dial; the start request takes no level, so the saved one is what runs |
| K6 | Showing the deliberation | the answer first, then takes and reviews as Tabs, one per perspective. Superseded by D40: the Council trail in the thread (`20-chat.md` §21) | the answer is what the student came for; the deliberation stays visible (blueprint §7.6) and tabs compare perspectives without a wall of text |
| K7 | Unknown perspective labels | "Take N". Superseded by D40: the Perspective row's own fallback (`components/PerspectiveRow.md`) | inventing a name would claim a meaning the backend did not give |
| K8 | Export | the answer only, Word or PDF. Superseded by D40: the answer is a thread message, exported as a report is when the backend marks it one | the backend exports the synthesis (`COUNCIL_SESSION`, "synthesis only by default") |
| K9 | Council's progress | stage events and the session stream, each one read; no polling. Superseded by D40: the session's stream for its student, the thread's activity stream (`council_progress`) for a member watching; still no polling | real progress only (`CLAUDE.md` §4.2, goal gradient) |
| K10 | "Now" for research and preparation | `run_now` on the backend (B5) | blueprint §7.4 item 3 is work handed off now; a fake near-future time would be a client-side patch |
| K11 | Where results go | the conversation the task came from, or a new one the backend opens | every result is read where answers are read, with sources and exports |
| K12 | Create and edit | one form, the kind and the conversation fixed after create | the backend fixes them (`PUT` takes neither) |
| K13 | Ending a task | a destructive confirmation, which says the task is removed from the student's tasks (K17) | the backend cannot restore a cancelled task; Undo would promise what does not exist (`CLAUDE.md` §4.3) |
| K14 | Schedules offered | every day or chosen weekdays at a time; deadline leads as the backend's presets | covers the blueprint's examples; anything denser is the backend's to refuse, and nothing hourly is offered that would cost credits every hour without the student meaning it |
| K15 | Unknown failure codes | "This run didn't finish", logged | the backend may add one; inventing words would claim a cause |
| K16 | Ending Council early | Cancel on the card while it waits or runs. Since D40, Cancel on the Council trail for its student (`components/CouncilTrail.md`) | the backend settles what ran; the card already does this for Deep research |
| K17 | A task the student ended | gone from their tasks: not in the list (it leaves when the list is read again, and a list arrived at from the task's own page is drawn without it and without the count of standing tasks that included it, until the backend gives the new figure), not after a reload, and its address (`/tasks/$taskId`, `/edit`) says "This task isn't here. It was ended, so it's no longer in your tasks." Ending from the task's page leads back to the list. An answer from the backend that says a task is ended (pausing one that was ended in another tab) is handled as ending it, and said as "Task ended". The backend keeps the record, as the account's export holds it; the app asks for `active`, `paused` and `completed` only, and treats a task read as `cancelled` as not there. The Dashboard's "Coming up" drops it too (the backend lists active tasks only); its findings and the week's recap still name it for what it found, by the founders' decision (`33-dashboard.md` D20): the backend does not filter them by a task's state, and the app must not. Amends §6.2's "Finished and cancelled" and the state "Cancelled" | founder instruction, 2026-12-18: a task left in a "Cancelled" state was clutter that no longer meant anything, and with it the list never reached its empty view. The backend's `status` filter already does the work, so nothing is reimplemented client-side, and no backend change was needed. Removing the record itself (run history, the export) is a larger step, left for the founders. Decided by them: the Dashboard's findings and the recap keep naming an ended task (`33-dashboard.md` D20). A result the backend kept only as an excerpt on a run (no conversation to post it to, or no digest written) is read on the task's page, so ending that task takes it out of the app, and a finding that cannot open a message leads to the ended task's address, which says it isn't there; the export holds it |

## 12. Verification

*Amended by D40: the Council items below (the session page, the rail's Council gate, asking about a conversation, exporting a session) verified the removed screens. Council in the thread is verified as `20-chat.md` §21 and `components/CouncilTrail.md` describe; `e2e/backend/council.spec.ts` now covers Council as a Chat mode and the old addresses.*

- **Unit (Vitest):** schedules to rules and back to words in both languages (DST and the week's first day); refusal codes to fields; run outcomes to words; the stage derived from takes; the rail's gate (entitled, dormant, other plans); notification destinations.
- **Component:** the session page in every state; the form's validation, refusals and focus; the task page's controls and confirmation; the list's row menu in each state of a task, its actions' requests, the list after each, and where focus goes after ending; an ended task (never listed or read back; the empty view once the last is ended, and a paused plan's the same, asleep and without the ways to set up; none beside a Finished part that could not be read, which is read again in place with the standing tasks kept; and, from its own page, back to a list drawn without it and its count) (`TasksScreen.test.tsx`, `TaskScreen.test.tsx`). The row's focus handoff is pinned in real browsers only (`tasks.spec.ts`); jsdom does not tell it from a row that left early.
- **Real backend** (`e2e/backend/council.spec.ts`, `tasks.spec.ts`), in three browsers against `eulen-backend` with these changes, the scripted provider answering Council's and tasks' calls, and the stack's scheduler and scheduled-jobs worker running:
  - ask Council and watch it finish;
  - cancel a session;
  - ask about a conversation;
  - export the answer;
  - create each kind of task, including research now (its report reaches the conversation);
  - pause, resume, change and end a task, from its row (focus goes to the next task, else to New task) and from its page, and see it gone after a reload, with Eulen's empty view when none is left, and the same view asleep on a paused plan (`empty-states.spec.ts`);
  - read a run's outcome;
  - see a refusal worded at its field.
- **`visual-qa`:** both languages and directions, light and dark, more contrast, forced colors, reduced motion and 200% text, at 320 px, 64 rem and 88 rem.

### 12.1 Results (2026-12-09)

- **Unit and component:** the whole suite passed, with tests for schedules, rules and their words in both languages, run outcomes and costs, refusals by field, the rail's gate, a deliberation's stages, the account's events, notifications' destinations, the plans' rows, the task form (validation, the request it sends, a refusal at its field, "Now", a plan that cannot be read) and a session's page (stages arriving, names by number, the answer first, Cancel, not found, failed).
- **Real backend** (`eulen-backend` `feat/council-tasks`, the stack with its scheduler and scheduled worker): eleven tests in each of Chromium, Firefox and WebKit, all passing:
  - Council asked from the rail and deliberated to its answer;
  - a session stopped (it stops once its call under way ends);
  - a conversation sent with a question from the thread's menu;
  - absent on Plus;
  - Arabic, right to left;
  - a page to watch set up on chosen days and read back;
  - a private address refused at its field;
  - a preparation run now, its material reached from the history;
  - pause, resume, change and end;
  - absent on Pro;
  - a degraded task's notification leading to its page.
- **Visual QA** (Chromium, emulated; full-page screenshots, each opened and inspected):
  - Matrix: Council, a session, Tasks, a watched page, a run preparation and the form, at 1440 px (English and Arabic, light), 1024 px (dark, more contrast, forced colors), 390 px (English light, Arabic dark) and 320 px with text at 200% (English and Arabic).
  - Findings fixed:
    - a session opened after it ended repeated its question in the progress card (the card now shows only while it runs or ends in view);
    - a failed read of the plan would have said "not in your plan" (it now says the page could not open, with Try again).
  - Recorded, not changed: at 320 px **with** text at 200%, the task page's buttons are wider than the screen, because the design system's buttons never wrap their labels (D25). This holds on every screen with a row of buttons. WCAG's own combinations pass: 320 px at standard text, and 200% text at the other widths.
  - Not verified here: a real iPhone, and Safari's Adaptive Dark Mode.
