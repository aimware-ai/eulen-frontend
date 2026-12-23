# Courses: design brief and architecture

- **Status:** built 2026-12-21 under the founders' advance approval of that day ("advance approval": the brief is written here, the area is built, and the founders review it afterwards). Awaiting their review.
- **Amended 2026-12-22 (founder instruction):** courses being worked in, the switcher, the next step, new cards, moving files and sets between courses, and the free answer said before it is tried (§4.2, §4.3, CR12–CR14).
- **Extends:** `03-ia-map.md` (two addresses, one rail entry), `47-setup.md` (setup picks from the catalogue), `23-settings-account.md` (the profile's university and major), `25-library-architecture.md` (files added inside a course), `28-flashcards-architecture.md` and `29-flashcards.md` (sets filed under a course, a course's review, the time question), `30-council-and-tasks.md` (exam preparation filed under a course).
- **Sources, read for this document:** the founders' instruction of 2026-12-20 and their answers of 2026-12-21; `eulen-backend` on `feat/academic-catalogue` (`5d76bf27`): `eulen/accounts/catalogue.py` and `catalogue_router.py`, `eulen/accounts/service.py` (`apply_profile_edit`), `eulen/chat/conductor.py` (a turn scoped to a course, and filing), `eulen/chat/router.py` (`PATCH /v1/threads/{id}`), migration `0089_academic_catalogue`, `EULEN_BACKEND_ARCHITECTURE.md` §5.4, §32.24, §32.127, `OPERATIONS.md` §8a.

## 1. Why, how, what

- **Why.** A student's work belongs to courses: a lecture, the flashcards made from it, the questions asked about it, the exam at the end. Before this, Eulen knew a university and major as typed text, which matched no course, and the student's material lay in one Library with nothing grouping it by course.
- **How.** The founders curate the catalogue: universities, the majors each teaches, and each major's courses, with their code and their place in the study plan where the source has them. Eulen shows it and invents none of it. The student picks a university and major from it, finds their study plan's courses already listed under **Courses**, and does their work inside a course: adds the lecture, makes the cards, asks the question. The student never creates a course.
- **What.** Addresses and the rail (§3); the surfaces (§4): picking studies, the Courses page, a course's page, a course in Chat; composition (§5); the time question before a review (§6); the first five minutes (§7); words (§8); the backend contract (§9); states (§10); accessibility (§11); decisions (§12); what was not built (§13); verification (§14); for the founders' review (§15).

## 2. People and moments

