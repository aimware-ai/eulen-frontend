# The Dashboard: design brief and architecture

- **Status:** written and built on 2026-12-10 under the founders' instruction to design, build and deliver the Dashboard in this session, which stands in for the brief approval `CLAUDE.md` §4.1 requires (named once, here, as docs 23, 24 and 30 did). Decisions D1–D18 (§11) were lead decisions, approved by the founders 2026-12-14 (D37), the founders keeping Chat as the first screen (D2); the share card (D9) and what tasks report (D18) were put to them and **decided by the founders on 2026-12-10**: the share card is deferred to a surface of its own, and tasks keep reporting every surfaced result. **Composed as a front page on 2026-12-17** at the founders' instruction of that day (raise the page's art direction while keeping Eulen's identity and every function): §6, §7, §9, §10, D18's wording, D19 and §12.2 as they now stand; the composition awaits their review.
- **Inherits:** `01-brief.md` (calm, trustworthy, approachable), `02-direction.md` ("Quiet Editorial": ink on paper, space and hairlines group, one accent), `04-type.md`, `05-layout.md`, `06-color.md` (D30: interface charts drawn by the client), `08-interaction.md`, `09-motion.md`, `15-sound.md`, `17-character.md`, and the component specs in `components/` (Bar Chart, Usage Meter, State message, Disclosure, Banner, Button).
- **Extends:** `19-workspace-architecture.md` §3, which reserved `/dashboard`; `03-ia-map.md`; `20-chat.md` §5.1 (the rail); `21-plans-usage-billing-architecture.md` P6 (the comparison's rows); `27-notifications.md` N4 (rows without a destination); `30-council-and-tasks.md` K2 (tasks' own surface, which the Dashboard links to).
- **Sources, read for this document:** `eulen-backend` at `e83b0848` (main) and the branch `feat/dashboard` (§4.1):
  - code: `eulen/retention/router.py` (`read_dashboard` and its models), `dashboard.py` (the builder, the staleness bound, the tier split), `streak.py` (the definition, the local day, milestones), `recap.py` (facts, phrasing, silence), `jobs.py` (the weekly sweep, the recap's language), `eulen/accounts/entitlements.py` (`DashboardAccess`, `weekly_recap`), `eulen/agent/queries.py` (deadlines, surfaced runs), `eulen/chat/service.py` (`threads_for`, `openable_threads`), `eulen/workspace/cards.py` (`due_queue`);
  - documents: `EULEN_UX_BLUEPRINT.md` §4.4, §9.6–§9.8, §11.1–§11.4, §13.1; `EULEN_BACKEND_ARCHITECTURE.md` §17, §26.2; migration `0061_drop_recap_shareable.py`.
  - This repository: `src/features/billing/` (Plan and usage), `src/features/cards/`, `src/features/tasks/`, `src/features/notifications/`, `src/features/chat/WorkspaceRail.tsx`, `src/components/bar-chart/`, `src/components/usage-meter/`.

## 1. Why, how, what

- **Why.** A Plus, Pro or Max student has things waiting for them that no single screen shows: cards whose review has come due, a task's deadline, what a watched page turned up, the conversation they were in the middle of, and the record of their own studying. Each lives on its own surface, and a student has to remember to visit each one (`CLAUDE.md` §4.2: never make users carry information from one screen to another). The Dashboard is the one place that answers **"what needs me now, and how has my studying been going?"**, from the student's real data only.
- **How.** Three ideas from fields that live or die by what they put in front of people:
  - **Quiet when normal** (the "dark cockpit" of modern flight decks: a light is on only when something needs the crew). A section appears only when it holds something real. No "all caught up" praise, no empty boxes, no zero shown as an achievement.
  - **Only what is actionable, first** (clinical dashboards, where too many signals train people to ignore all of them; The Joint Commission's Sentinel Event Alert 50, 2013, on alarm fatigue). The first thing on the page is what the student can act on: cards due, a deadline, a finding, a conversation to resume. Reflection comes after.
  - **Honest reflection that builds the habit without pressure** (habit research). Missing a day did not materially affect how habits formed in Lally et al. 2010 (*European Journal of Social Psychology* 40(6)); what matters is repetition over weeks. So the page shows **days studied per week** as well as the run of consecutive days, says a broken run as a plain fact ("You last studied on 20 November"), and never asks the student to protect a number.
- **What.** Addresses and the rail (§3); the backend contract and the changes it needed (§4); entry points (§5); the page, section by section (§6); composition (§7); words (§8); states (§9); accessibility (§10); decisions (§11); verification (§12).

## 2. People and moments

| Moment | What the student needs |
|---|---|
| Between classes, with ten minutes | to see what is due and act on it in one step |
| Back after a few days away | to pick up the conversation they were in, without hunting for it |
| A deadline a task is preparing them for | to see it coming, and open the task |
| A watched course page changed | to read what changed, where it was written |
| Monday morning | to read what last week covered, from what actually happened |
| After a gap of a week or more | to see their record plainly, without being scolded |
| Near the end of an allowance | to see it before the next message is refused |
| A brand-new Plus student | to know what the page will hold, and the first step |

## 3. Addresses and the rail

| Address | What it is | Guard |
|---|---|---|
| `/dashboard` | The Dashboard | signed in; on Idle and while a plan is paused, the page says so in place (§9) |

- **The rail** (D1): "Dashboard", with Lucide's `LayoutDashboard`, **right after Chat** and before Search, where the plan's `dashboard` entitlement is `basic` or `full` (`GET /v1/capabilities`). On Idle it is absent, not greyed out (blueprint §4.6). While a plan is paused the backend has no dashboard to give (`entitlements_for` resolves a paused account to Idle), so it is absent then too; a link that still leads there (a notification) gets the paused page (§9).
- **The bar's heading** is "Dashboard". The page has no other `h1`.
- **The first screen after sign-in stays Chat** (W1, D2).

## 4. Backend contract

| Call | Use |
|---|---|
| `GET /v1/dashboard` | everything on the page except the allowance; `not_entitled` on Idle (a paused plan included) |
| `GET /v1/usage` | the allowance, the query Plan and usage reads and every turn's `budget` event replaces (D5) |
| `GET /v1/capabilities` | the rail's entitlement; `dormant` to tell a paused plan from Idle on the refusal |
| `GET /v1/capabilities/tasks` | Max only: whether any task stands (`standing`), so silence about tasks is normal and an invitation is honest (D11) |

`GET /v1/dashboard`'s response, as this app reads it (`src/features/dashboard/api.ts`, parsed with Zod):

| Field | Meaning |
|---|---|
| `access` | `basic` (Plus, Pro) or `full` (Max) |
| `generated_at` | when it was read; said while offline (§9) |
| `streak` | `{days, last_active_day, active_today}`: consecutive local days studied (§17.2) |
| `study_record` | `{longest_streak, study_days, milestones: [{days, reached_on}]}`, over every day the student has studied (BD7); nothing is said of it where the backend does not send it |
| `recent_threads` | up to 5, most recently **active** first: `{id, title, last_activity_at}` (BD1) |
| `activity` | `{today, since, days}`: the student's own date, the window's first day (62 days earlier: room for the week in progress and the eight before it), and every local day in it that was studied (BD3) |
| `cards_due` | cards due now across every set, the number Flashcards' review starts from (BD2) |
| `courses_due` | every course whose filed sets have cards due now, the most due first, `{course, due}`; each `due` is that course's own `GET /v1/card-reviews/due?course_id=` total, and a set filed under no course is in `cards_due` and in no course (BD6) |
| `latest_recap` | `{id, week_start, summary, facts, language}` or null (BD5 adds `language`) |
| `upcoming_exams` | the exam dates the student saved that are still ahead, soonest first, at most five (`46-courses.md` §4.5) |
| `upcoming_deadlines` | Max: deadline tasks whose day is still ahead, soonest first, kept after the preparation has run, and without one for an exam already listed, `{task_id, instruction, due_at, course}`; `course` is the catalogue course the task is filed under, or null (BD6) |
| `monitoring_results` | Max: watched pages' runs that found something in the last 30 days, `{task_id, instruction, finished_at, result_ref, thread_id, message_id}` (BD4 adds the last two) |

A course on the Dashboard is `{id, code, name_en, name_ar}`, both names always set; the page shows the one in the interface's language (`courses/api.ts` `nameIn`). The recap's `facts` may carry `courses`, the catalogue names of the courses the week's conversations were filed under, in the recap's language.

`GET /v1/recaps` (BD7, read when "Earlier weeks" is opened): every recap the student has, latest week first, eight at a time, each in `latest_recap`'s shape.

`GET /v1/course-activity` (read with the page, BD6): the courses the student has worked on, latest first, `{course, last_activity_at}`; `404` for someone Courses are not for (a researcher). Read through the Courses feature's own query (`useActiveCourses`), shared with the Courses page and the course picker, and not asked at all for someone Courses are not for.

The payload's own `usage` and `staleness_bound_seconds` are not read (D5; every widget reads live rows today, `dashboard.py` `STALENESS_BOUND`).

### 4.1 Backend changes this area made

Made by a subagent under `CLAUDE.md` §1.3, reviewed by the lead, on `eulen-backend` branch `feat/dashboard` (aimware-ai/eulen-backend#177); merged 2026-12-10 as `152b69e7`. The real-backend tests are pinned to `eulen-backend` `main` at or after it (`e2e/backend-stack/backend-commit.txt`, the same commit `main` pins: `f1534752` since Institutions and the reader's second step, #179 and #180).

| # | Change | Why |
|---|---|---|
| BD1 | `recent_threads` ordered by `last_activity_at` (then `id`), and each card carries `last_activity_at` | They were ordered by **creation**: a month-old conversation the student was in an hour ago did not appear. The product orders a student's conversations by last activity everywhere else (founder decision, 2026-12-05) |
| BD2 | `cards_due` | Retrieval practice at spaced intervals is the most robust study technique there is (§6.1); what is due is the most actionable thing the student has, and the page should not need a second, heavier request (the due queue) to say how many |
| BD3 | `activity` | The streak alone can only say "0" after one missed day. Days per week needs the days themselves, computed in the student's own time zone, which only the backend knows reliably |
| BD4 | `thread_id`, `message_id` on each finding | A finding could only lead to its task, one step from what it found. Resolved exactly as notifications resolve a task's result (`openable_threads`): null when the message was deleted or the thread can no longer be read |
| BD5 | `recaps.language`, and `language` on the recap | The summary is written in the language the student had when it was made, which can differ from the interface's now. Marking it is WCAG 2.2 SC 3.1.2 (Language of Parts) |
| BD6 | `courses_due`, `upcoming_deadlines[].course`, the recap's `courses`, and `GET /v1/course-activity` (eulen-backend #204, §32.131; founder instruction, 2026-12-22) | Up next says which course each due review is in and which course a deadline prepares for; the page lists the courses the student is working in; the recap names courses as the catalogue names them, not only conversation titles |
| BD7 | `study_record`, `GET /v1/recaps`, the recap's `pages_read`; reading and stopped answers counted by one rule (eulen-backend §32.142; founder instruction, 2026-12-23) | The page can say what the days add up to and open earlier weeks, and a day spent reading counts |

## 5. Entry points and neighbours

- **The rail** (§3).
- **Notifications** (`27-notifications.md` N4, amended): `weekly_recap` and `streak_milestone` now lead to `/dashboard`, where the recap and the streak are. The stream reads the Dashboard again whenever a notification arrives, so a finding or a recap that lands while the page is open appears without a reload.
- **Plans** (doc 21 P6): two rows, "Dashboard" (not included; included; "Included, with your tasks' deadlines and findings" on Max) and "Weekly recap", read from each plan's `dashboard` and `weekly_recap`.
- **Out**: each row leads to its own surface: a conversation (`/chat/$id`), a finding's message (`/chat/$id?at=$message`), a task (`/tasks/$id`), the due review (`/cards/review`), setting up a task (`/tasks/new`), Plan and usage (`/plan`). The Dashboard copies none of them (K2).

## 6. The page, section by section

### 6.1 Up next

Shown only when something in it is real (D3).

- **Cards due** (any plan with a dashboard), when `cards_due > 0`: the page's lead and its one emphasized element, by size and place rather than a box (D19): "12 cards are due for review" at `title-1`, "From your sets, mixed together so you practice telling them apart." (Flashcards' own words) under it, and **Review** (primary, large; named "Review due cards" for assistive technology) to `/cards/review`. Why first: practice testing and distributed practice are the two techniques Dunlosky et al. 2013 (*Psychological Science in the Public Interest* 14(1)) rate of high utility, and "due" here is the student's own forgetting predicted by FSRS (doc 29), not a quota. Where there is more to study than what is due (an exam's cards, cards last missed, a file left open), **Start a study session** (outline, `/cards/review?session=true`, `46-courses.md` §6.1) stands beside Review. With nothing due it leads, as the primary action, under "Have a few minutes?" and "Study what matters most now, in one session."
- **Due in each course** (beside the lead, where cards are due in a course; BD6): each course with cards due, the most due first, as a row with the course's name and "3 cards due", leading to that course's own review (`/cards/review?course=`). The lead keeps the total: a set filed under no course is in it and in no row, so the rows never add up to more than the lead says.
- **Coming up:** each exam the student saved, its course and name with "Jan 14, 2027 · in 9 days", leading to its course (or Courses); then, on Max, each deadline as a row, the task's instruction and "Due in 3 days", or "Data Structures, due in 3 days" where the task is filed under a course (BD6), leading to the task.
- **Found by your tasks** (Max): each run of a task that delivered something in the last 30 days (the backend's `monitoring_results`, which despite the name holds any task whose run surfaced a result: a changed page, preparation material, a research report; D18), as a row with the instruction and "Found yesterday", leading to the message it was written as, or to the task when that cannot be opened (D12). A task's state does not matter: a finding of a task the student ended is listed like any other (D20).
- **A Max student with no standing task** (blueprint §9.8): "Hand off work that keeps going", one sentence on what a task does and where its results go, and **Set up a task**. A Max student whose tasks stand but have nothing coming up gets nothing here: their tasks are quiet, which is normal.

### 6.2 Pick up where you left off

Up to five conversations, most recently active first (BD1): the title (or "Untitled", cut at three lines), and "Last active 2 hours ago". Each is one link under a hairline; where the page has room they stand side by side, one column each, in the order of reading. The rail lists the same conversations; on a phone the rail is a sheet away, and here they sit under what is due.

### 6.2.1 Courses you're working in

The courses the student's own work names, the most recently worked on first (BD6): a conversation filed under one, a file added to it, a set made in it or one of its sets reviewed. Worked out from that activity alone; there is nothing to enrol in. At most six, each a link under a hairline, side by side where there is room as the conversations are, with the course's name and "Last worked on 2 hours ago", leading to the course's page (`/courses/$courseId`, `46-courses.md`). The Courses page holds the whole list and the study plan.

Absent, not empty (D3): before the student has worked in a course, for someone Courses are not for (never asked), while it loads and if it cannot be read. The rest of the page stands without it.

### 6.3 Your study days: the streak

- A run that includes today: "4 days in a row", "Including today."
- A run through yesterday: "4 days in a row", "Through yesterday." Not "keep it going": today is the student's to spend (D6).
- No run, but a past: "You last studied on 20 November." No "0 days".
- Always, under it: "A day counts when you get an answer to a message, review flashcards or read three pages of your files." (§17.2's definition, so the number can be checked).
- Under that, what the days add up to (D24): the longest run and the days studied in all, then a Disclosure, **Milestones you've reached**, with the day each was first reached.

### 6.4 Your study days: the weeks

A Bar Chart (D30), "Days you studied, by week": the last 8 weeks, each bar the number of days studied in it out of 7 (`limit` 7), the week in progress last and named "This week, so far". Weeks run Monday to Sunday in both languages, as the recap's do (D22). The summary is "Days in these 8 weeks". Under each bar, its first day in numbers ("11/22", "٢٢/١١"), so eight fit a phone's width (Arabic has no short month names); each bar is reachable by keyboard and read by its full name, "Week of 22 November: 3". Days, not messages (D7). With no study day in the 8 weeks, the chart is left out rather than drawn as eight zeros.

### 6.5 Your week

The latest recap: its dates ("30 November – 6 December"), then the summary paragraph, in its own language and direction (BD5), set in the reading role (`reading-body`, `04-type.md` §2.2) at the reading measure, as Eulen's writing is wherever it is read. Under it, a Disclosure, **What this recap is drawn from**, holds the facts it was phrased from (§17.3: "everything in it actually happened"), in the interface's words and digits: days studied ("4 of 7"), messages answered, the run at the week's end (only when there was one), topics, what tasks found (Max), milestones. A student who has studied but has no recap yet reads when it comes: "At the start of each week, a recap of the week before appears here, for any week you studied in." A recap whose facts this app cannot read still shows its summary, without them.

**Share this week** opens the week as a picture (D25): its dates, days studied, the run, messages, flashcards, pages and milestones, by the facts' own names, and "Eulen". It is shown before anything is done with it; **Save image** saves it, and **Share** hands it to the device's own share sheet where there is one. It is drawn on the device and nothing is uploaded.

**Earlier weeks**, a Disclosure under the recap, opens every earlier recap in full, each with its own facts and picture, "Show more" for the next eight (D23).

### 6.6 Allowance

The same meters, words and figures as Plan and usage (`AllowanceMeters`, shared, D5): Messages and Web searches, each with its last 5 hours and last 5 days, and the backend's own judgment of "near". **Plan and usage** leads to the rest.

### 6.7 A new student

A Plus student who has done nothing yet sees one invitation in place of the sections: "Your studying, in one place", what will fill the page and when, and **Start a conversation** (primary, to `/`), with Eulen's character, `idle` (17-character.md). Their allowance is still shown, since it is real (D4).

### 6.8 Live

Read on arrival, again when the tab returns (TanStack Query's focus refetch), and when a notification arrives. Not polled: nothing on it changes between those moments except time.

## 7. Composition

The page reads as the front page of the student's studies (D19), in the language Settings' chapters set for a composed page (`23-settings-account.md` §3.2): structure from space and hairlines, nothing boxed or raised, no colour the rest of the workspace does not use.

- **The frame:** one column centered, up to 72 rem, `--space-8` above and `--space-16` below (a composed page, `05-layout.md` §10). Every layout below is decided by the space it has (container queries), never the device; the document order is the reading order at every width (WCAG 1.3.2), and RTL mirrors every column.
- **The head:** the student's own day, from the backend's `activity.today` (the day the streak and the weeks count by), its weekday in ink and the date after it in the secondary colour, one `time` for assistive technology: "Thursday, December 17", «الخميس، ١٧ ديسمبر». It sits `--space-4` above the first band.
- **The bands,** `--space-12` apart, in the order of §6: Up next; Pick up where you left off; Your study days; then Your week beside Allowance. Each opens with a hairline across the band whose first 3 rem are in ink (as a Settings chapter's rule in narrow space) and its name, an `h2` at `subhead`, semibold, in ink: small, because what the band holds leads, not its name.
- **Up next:** the lead (Cards due, §6.1) at the reading start; Coming up, Found by your tasks and the invitation beside it (7 : 5) where the band is 56 rem or wider, under it otherwise, in columns of their own where there is room for two (24 rem each). Either alone takes the band's width. The groups' names are `h3` at `subhead` in the secondary colour; the invitation's is a `title-3`, as it is an invitation rather than a list's name.
- **Pick up where you left off:** the conversations side by side, each in a column at least 12.5 rem wide (five across at the page's widest, down the page on a phone), each under its own hairline.
- **Your study days:** the run of days (`title-2`) and how a day counts beside the weeks, which take two thirds of the band from 48 rem: how often is read before how long a run (D7). Under 48 rem, one above the other.
- **Your week and Allowance:** side by side (7 : 5) from 56 rem, one above the other below it. One alone (a new student's allowance) takes the band's width, where its two meters stand side by side at their own measure (28 rem each).
- **Entries** (conversations, deadlines, findings): one link each, under a hairline, the title at `headline` (cut at two lines, three in a column) and its time at `footnote`; at least 44 px tall. The words keep the hairline's edge; the link's padding hangs outside it, where the sliding highlight is drawn.
- Tokens only (`dashboard.css`): `--space-*`, `--type-*`, `--weight-*`, `--color-*`, `--radius-menu-item`, `--corner-shape`, `--target-min`, `--reading-measure`.
- **Motion:** the sliding highlight (`09-motion.md` §4.10) over each set of entries, as over the rail's conversations; nothing else of the page's own. The Bar Chart's bars ease to their values and the summary rolls, under reduced motion as the component already does; the Disclosure opens on `motion.resize`.
- **Sound:** the components' own (a link's `navigate`, the Disclosure's `toggle`). The page plays nothing on arrival.

## 8. Words

Every string is in `src/features/dashboard/messages.ts` (the allowance's in `src/features/billing/allowance-messages.ts`, shared with Plan and usage), in English and Arabic at full parity; they load with the page, not the first route. "Dashboard" is "لوحة المتابعة". Dates are the interface's calendar and digits (Arabic-Indic in Arabic); relative times use `Intl.RelativeTimeFormat` in the account's time zone; plurals by CLDR rule. A title, an instruction, a topic and a summary each resolve their own direction (`dir="auto"`).

| Where | English | Arabic |
|---|---|---|
| Rail, bar | Dashboard | لوحة المتابعة |
| Loading | Loading your dashboard | جارٍ تحميل لوحة المتابعة |
| Failed | Your dashboard couldn't load. / Try again | تعذّر تحميل لوحة المتابعة. / حاول مرة أخرى |
| Offline, nothing read | You're offline. Your dashboard will load when you're back online. | أنت غير متصل بالإنترنت. ستُحمَّل لوحة المتابعة عند عودة الاتصال. |
| Offline, read before | You're offline. This is how things stood at {time}. | أنت غير متصل بالإنترنت. هذا ما كانت عليه الأمور في {time}. |
| Idle | The Dashboard isn't in your plan / It brings together what's due for review, the conversations to pick up, the days you've studied and a recap of each week. See which plans include it. / See plans | لوحة المتابعة ليست ضمن خطتك / تجمع لك ما حان وقت مراجعته، والمحادثات التي تتابعها، والأيام التي درست فيها، وملخّصًا لكل أسبوع. اطّلع على الخطط التي تشملها. / عرض الخطط |
| Paused | Your Dashboard is paused with your plan / Nothing in it is lost. Your days and recaps are here again when your plan resumes. / Plan and usage | لوحة المتابعة متوقفة مؤقتًا مع خطتك / لن يضيع منها شيء. تعود أيامك وملخّصاتك عند استئناف خطتك. / الخطة والاستخدام |
| New student | Your studying, in one place / Ask your first question and this fills in: the conversations to pick up, the days you've studied and, at the start of each week, a recap of the one before. / Start a conversation | دراستك في مكان واحد / اطرح سؤالك الأول وستمتلئ هذه الصفحة: … / ابدأ محادثة |
| Up next | Up next | التالي |
| Cards due | {count} cards are due for review / From your sets, mixed together so you practice telling them apart. / Review | {count} بطاقة مستحقة للمراجعة (six plural forms) / من مجموعاتك، ممزوجة معًا لتتدرّب على التمييز بينها. / راجِع |
| A study session | Have a few minutes? / Study what matters most now, in one session. / Start a study session | لديك بضع دقائق؟ / ادرس الأهم الآن في جلسة واحدة. / ابدأ جلسة دراسة |
| Exams | {course}: {exam} / {day} · {away} | {course}: {exam} / {day} · {away} |
| Deadlines | Coming up / Due {when} / {course}, due {when} | قريبًا / الموعد {when} / {course}، الموعد {when} |
| Due in each course | Due in each course / {count} cards due (plural) | المستحق في كل مقرر / {count} بطاقة مستحقة (six forms) |
| Courses | Courses you’re working in / Last worked on {when} | مقرراتك الحالية / آخر عمل {when} |
| Findings | Found by your tasks / Found {when} | ما وجدته مهامك / وُجد {when} |
| No task (Max) | Hand off work that keeps going / A task watches a page, prepares you for a deadline or researches a question, and puts what it finds in a conversation. What's coming up and what it finds show here. / Set up a task | سلّم عملًا يستمر من تلقاء نفسه / … / أنشئ مهمة |
| Conversations | Pick up where you left off / Last active {when} / Untitled | تابِع من حيث توقفت / آخر نشاط {when} / بلا عنوان |
| Streak | Your study days / {days} days in a row / Including today. / Through yesterday. / You last studied on {date}. / A day counts when you get an answer to a message, review flashcards or read three pages of your files. | أيام دراستك / {days} يوم على التوالي (six forms, as the streak notification) / بما في ذلك اليوم. / حتى يوم أمس. / آخر يوم درست فيه: {date}. / يُحتسب اليوم عندما تحصل على إجابة عن رسالة، أو تراجع بطاقات تعليمية، أو تقرأ ثلاث صفحات من ملفاتك. |
| Record | Longest run / Days studied in all / Milestones you've reached | أطول أيام متتالية / مجموع أيام الدراسة / الإنجازات التي بلغتها |
| Weeks | Days you studied, by week / Days in these 8 weeks / Week of {date} / This week, so far | الأيام التي درست فيها، أسبوعًا بأسبوع / الأيام خلال هذه الأسابيع الثمانية / أسبوع {date} / هذا الأسبوع حتى الآن |
| Recap | Your week / What this recap is drawn from / Days studied, {days} of {total} / Messages answered / Flashcards reviewed / Pages read / In a row at the week's end / Topics / Found by your tasks / Milestones | أسبوعك / ما بُني عليه هذا الملخّص / أيام الدراسة، {days} من {total} / الرسائل التي أُجيب عنها / البطاقات التي راجعتها / الصفحات التي قرأتها / على التوالي في نهاية الأسبوع / الموضوعات / ما وجدته مهامك / الإنجازات |
| Earlier weeks | Earlier weeks / Loading earlier weeks / No earlier recaps yet. / Earlier weeks couldn't load. / Show more | أسابيع سابقة / جارٍ تحميل الأسابيع السابقة / لا ملخّصات سابقة بعد. / تعذّر تحميل الأسابيع السابقة. / عرض المزيد |
| Sharing | Share this week / Share your week / A picture of your week in numbers. Your conversations, your courses and the recap's words aren't on it. / My study week / Save image / Share / I couldn't make the picture. Close this and try again. / I couldn't share the picture. You can save it instead. | شارك هذا الأسبوع / شارك أسبوعك / صورة لأسبوعك بالأرقام. لا تظهر فيها محادثاتك ولا مقرراتك ولا نص الملخّص. / أسبوعي الدراسي / حفظ الصورة / مشاركة / لم أتمكن من إنشاء الصورة. أغلق هذه النافذة وحاول مرة أخرى. / لم أتمكن من مشاركة الصورة. يمكنك حفظها بدلًا من ذلك. |
| No recap yet | At the start of each week, a recap of the week before appears here, for any week you studied in. | في بداية كل أسبوع يظهر هنا ملخّص للأسبوع الذي قبله، لكل أسبوع درست فيه. |
| Allowance | Allowance / Messages / Web searches / Last 5 hours / Last 5 days / Plan and usage / Your allowance couldn't load. | الرصيد / الرسائل / عمليات البحث على الويب / آخر ٥ ساعات / آخر ٥ أيام / الخطة والاستخدام / تعذّر تحميل رصيدك. |
| Plans rows | Dashboard: Not included / Included / Included, with your tasks' deadlines and findings; Weekly recap: Included / Not included | لوحة المتابعة: غير مشمول / مشمول / مشمول، مع مواعيد مهامك وما تجده؛ الملخّص الأسبوعي |

Copy constraints (`CLAUDE.md` §6): nothing names a model, a provider or how a recap is written; nothing addresses a group of people; nothing invents urgency, praise or progress. The recap's paragraph is the backend's, phrased under its own instruction ("do not congratulate or encourage", `recap.py`).

## 9. States

| State | What shows |
|---|---|
| Loading | placeholders in the bands' places, under their rules (§7), `aria-busy`, "Loading your dashboard" said once |
| Success | the sections that hold something (§6) |
| Partial | any section without data is absent; the allowance has its own loading and failure in place |
| Empty (new student) | the invitation (§6.7) and the allowance |
| Failed | a State message in place with Try again and the reference (`12-design-system.md` D9) |
| Offline, never read | "You're offline…" (unavailable, no Try again: it loads when the connection returns) |
| Offline, read before | the page as it was, under a warning Banner with the time it was read |
| Idle (`not_entitled`) | "The Dashboard isn't in your plan", See plans |
| Paused (`not_entitled`, `dormant`) | "Your Dashboard is paused with your plan", Plan and usage |
| Over the limit | the allowance's meters in their warning state, as on Plan and usage |
| Max, no task | the invitation in Up next (§6.1) |
| Broken streak | the last day studied (§6.3) |
| Long content | titles and instructions cut at two lines (a conversation's column, three) with the full text in the link's name; the page scrolls |

## 10. Accessibility

- **Structure:** the bar's `h1`, then the day as one `time` with its `datetime`, an `h2` per section, `h3` for the groups in Up next. Lists are lists; each entry is one link whose name is its title and its time.
- **Keyboard:** every entry, button and the Disclosure in reading order; the sliding highlight follows keyboard focus among a set's entries, with the focus ring on the entry; the Bar Chart's bars by arrow keys, each read with its week and value (the component's contract).
- **Forced colors:** the rules in `CanvasText`; the highlight gives way to an outline under the pointer and `Highlight` for focus, as Settings' contents do.
- **Meaning never by color alone:** cards due is words and a button; "near" in the allowance is the meter's words.
- **The picture:** one image whose name is every word on it; each week is an article named by its dates, so its own "Share this week" and facts are told apart.
- **Language of parts:** the recap's `lang` (BD5); every name a person or Eulen wrote resolves its own direction.
- **Throughout:** 44 px targets, visible focus, forced colors, increased contrast, reduced motion and 200% text, as the components already do.

## 11. Decisions

| # | Question | Decision | Why |
|---|---|---|---|
| D1 | Where the Dashboard sits in the rail, and for whom | right after Chat; shown where `dashboard` is `basic` or `full`; absent on Idle and while paused | an overview belongs near the start (serial position, `CLAUDE.md` §4.2); absent, not greyed (blueprint §4.6); a paused account has no dashboard on the backend |
| D2 | The first screen after sign-in | **Chat stays** (W1) | the most frequent task is asking, and the composer is the shortest path to it (Fitts, Hick); for a new student a dashboard would open on an invitation that leads back to Chat; the recap and streak notifications lead to the Dashboard for the moments it is the right place. Changing W1 would be a founder decision; nothing found argues for asking |
| D3 | Sections with nothing in them | absent, never empty, never praised | the dark cockpit; alarm fatigue; blueprint §4.4 and §17.1 already forbid filling space |
| D4 | A new student | one invitation in place of the sections, the allowance kept | blueprint §9.8: invite, don't say "no data"; the allowance is real |
| D5 | Where the allowance comes from | `GET /v1/usage` and the shared `AllowanceMeters` and words, not the dashboard payload's `usage` | one source and one drawing, so the Dashboard and Plan and usage can never disagree; the payload's `usage` lacks the backend's `near` judgment, and every turn's `budget` event updates `/v1/usage`'s query live |
| D6 | How the streak is said | the run as a fact, "Through yesterday" when today has not counted yet; a broken run as the last day studied; never a zero, never "don't lose it" | `CLAUDE.md` §6.3; blueprint §9.7: stated plainly if the student looks, never pushed as a loss |
| D7 | The chart | days studied per week for 8 weeks, against 7, Monday to Sunday (D22); hidden when all zero | Lally et al. 2010: a missed day did not derail habit formation, so the measure is frequency over weeks, not an unbroken run; days, not messages, so volume is never the goal |
| D8 | The recap's facts | behind a Disclosure under the summary | the summary is what the student came for; the facts make it checkable one step away (§17.3) |
| D9 | The share card (blueprint §11.4) | **built 2026-12-23 at the founder's instruction (D25)**; until then not built and deferred to a surface of its own (founder decision, 2026-12-10) | evidence: the blueprint makes sharing "purely optional", "never the point of the feature", and the recap itself is complete without it; the backend dropped `shareable` (migration 0061) and offers nothing to render or host a card. A card is an image the client must draw (Arabic shaping in Rubik on a canvas, both directions), and its content includes conversation titles that can be private, so it needs its own design for what it may show. Building it well is a surface of its own; building it quickly would risk disclosure (`CLAUDE.md` §6, §7.4) |
| D10 | Cards due on the Dashboard | yes, first, the page's one emphasized action (BD2) | the most actionable item a student has, backed by the strongest evidence in learning science; Flashcards' own rail entry carries no count (F1), so this is where "due" is said outside its surface, on a page the student came to |
| D11 | Max with no task | an invitation (blueprint §9.8); with tasks standing and nothing coming up, nothing | silence is normal for a standing task (blueprint §7.4); only "no task at all" warrants words |
| D12 | Where a finding leads | its message (`/chat/$id?at=$message`) when the student may open it, else its task | the finding itself is what they want; the task page has the reason and controls when the message is gone (as notifications do, N4) |
| D13 | Order | actionable (Up next, conversations) first; reflection (study days, recap) after; allowance last | clinical dashboards: action before history; the end of the page is also a strong position for the allowance (serial position) |
| D14 | Freshness | read on arrival, on focus and when a notification arrives; no polling; while offline, the last reading with its time | real data only; "as of" only when it is not now (§17.1's published bound is met by live reads) |
| D15 | Notifications without a destination | the recap and the streak lead to `/dashboard` | N4: a row gains its link when its surface ships |
| D16 | Plans comparison | "Dashboard" (three values) and "Weekly recap" rows | P6: a row appears when its surface ships; "full" is said as what it adds, so a student can picture it |
| D17 | Idle versus paused | two different pages | a paused student has lost nothing; Idle has never had it (blueprint §10.5) |
| D18 | `monitoring_results` holds every task's surfaced result, not only watched pages (found by the backend subagent: `agent.queries.monitored_results` and the recap's task findings filter on `surfaced`, not on kind) | the Dashboard says "Found by your tasks", true for every kind (its rows' neutral icon went with every row icon in D19); the backend is unchanged. **Founder decision, 2026-12-10:** the recap and the Dashboard keep including every task's surfaced result (preparation material and research reports too); the documents that name recurring monitoring only are corrected to match | the words must match what the list holds; narrowing the backend changes what the weekly recap reports, a product decision |
| D19 | How the page is composed (founder instruction, 2026-12-17: art direction at an award-winning standard, with Eulen's identity and every function kept) | a front page (§7): the student's day at its head; bands opened by a hairline whose start is in ink and a small name; cards due as the lead by size and place instead of a box; the conversations side by side; the weeks given two thirds of their band; the recap in the reading role beside the allowance; no icon on the rows; the sliding highlight over each set of entries | hierarchy from scale, space and rules, in the language Settings' chapters set, so the workspace reads as one book; what a band holds leads and its name recedes; giving the weeks the room keeps how often ahead of how long a run (D7); the highlight is the standard for a set of options (D31), and the rail already applies it to the same conversations; the row icons repeated what each group's name says. Nothing new in colour, motion, sound or character (`02-direction.md` §6, `17-character.md` §9) |
| D20 | What an ended task found (founder instruction, 2026-12-18) | the Dashboard's "Found by your tasks" and the week's recap keep an ended task's findings: nothing filters them by the task's state, not the page and not `eulen-backend`'s `monitored_results` and `surfaced_instructions`, which have no status predicate. An ended task is gone from the Tasks list, its own address and the Dashboard's "Coming up" (`30-council-and-tasks.md` K17), not from what it found. A finding whose message cannot be opened still leads to the task (D12), which for an ended task says it isn't there | the founders' instruction, once the options were put to them (hide the findings from both surfaces, from the Dashboard's list only, or leave them): keep them visible in both, and do not filter or hide them based on task state. K17 removes the task, not what it found. Pinned against the real backend in `dashboard.spec.ts` |
| D21 | Courses on the Dashboard (founder instruction, 2026-12-22) | Up next names the course of each due review (a group beside the lead) and of each deadline; "Courses you're working in" follows the conversations; the recap's facts gain Courses. The course page and the Courses list are `46-courses.md`'s, linked to and not copied (K2). Exam dates came with their own change (eulen-backend #205, frontend #125), so the page carries one countdown, not two | the instruction's items 7, 11 and 13 and the Dashboard half of 5; the course is what a student studies in, so naming it turns "6 cards due" into where to start; worked-in courses from activity alone keep the page honest (nothing listed that the student did not do). Exam dates are free on every plan (`46-courses.md` CR11) |
| D22 | One week for the chart and the recap (founder instruction, 2026-12-23) | Monday to Sunday, in both languages; calendars keep the interface's own first day | the chart and "Your week" stood side by side and could give one week two numbers; the recap's week is the backend's and is stored, so the chart follows it |
| D23 | Earlier recaps (founder instruction, 2026-12-23) | a Disclosure under the latest, read when opened | a page of its own would be an address for something looked at rarely; nothing is asked of the backend until the student wants it |
| D24 | The record (founder instruction, 2026-12-23) | the longest run and the days in all as two plain facts, milestones one step away | days in all can only grow, so a missed day takes nothing away; no badge, praise or target (`CLAUDE.md` §6.3) |
| D25 | What the picture may hold (founder instruction, 2026-12-23: never expose private conversation titles or content) | dates and counts only (`recap-card.ts` `CardFacts`); never the summary, topics, courses or task results; drawn on the device | a recap's topics **are** conversation titles and its paragraph is written from them, so the drawing is never handed either; a hosted card would have an address that outlives the wish to share it |

## 12. Verification

- **Unit and component (Vitest):** weeks from study days, Monday to Sunday; the picture's words, that no title, course, task or summary is ever drawn, and both directions; earlier weeks, their paging and failure; the window's edges, a day counted once, unreadable dates; every state of the page (Plus, Max with each section, Max with and without tasks, a broken streak, a run through yesterday, no study in 8 weeks, a new student, no recap yet, Idle, paused, failed with Try again, loading, Arabic with its digits and an English recap marked English); the catalogs' parity, placeholders and plural forms; the rail's entry (order, current page, Idle, paused, Arabic); notifications' new destinations; the plans' new rows.
- **Real backend** (`e2e/backend/dashboard.spec.ts`), in Chromium, Firefox and WebKit, against `eulen-backend` `main` at or after `152b69e7` (#177 merged; now `f1534752`): a Plus student's dashboard after real turns (conversations by last activity, the streak, the weeks), cards due leading to the review, a recap produced by the backend's own weekly job and its facts, Max's deadlines and an invitation, Idle's refusal, Arabic right to left, and axe on each. The recap's test runs on a device that asks for reduced motion and checks that nothing in the page moves once the facts are open (only fades and color changes, `09-motion.md` §5); the first test checks that the same probe finds motion when it is not reduced, so the check cannot pass by finding nothing. Another test makes a preparation run now, ends the task, and checks that what it found is still on the page, leading to the task's conversation, and in the recap the backend's own weekly job made, among the facts it was phrased from (D20).
- **Visual QA:** light and dark, LTR and RTL, at 1440 px, 1024 px, 390 px and 320 px, more contrast, forced colors, reduced motion and 200% text; findings and results in §12.1.

### 12.1 Results (2026-12-10)

- **Unit and component:** the whole suite (Vitest) passed, 129 files, with the Dashboard's 32 tests among them; one unrelated test (`cards/StudyScreen.test.tsx`, a 1.6 s test) timed out at 5 s once while two backend test suites ran on the same machine, and passed three times of three alone.
- **Real backend** (`eulen-backend` `feat/dashboard`, the stack with its scheduler and scheduled worker): the five Dashboard tests passed in each of Chromium, Firefox and WebKit (15 of 15). After the independent review's fixes they passed again in Chromium and Firefox; WebKit's local rerun was stopped by the machine running out of memory after its first test passed, and WebKit passed them in CI and again locally (below). Flashcards', tasks', notifications' and plans' specs (38 tests, Chromium) passed with this change.
- **Visual QA** (Chromium, emulated; full-page screenshots, each opened, branch `qa/dashboard`): a Plus student with history, a recap and cards due; a new Max student; a Max student with a deadline; Idle; in English and Arabic, at 1440 px (light, dark), 1024 px (more contrast, forced colors), 390 px (light, dark) and 320 px with text at 200%.
  - Found and fixed: at 390 px the week chart's names ("Nov 22"; Arabic has no short month names) were wider than the column, so the week in progress scrolled out of view. The names are now numeric ("11/22", "٢٢/١١"), and eight fit.
  - Recorded, not changed: at 320 px **with** text at 200%, the eight bars scroll inside the chart, as the Bar Chart is designed to when its names do not fit (`components/BarChart.md`); WCAG 1.4.10 exempts content that needs two dimensions, and the page itself does not scroll sideways.
  - The capture also met the API's per-account rate limit (120 requests a minute) by loading one account 14 times a minute; the throttled rerun is the evidence. A student cannot reach it by using the page.
- **Reduced motion** (added after the screenshots, which hold still and so cannot show it): against `eulen-backend` `main` (`152b69e7`), the five Dashboard tests passed in each of Chromium, Firefox and WebKit (15 of 15), the recap's under a device asking for reduced motion. Its first run found two animations still running with the facts open; read out, they were the Disclosure trigger's color and background changing as it took focus (300 ms), which reduced motion keeps, so the probe now passes fades and color changes in animations as it does in transitions. Every moving form (the panel's height, the chevron, the bars, the meters) is still at once.
- **CI** (GitHub Actions, the repository public by the founders' instruction of 2026-12-10), at `960104c`: every job green, the end-to-end shards and the real backend in Chromium, Firefox and WebKit among them. Lighthouse's `/sign-in` and `/verify` medians (217 ms, 200 ms) first read over the 200 ms budget on a slow runner (benchmark index 2385), which its tier table reads as "rerun the job" (`FRONTEND_TECH_STACK.md` §8.1 B); the rerun measured 42 ms and 46 ms, within the budget and its tier's history.
- **After rebasing onto `main` with the Reader** (`ccd1e4f`, eulen-backend `f09e20a5`): typecheck, lint and formatting clean; the whole unit suite passed (135 files, 1200 tests); `pnpm size` within every budget (§8.1 records the first route's number); the five Dashboard tests passed against the real backend in Chromium, Firefox and WebKit (15 of 15).
- **After rebasing onto `main` with Institutions and the reader's second step** (`6ca4bb9`, eulen-backend `f1534752`, 2026-12-11): typecheck, lint and formatting clean; the whole unit suite passed (143 files, 1273 tests); `pnpm size` within every budget (§8.1); against the real backend in Chromium, the Dashboard's, Institutions', the reader's and plans' specs passed, 39 of 39.
- **Not verified:** a real iPhone, VoiceOver, and Safari's Adaptive Dark Mode; a monitoring finding end to end (it needs a watched page that changes; its link rule is covered by the backend's tests and the component test).

### 12.2 Results of the composition (2026-12-17 to 18, D19)

- **Unit and component (Vitest):** the Dashboard's and the Bar Chart's, 59 of 59, the page's date at its head in English and Arabic among them.
- **Real backend** (`e2e/backend/dashboard.spec.ts`, Chromium, against the local stack): the five tests passed, axe and the reduced-motion probe among them. The spec now also holds the page at 320 px with text at 200%, in English and Arabic (below).
- **Visual QA** (review build against the local real backend; three seeded students: Max with cards due, deadlines, a finding, five conversations, eight weeks of study and a recap; Plus with a run through yesterday and nothing due; a new Max student), every screenshot opened: light and dark, LTR and RTL, at 1440, 1280, 1024, 390 and 320 px, 320 px with text at 200%, more contrast, forced colors, the highlight under the pointer and under keyboard focus; Chromium, plus WebKit (English) and Firefox (Arabic) at 1280 px. No page scrolled sideways.
- **Found and fixed:** at 320 px with text at 200% and real study weeks drawn, the page's column scrolled sideways by 299 px. The bars scroll in their own row by design, but each bar's words for assistive technology are placed out of the flow, and their containing block was the plot, outside the row, so the row's scrolling did not clip them. Each bar's column is now their containing block (`bar-chart.css`). The app's reflow test never opens the Dashboard, and a new account draws no weeks, so nothing had shown it; the real-backend spec now checks it in both directions, and failed before the fix.
- **Recorded, not changed:** WebKit reports "ResizeObserver loop completed with undelivered notifications" on this page; `main`'s build reports the same, so it is not this change's, and it has no visible effect. In Firefox an English title in the Arabic page aligns to the page's start rather than its own (Chromium aligns it to its own); both read correctly, and the titles' markup (`dir="auto"`) is unchanged from before.
- **Not verified:** as in §12.1: a real iPhone, VoiceOver and Safari's Adaptive Dark Mode.