| Moment | What the student needs |
|---|---|
| First visit, nothing said yet | to start at once, with three concrete ways in, none of them a form (§7) |
| "Which university? Which major?" | to find theirs by typing part of either language's name, never to type it in full or spell it exactly |
| "What are my courses this term?" | their plan's courses, by year and semester, without adding any |
| A course that is not in their plan (an elective, a friend's) | to find any course by name or code, from any university |
| After a lecture | to put its file where the course is, and ask about it |
| Before an exam | the course's cards, its conversations, and (on Max) preparation for the date |
| "I have ten minutes" | a review that respects the time and offers, never forces, a stop (§6) |

## 3. Addresses and the rail

| Address | What it is |
|---|---|
| `/courses` | the student's study plan by year and semester, and any course by search (§4.2) |
| `/courses/$courseId` | one course: what the student filed under it, and Ask about this course (§4.3) |
| `/?course=<id>` | a new chat with that course chosen in the composer; the parameter is taken into the draft and dropped from the address (§4.4) |
| `/cards/new?course=<id>` and `&start=remember` | a new set filed under the course; `start=remember` opens the written set with three rows (§7) |
| `/cards/review?course=<id>` | a review of only the due cards of the course's sets |
| `/tasks/new?course=<id>` | exam preparation filed under the course (Max) |

**The rail** has a Courses entry, first in the material group (Courses, Library, Flashcards…), since a course gathers the rest. The workspace's header names the page "Courses", and pages under it title themselves at `h2`.

## 4. The surfaces

### 4.1 Picking studies

- **Where:** setup (`47-setup.md`) and Settings' Profile. Both draw the same `UniversityField` and `MajorField` (`StudiesFields.tsx`), so the rules are the same wherever the profile is edited.
- **Order:** country, role, university, then major. Parent, Applicant, browsing-only roles, class size and other fields were not added (founders' instruction).
- **The lists:** two `Combobox`es (`components/Combobox.md`). University lists the curated universities of the chosen country, each with its logo, and is found by its abbreviation too; Major lists the majors **the chosen university teaches**, each with its faculty and an icon for its field, so it waits for a university. Typing matches every word, as a substring, against both languages' names, folded the way the server folds them (`lib/text/fold.ts`). The option shows the name in the interface language.
- **University before major (§32.24):** the backend refuses a major without a university and one the university does not teach; choosing another university clears the major. Which of the two is required follows the role (`47-setup.md` §3). A save invalidates the study plan.

### 4.2 Courses (`/courses`)

- **Courses you're working in,** first, above the plan: the courses the person has asked in, filed work under or studied lately, latest first, each with its code and the day it was last worked in. Read only from what they did (`GET /v1/course-activity`): there is nothing to enter or enrol in. With none, or where they cannot be read, the part is absent.
- **Your courses.** With both a university and a major held: "From the study plan of {major} at {university}." then the plan's courses in the plan's own order, each year a section that opens and closes, its semesters within it. The student's own year is marked ("Year 2 · your year") and open; the rest are closed. A plan that places no course in a year, as most published ones do not, is split into Required courses and Electives, and Other courses where the plan does not say. Each row is a link: the name in the interface language, then the code, with Elective where the plan says so. Without both, an empty state says so, "Choose your university and major", with **Open your profile** (`/settings#profile`), and the plan is not read. A student who said their university is not listed (`47-setup.md` S3) is told instead that there is no study plan to show, and to search below for any course they take. A plan with no courses says that honestly and leaves the search below.
- **Find any course.** A search field: "By name or code, in English or Arabic, from any university." It asks once typing has rested for 300 ms (the Library's delay). The results show each course's code and university, "No longer offered" on a withdrawn one, and a count read politely to assistive technology (`<output>`). It says when nothing matches ("No course matches “{query}”.") and when the search failed, with Try again.

- **A lecturer** has no study plan. The page is Courses you teach: the same search, over their own university's courses, with "Search other universities too".
- **A researcher** has no Courses: no rail entry, no Courses tab in Sources, and these addresses lead home (`47-setup.md` S4).

### 4.3 A course (`/courses/$courseId`)

- **Head:** **All courses** (back) and, when the person is working in another course too, **Switch course**, a menu of those courses. Then the name (`h2`), its other-language name, code and university, the year and semester the student's own plan gives it (only where the plan gives one), and its credit hours; **No longer offered** where withdrawn, with the banner "This course is no longer offered. What you filed here stays." **Ask about this course** is the page's one primary action (`/?course=<id>`).
- **Next step:** one line and one action, the first that applies: an exam within 14 days ("Exam in 4 days"; today and tomorrow in words), with **Review for this exam** where it has cards to go through, otherwise **Prepare for an exam** on Max, otherwise asking about the course (or writing cards once the free answer is used), and **Write an exam** for a lecturer; cards due (**Review due cards**); cards not studied yet (**Start studying**, in the newest set that has any); the page a file was left at ("Continue Lecture 4 from page 12", **Continue reading**). Nothing applies, no line. Its room is kept while it is worked out and it waits for every source, so a lower step is never shown and then replaced; a source that failed leaves only its own step out.
- **About this course,** only where the university publishes it: the description, prerequisites (each a link where the catalogue holds it), and, closed until opened, topics, what it teaches, how it's marked, and books, with a link to the university's own page. Nothing published, no section. Each topic is a menu: **Ask about this**, then **Explain it to Eulen** (Teach-back, chosen for the message) and **Quiz me** for a student or **Write exam questions** for a lecturer. Each opens a new chat on the course with the request written, unsent. What the course teaches is the same menu without asking.
- **Exam dates** (§4.5), on every plan. **Add an exam** is in the page's head and opens this part's own form, so the part has no second button here; on `/courses` it keeps its own.
- **Your materials:** a drop zone (the Library's accepted files) and the items filed under the course, in the Library's own list and row actions, except that a file is taken out of the course here, never removed from the Library (§4.3.1). A file added here is filed under the course. One already in the Library is added to this course too, keeping its others, and says so; or it is here already, with nothing changed (both with **Open**).
- **Flashcards:** the course's sets with their card counts, what is due across them ("3 cards are due") with **Review due cards** (`/cards/review?course=`), what has not been studied yet ("6 cards not studied yet") with **Start studying**, what was last answered wrong ("2 cards you last got wrong") with **Go over them** (`/cards/review?course=&missed=true`), and **New set** (`/cards/new?course=`).
- **Documents** (2026-12-23): those filed under the course, each a link, most recently edited first, with **New document**, which is filed here. Not taken out of Writer by being filed.
- **Conversations:** those filed under the course, newest first, with their last activity; paged with **Show more**.
- **Exam preparation (Max only, founders' decision of 2026-12-21).** On Max: "Set your exam date, and I prepare you for it ahead of time from this course." with **Prepare for an exam** (starting from the next exam saved for the course, its day and time filled in) and the preparation already set up, each with its exam date. Paused on Max: "Your plan is paused, so exam preparation is paused too." On any other plan: "Exam preparation is part of Max." with **See plans**. Earlier doctrine left a surface the plan lacks absent; the founders chose to show it here with that one honest line.
- **Exams, for a lecturer,** in place of exam preparation: "I write one from this course and the materials you add here, with a marking guide." with **Write an exam**, which opens a new chat on the course with the request begun (`/?course=<id>&start=exam`), unsent.
- **Each part fails on its own,** in place, with Try again; the rest of the page stays usable. A course the catalogue does not hold says so ("This course isn’t in the catalogue"), without Try again.

#### 4.3.1 Filing: the courses a file or a card set is in

A file can be in several courses at once (founder, 2026-12-22; eulen-backend §32.135). A card set, or a document (2026-12-23), is in one at most.

- **Where:** the menu of a Library item, a card set and a document, wherever that menu is: a file always has **Add to a course**; a card set and a document have it too, or **Move to another course** when it is in one. Both have **Take out of the course**. A file in several courses has **Take out of a course** instead, listing them by name, except on a course's page, where it is that course. Not for a researcher. Several Library items at once go through Select mode, and the Library's and Writer's lists can be narrowed to a course.
- **Choosing a course** is one dialog for both: a search field over every course, with focus, and under it the courses being worked in, then the student's plan, as radios under their own labels. A course it is in already is marked "Already in this course" and cannot be chosen. For a card set that would move, it names the course it leaves. Its one button says **Move** or **Add**.
- **What follows** is a toast that names the thing and the course (both courses, for a move), with **Undo**, which undoes that change only. Taking something out says it is still in the Library, or in Flashcards. Nothing is ever deleted by it: deleting stays in the Library and in Flashcards.

#### 4.3.2 The free plan's one answer

- **Used:** said at the top of a course's page and of the Library before anything is tried: "You’ve used your free answer. To ask more or add more files, choose a plan. What you have here stays.", with **See plans**. Asking and adding files are shown as unavailable there, and Chat's composer says it before a question is written (`20-chat.md` §5.6).
- **Not used:** one quiet line on a course's page, "Your free plan includes one answer, with the files it reads." Nowhere else, and no countdown.
- Both come from `GET /v1/usage` (`free_allowance`); a paid plan sees neither.

### 4.4 A course in Chat

- **The composer's Sources** gain a **Courses** tab: the student's plan while nothing is typed, any course once something is (the same search), one choice (radios). Choosing a course replaces another kind's choice, as the other tabs do. The chosen course shows as the composer's chip.
- **The turn** is sent with `{kind: "course", ids: [id]}`. The backend reads the Library items the student filed under that course (`knowledge/library.py`), names the course in the answer's context, and ranks the books of the course's university, whichever university the student is at, through its existing retrieval: the catalogue is never loaded whole, and retrieval is never narrowed to the student's study plan.
- **Filing:** the backend files a conversation under the course its first course-scoped turn names, when the conversation is the student's own, unfiled and not shared; later turns there default to that course.
- **Deep research and Council** (2026-12-22): neither takes sources, but both answer for the course their conversation is filed under. A course chosen in the composer therefore files the conversation before the run starts (`run-thread.ts`): a new chat's is made under it, and the student's own unfiled one is filed. A shared conversation, or one about another course, stays as it is, and the composer then says the choice stays for the next message.
- **Ways to start in a course** (CR10): with a course chosen on the new chat, a student is offered **Quiz me**, **Check my solution** (opens the file picker) and **Explain it to Eulen**, which leads to Teach-back; a lecturer **Write an exam**, **Turn a lecture into exam questions** and **Plan a lecture**. Each writes into an empty draft and sends nothing.
- **The header** names the course beside the title, as a quiet link to its page ("Course: {course}"). Its creator's menu offers **Remove from course**; the toast that follows offers Undo.
- **From a course page,** Ask about this course opens the new chat with the course already chosen, focus in the field.

### 4.5 Exam dates

On every plan, for students and lecturers: on a course's page, that course's; on Courses, every one still ahead, including one for a course the catalogue does not hold (**Add an exam** there saves a name and a date, with no course).

- **A row** says the exam's name, its day (and time, where given) and how far off it is, with **Add to calendar** and **Edit**. One that is over says **Past**, comes last, and stays on the course's page until removed.
- **Adding and editing** is one small form: Exam, Date, Time (optional). It says where the date comes from: "Check the date with your university. I only know what you enter." **Remove exam** is inside Edit.
- **Add to calendar** downloads an `.ics` file that a phone's or computer's calendar opens; **Add all to calendar**, on Courses, holds every exam ahead. It is a copy: after a change, it is downloaded again. The calendar reminds the person a week and a day before each exam, at the exam's time or at 9 in the morning, and one quiet line under the exams says so.
- **Flashcards before it:** "18 cards come due before it, and you haven't started 42." with **Review for this exam** (`/cards/review?course=<id>&exam=<id>`), which goes through those due before it, then those not started. Nothing left, no line. Those cards are never called due, since not all are.
- **In Chat,** I know the dates when a message plans study or asks about an exam, or is about that course; never in a shared conversation.
- **On the Dashboard** (Plus and up), under Coming up (`33-dashboard.md`).

## 5. Composition and look

Courses use the Library's page column, rows and type, so the two read as one family. Every value is a token; every direction is logical (`inline`, `block`), so Arabic mirrors without overrides. Course and university names are isolated (`dir="auto"`, `<bdi>` inside sentences). The header's course link is footnote size in the secondary color, cut at one line before the title is; the starters (§7) are small Action Cards in a row that wraps, centered, with their note under them.

## 6. "How much time do you have today?"

There is no weekly schedule. A review of due cards (all of them, a course's, or a set's) first asks, in one tap: **5 minutes**, **10 minutes**, **20 minutes** or **No limit**. The answer stays with that review only.

- With a limit, a quiet line under the card says "About {minutes} minutes left", then "Your time is up after this card".
- When the time is up, the next card is not shown. Instead: "That's your time" with **Finish here** (saves and ends) and **Keep going** (no further asking this review). Keys are ignored while the offer is up, so a key held down does not answer it.
- The summary says what was done, measured: "{count} cards in {minutes}", with the score from the saved attempts.
- A set's **Study all** and **Retake** are not asked: they are not due reviews.

### 6.1 A study session (`/cards/review?session=true`)

"I have 20 minutes": one session of what matters most now, on every plan. The backend puts it together (`GET /v1/card-reviews/session`): the cards of exams in the next two weeks, then what is due, then what was last missed, each card once. It asks the same question as above, and is saved as any review across sets.

- **After the cards**, the page to read on from: "Then go on reading {title}, from page {page}." with **Continue reading**. With no cards to study, that line stands alone under "Nothing to study right now".
- **The ways in** are one quiet line on Flashcards ("Have a few minutes? Study what matters most now, in one session." with **Start a study session**) and the Dashboard's lead (`33-dashboard.md` §6.1). They appear only when the session brings together more than one kind of thing: with one, that thing's own way in is already there.

## 7. The first five minutes

These are a student's; a lecturer's and a researcher's are their own (`47-setup.md` §7), and say in one line that any of them uses the free answer.

On the new chat of someone with no conversation yet, three Action Cards (decided once, when what the student has is known, so they never vanish while being read):

1. **Add your last lecture:** opens the file picker. The file is attached to the new chat's draft, and the draft says "What are the three main ideas of this lecture?" Nothing is sent: the student presses Send.
2. **Explain a topic from your major** ("…you're studying" while no major is known): the draft begins "Explain this topic from {major} to me, step by step: ", the student finishing the sentence.
3. **Write three things you remember:** `/cards/new?start=remember`, a written set with three rows open. Writing a set involves no model and no allowance, so it is free on every plan.

A starter writes only into an empty draft, so the student's own words are never replaced. **On Idle,** one line under the cards says what the free answer covers: "Asking about a lecture or a topic uses your one free answer, the lecture’s file included. Stopping the answer early uses it too. Writing your own flashcards is free." Once used, the two asking cards leave, and the line says: "You’ve used your free answer. Writing your own flashcards is still free." This follows the backend's decided rule: one chat turn, its files included, used by a finished answer or by Stop.

**Not built, by instruction:** an animated plan being "generated", and any progress indicator not tied to real work.

## 8. Words

All words are in English and Arabic, in each feature's bundle: `features/courses/messages.ts` (`courses.*`), `features/cards/messages.ts` (`cards.time.*`, `cards.study.examTitle`, `cards.study.nothingExam.*`, `cards.write.remember`, `cards.make.course*`, `cards.summary.backCourse`, `cards.summary.spent`), and the app's `lib/i18n/messages.ts` (`courses.title`, `sourcePicker.courses*`, `chat.starters.*`, `chat.course.*`, `threadMenu.leaveCourse`). Parity is checked by the message tests. Course, university and major names are the catalogue's, in the interface language, with the other language's name shown where it helps the student recognise the course.

## 9. Backend contract

| Need | Call |
|---|---|
| The profile's lists | `GET /v1/catalogue/countries`, `GET /v1/catalogue/universities?country=`, `GET /v1/catalogue/universities/{id}/majors` |
| The study plan | `GET /v1/courses/mine` (empty until both are held) |
| Search | `GET /v1/courses?q=&university_id=&limit=50` (every word, either name or the code; the exact code first) |
| One course | `GET /v1/courses/{id}` (a withdrawn course still answers) |
| The profile | `PATCH /v1/me/profile` with `country`, `role`, `university_id`, `major_id`, `academic_year` |
| Filed work | `course_id` on `POST` and as a filter on `GET` for library items, card sets, threads and tasks; `PATCH /v1/threads/{id}` with `course_id` (or null) |
| A course's review | `GET /v1/card-reviews/due?course_id=` |
| Courses being worked in | `GET /v1/course-activity`, latest first |
| Where reading stopped | `GET /v1/courses/{id}/reading-position` |
| A file's courses | `PUT` and `DELETE /v1/library/items/{id}/courses/{course_id}`, one course at a time |
| Moving a set | `PATCH /v1/card-sets/{id}` with `course_id` (or null) |
| Exam dates | `GET/POST /v1/exams`, `PUT/DELETE /v1/exams/{id}`, `GET /v1/exams/calendar.ics`, `GET /v1/card-reviews/exam/{id}` |
| A study session | `GET /v1/card-reviews/session` |
| A turn about a course | scope `{kind: "course", ids: [id]}` |

The catalogue is written only by its import (`python -m eulen.accounts.catalogue import <path> [--check]`, `OPERATIONS.md` §8a). A release carries Jordan's, from the founders' data, and loads it before it starts.

## 10. States

| Surface | Loading | Empty | Failed | Other |
|---|---|---|---|---|
| Your courses | rows placeholder | no university or major; a plan with no courses | in place, Try again, reference | — |
| Courses you're working in | nothing drawn | nothing drawn | nothing drawn | — |
| Next step | its room kept | nothing drawn | that step left out | — |
| Choosing a course | rows placeholder | no match | alert, Try again | the chosen course dropped when the search changes |
| Find any course | rows placeholder | no match | alert, Try again | results held while the next search loads (`aria-busy`) |
| A course | lines placeholder | each part says what will show there | per part, in place | not in the catalogue; withdrawn |
| Exam dates | rows placeholder | what adding one does | in place, Try again | past |
| Sources → Courses | busy list | "Search for a course by its name or code."; no match | alert, Try again | the chosen course stays listed first |
| Starters | nothing drawn | — | nothing drawn (the new chat stands alone) | free answer used: flashcards only |
| Time question | — | — | — | time up: Finish here or Keep going |

## 11. Accessibility

- Every list is a list, every row a single link; headings follow the page outline (`h2` the page, `h3` its parts).
- The Combobox's input stays named while the list is open (its label is referenced, since Base UI hides everything outside an open list from assistive technology; `components/Combobox.md`).
- The search's count and the time line are polite live text. When time is up, focus moves to the offer's heading, which names what happened; Keep going says the card's position, as moving through the review does.
- Status is never color alone: withdrawn is a word in a badge, due counts are numbers in words.
- Targets meet 44 × 44 px; the header's course link keeps the minimum target height.

## 12. Decisions

| # | Decision | Why |
|---|---|---|
| CR1 | Courses is its own section, not a Library filter | The founders' instruction; a course gathers files, cards, conversations and preparation, which the Library does not hold. |
| CR2 | No manual course creation | The founders' instruction: the catalogue is curated; a typed course would be one no one else shares and no plan places. |
| CR3 | The plan is kept in its own order, by year and semester where it has them | That is how a student thinks of "this term's courses". Only 315 of the 1,302 published plans place their courses in years, so the rest are split by what is required and what is chosen, never by a guessed year. |
| CR4 | The search spans every university | Electives, transfers and a friend's course are real; restricting to the plan would hide them. |
| CR5 | Majors are listed per university, and a major needs one | The student looks for their major at their university, and the backend holds the same rule (§32.24, 2026-12-21). |
| CR6 | A turn about a course files an unfiled conversation; Remove from course undoes it | Filing follows what the student did, with no extra step; removal is offered where it is seen, with Undo instead of a confirmation. |
| CR7 | Exam preparation is shown to every plan, offered only on Max | The founders' decision of 2026-12-21, over "absent". |
| CR8 | Time is asked per review, never stored | No weekly schedule (founders' instruction); today's answer says nothing about tomorrow. |
| CR9 | Starters fill the draft and never send | A press that spends the free answer without the student seeing the question would be a surprise wall; the student sees exactly what will be asked. |
| CR10 | The general starters show only before the first conversation; a chosen course brings its own, for a returning student too (revised 2026-12-22, founder instruction) | The general ones are a way in, not a fixture. A course's are about the course just chosen: they come with that choice and leave with it, so they never sit on an ordinary new chat. |
| CR11 | Exam dates are free on every plan; preparing for one ahead of time stays Max's | The founders' request of 2026-12-22. A date is the student's own record; the preparation is work I do unasked. It is still no weekly schedule (CR8). |
| CR12 | The courses being worked in are read from activity, never entered | Founder instruction of 2026-12-22: no enrolment, and nothing to keep up to date. |
| CR13 | A file can be in several courses; a set moves between them. Both with Undo | Founder decision of 2026-12-22: one reading often serves two courses. Adding never takes a file out of anything, and a set's move names the course it left. |
| CR14 | On a course's page a file is taken out of the course, not removed | A page about a course should not delete from the Library; the Library does. |
| CR15 | A topic starts a question; it holds no lesson and no progress | The catalogue publishes a topic's name, not its content. Asking and being quizzed use the course's own material; a page or a percentage per topic would be invented. |

## 13. Not built

- **A timetable photo** read into a schedule: there is no weekly schedule by instruction, and nothing downstream would read it.
- **A course picker in the header** to file an existing conversation by hand: a course-scoped turn files it, which is the one way in.

## 14. Verification

Component and screen tests in vitest (jsdom), each in English and Arabic where words are shown:

- `components/combobox/Combobox.test.tsx`: naming open and closed, matching every word in either language, choosing by pointer and keyboard, clearing, invalid.
- `components/source-picker/SourcePicker.test.tsx`: the Courses tab, one choice, search, the chosen course kept listed, empty, no match, failure.
- `components/thread-header/ThreadHeader.test.tsx`: the course beside the title, Remove from course.
- `features/courses/courses.test.tsx`: the plan by year with the student's own open, required and elective courses, a lecturer's search, a researcher taken home, empty, search after typing settles, failure and Try again, Arabic; the courses being worked in, listed first or absent; a course's parts read for that course, the plan's year, the switcher, the next step in its order and with a source failed, a file moved, added or here already, Undo, taken out and not removed, the free answer used and not, exam preparation on Idle and Max, withdrawn, not in the catalogue.
- `features/courses/courses.test.tsx` and `features/exams/search.test.ts`: exam dates listed, saved, changed, removed and downloaded, the cards before one, the preparation begun from one, Arabic.
- `features/chat/Starters.test.tsx`: the three ways, the lecture attached and the question unsent, the major named, words already written kept, Idle used, not offered with a conversation, Arabic.
- `features/shell/SetupGate.test.tsx`: the pickers in setup (`47-setup.md` §9).
- `features/cards/StudyScreen.test.tsx` and `screens.test.tsx`: the time question, time up, Finish here, Keep going, a course's review, a set filed under a course, the three-row start.

Courses and a course's page were looked at in Chromium on 2026-12-21 (`47-setup.md` §9); the full matrix is the real-backend tests'.

## 15. For the founders' review

1. CR7: exam preparation shown with "Exam preparation is part of Max." on other plans.
2. §6: the three time choices (5, 10, 20 minutes) and that a set's Study all and Retake are not asked.
3. §7: the starters' words, and that they leave once the student has a conversation.
