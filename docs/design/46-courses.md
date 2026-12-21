# Courses: design brief and architecture

- **Status:** built 2026-12-21 under the founders' advance approval of that day ("advance approval": the brief is written here, the area is built, and the founders review it afterwards). Awaiting their review.
- **Extends:** `03-ia-map.md` (two addresses, one rail entry), `20-chat.md` §16 (the nudge asks role first and picks from the catalogue, N13), `23-settings-account.md` (the profile's university and major), `25-library-architecture.md` (files added inside a course), `28-flashcards-architecture.md` and `29-flashcards.md` (sets filed under a course, a course's review, the time question), `30-council-and-tasks.md` (exam preparation filed under a course).
- **Sources, read for this document:** the founders' instruction of 2026-12-20 and their answers of 2026-12-21; `eulen-backend` on `feat/academic-catalogue` (`5d76bf27`): `eulen/accounts/catalogue.py` and `catalogue_router.py`, `eulen/accounts/service.py` (`apply_profile_edit`), `eulen/chat/conductor.py` (a turn scoped to a course, and filing), `eulen/chat/router.py` (`PATCH /v1/threads/{id}`), migration `0089_academic_catalogue`, `EULEN_BACKEND_ARCHITECTURE.md` §5.4, §32.24, §32.127, `OPERATIONS.md` §8a.

## 1. Why, how, what

- **Why.** A student's work belongs to courses: a lecture, the flashcards made from it, the questions asked about it, the exam at the end. Before this, Eulen knew a university and major as typed text, which matched no course, and the student's material lay in one Library with nothing grouping it by course.
- **How.** The founders curate the catalogue: universities, the majors each teaches, and each major's courses, with their code and their place in the study plan where the source has them. Eulen shows it and invents none of it. The student picks a university and major from it (or not: every field stays optional), finds their study plan's courses already listed under **Courses**, and does their work inside a course: adds the lecture, makes the cards, asks the question. The student never creates a course.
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

- **Where:** the studies nudge on the new chat (`20-chat.md` §16) and Settings' Profile. Both draw `StudiesFields`, one component, so the rules are the same wherever the profile is edited.
- **Order:** the nudge asks role first (To study, To teach), then university and major (N13). Role is not asked again here; Parent, Applicant, browsing-only roles, class size and other fields were not added (founders' instruction).
- **The lists:** two `Combobox`es (`components/Combobox.md`). University lists the curated universities; Major lists the majors **the chosen university teaches**, each with its faculty, so it waits for a university. Typing matches every word, as a substring, against both languages' names, folded the way the server folds them (`lib/text/fold.ts`). The option shows the name in the interface language.
- **Independently optional (§32.24):** the backend takes a major on its own (any curated major) and refuses a major the held university does not teach; choosing a university that does not teach the held major clears it. The interface lists majors per university because that is what a student looks for; it is the stricter of the two and needs nothing the backend lacks. An account that holds a major without a university (set before, or elsewhere) is shown as it is.
- **One line under both:** "I use your university and major to find what fits your courses." Saving is the nudge's and Settings' own (`20-chat.md` §16, N6; `23-settings-account.md`), and a save invalidates the study plan.

### 4.2 Courses (`/courses`)

- **Your courses.** With both a university and a major held: "From the study plan of {major} at {university}." then the plan's courses, grouped under "Year 1, semester 1", "Year 2" (no semester) and "Other courses" (no place in the plan), in the plan's own order. Each row is a link: the name in the interface language, then the code. Without both, an empty state says so, "Choose your university and major", with **Open your profile** (`/settings#profile`), and the plan is not read. A plan with no courses says that honestly and leaves the search below.
- **Find any course.** A search field: "By name or code, in English or Arabic, from any university." It asks once typing has rested for 300 ms (the Library's delay). The results show each course's code and university, "No longer offered" on a withdrawn one, and a count read politely to assistive technology (`<output>`). It says when nothing matches ("No course matches “{query}”.") and when the search failed, with Try again.

### 4.3 A course (`/courses/$courseId`)

- **Head:** **All courses** (back), the name (`h2`), then its other-language name, code and university; **No longer offered** where withdrawn, with the banner "This course is no longer offered. What you filed here stays." **Ask about this course** is the page's one primary action (`/?course=<id>`).
- **Your materials:** a drop zone (the Library's accepted files) and the items filed under the course, in the Library's own list and row actions. A file added here is filed under the course; one already in the Library is filed here too and said so: "{name} was already in your Library, and is filed here now.", with **Open**.
- **Flashcards:** the course's sets with their card counts, what is due across them ("3 cards are due") with **Review due cards** (`/cards/review?course=`), and **New set** (`/cards/new?course=`).
- **Conversations:** those filed under the course, newest first, with their last activity; paged with **Show more**.
- **Exam preparation (Max only, founders' decision of 2026-12-21).** On Max: "Set your exam date, and I prepare you for it ahead of time from this course." with **Prepare for an exam** and the preparation already set up, each with its exam date. Paused on Max: "Your plan is paused, so exam preparation is paused too." On any other plan: "Exam preparation is part of Max." with **See plans**. Earlier doctrine left a surface the plan lacks absent; the founders chose to show it here with that one honest line.
- **Each part fails on its own,** in place, with Try again; the rest of the page stays usable. A course the catalogue does not hold says so ("This course isn’t in the catalogue"), without Try again.

### 4.4 A course in Chat

- **The composer's Sources** gain a **Courses** tab: the student's plan while nothing is typed, any course once something is (the same search), one choice (radios). Choosing a course replaces another kind's choice, as the other tabs do. The chosen course shows as the composer's chip.
- **The turn** is sent with `{kind: "course", ids: [id]}`. The backend reads the Library items the student filed under that course (`knowledge/library.py`), names the course in the answer's context, and ranks the books of the course's university, whichever university the student is at, through its existing retrieval: the catalogue is never loaded whole, and retrieval is never narrowed to the student's study plan.
- **Filing:** the backend files a conversation under the course its first course-scoped turn names, when the conversation is the student's own, unfiled and not shared; later turns there default to that course.
- **The header** names the course beside the title, as a quiet link to its page ("Course: {course}"). Its creator's menu offers **Remove from course**; the toast that follows offers Undo.
- **From a course page,** Ask about this course opens the new chat with the course already chosen, focus in the field.

## 5. Composition and look

Courses use the Library's page column, rows and type, so the two read as one family. Every value is a token; every direction is logical (`inline`, `block`), so Arabic mirrors without overrides. Course and university names are isolated (`dir="auto"`, `<bdi>` inside sentences). The header's course link is footnote size in the secondary color, cut at one line before the title is; the starters (§7) are small Action Cards in a row that wraps, centered, with their note under them.

## 6. "How much time do you have today?"

There is no weekly schedule. A review of due cards (all of them, a course's, or a set's) first asks, in one tap: **5 minutes**, **10 minutes**, **20 minutes** or **No limit**. The answer stays with that review only.

- With a limit, a quiet line under the card says "About {minutes} minutes left", then "Your time is up after this card".
- When the time is up, the next card is not shown. Instead: "That's your time" with **Finish here** (saves and ends) and **Keep going** (no further asking this review). Keys are ignored while the offer is up, so a key held down does not answer it.
- The summary says what was done, measured: "{count} cards in {minutes}", with the score from the saved attempts.
- A set's **Study all** and **Retake** are not asked: they are not due reviews.

## 7. The first five minutes

On the new chat of a student with no conversation yet, three Action Cards (decided once, when what the student has is known, so they never vanish while being read):

1. **Add your last lecture:** opens the file picker. The file is attached to the new chat's draft, and the draft says "What are the three main ideas of this lecture?" Nothing is sent: the student presses Send.
2. **Explain a topic from your major** ("…you're studying" when no major is held): the draft begins "Explain this topic from {major} to me, step by step: ", the student finishing the sentence.
3. **Write three things you remember:** `/cards/new?start=remember`, a written set with three rows open. Writing a set involves no model and no allowance, so it is free on every plan.

A starter writes only into an empty draft, so the student's own words are never replaced. **On Idle,** one line under the cards says what the free answer covers: "Asking about a lecture or a topic uses your one free answer, the lecture’s file included. Stopping the answer early uses it too. Writing your own flashcards is free." Once used, the two asking cards leave, and the line says: "You’ve used your free answer. Writing your own flashcards is still free." This follows the backend's decided rule: one chat turn, its files included, used by a finished answer or by Stop.

**Not built, by instruction:** an animated plan being "generated", and any progress indicator not tied to real work.

## 8. Words

All words are in English and Arabic, in each feature's bundle: `features/courses/messages.ts` (`courses.*`), `features/cards/messages.ts` (`cards.time.*`, `cards.write.remember`, `cards.make.course*`, `cards.summary.backCourse`, `cards.summary.spent`), and the app's `lib/i18n/messages.ts` (`courses.title`, `sourcePicker.courses*`, `chat.starters.*`, `chat.course.*`, `threadMenu.leaveCourse`). Parity is checked by the message tests. Course, university and major names are the catalogue's, in the interface language, with the other language's name shown where it helps the student recognise the course.

## 9. Backend contract

| Need | Call |
|---|---|
| The profile's lists | `GET /v1/catalogue/universities`, `GET /v1/catalogue/universities/{id}/majors` |
| The study plan | `GET /v1/courses/mine` (empty until both are held) |
| Search | `GET /v1/courses?q=&limit=50` (every word, either name or the code; the exact code first) |
| One course | `GET /v1/courses/{id}` (a withdrawn course still answers) |
| The profile | `PATCH /v1/me/profile` with `university_id`, `major_id` |
| Filed work | `course_id` on `POST` and as a filter on `GET` for library items, card sets, threads and tasks; `PATCH /v1/threads/{id}` with `course_id` (or null) |
| A course's review | `GET /v1/card-reviews/due?course_id=` |
| A turn about a course | scope `{kind: "course", ids: [id]}` |

The catalogue is written only by its import (`python -m eulen.accounts.catalogue import <file> [--check]`, `OPERATIONS.md` §8a), from data the founders supply.

## 10. States

| Surface | Loading | Empty | Failed | Other |
|---|---|---|---|---|
| Your courses | rows placeholder | no university or major; a plan with no courses | in place, Try again, reference | — |
| Find any course | rows placeholder | no match | alert, Try again | results held while the next search loads (`aria-busy`) |
| A course | lines placeholder | each part says what will show there | per part, in place | not in the catalogue; withdrawn |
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
| CR3 | The plan is grouped by year and semester, in the plan's order | That is how a student thinks of "this term's courses"; nothing is sorted away from the source's order. |
| CR4 | The search spans every university | Electives, transfers and a friend's course are real; restricting to the plan would hide them. |
| CR5 | Majors are listed per university, while the backend keeps each field optional | The student looks for their major at their university; the backend's looser rule (§32.24) stays true for accounts that hold a major alone. |
| CR6 | A turn about a course files an unfiled conversation; Remove from course undoes it | Filing follows what the student did, with no extra step; removal is offered where it is seen, with Undo instead of a confirmation. |
| CR7 | Exam preparation is shown to every plan, offered only on Max | The founders' decision of 2026-12-21, over "absent". |
| CR8 | Time is asked per review, never stored | No weekly schedule (founders' instruction); today's answer says nothing about tomorrow. |
| CR9 | Starters fill the draft and never send | A press that spends the free answer without the student seeing the question would be a surprise wall; the student sees exactly what will be asked. |
| CR10 | The starters show only before the first conversation | They are a way in, not a fixture; a returning student has their own. |

## 13. Not built

- **A timetable photo** read into a schedule: there is no weekly schedule by instruction, and nothing downstream would read it.
- **The catalogue's data:** none is invented. The import waits for the founders' files (universities with both names and abbreviations; each university's majors with faculty and degree; each major's courses with both names, code, year and semester).
- **A course picker in the header** to file an existing conversation by hand: a course-scoped turn files it, which is the one way in.

## 14. Verification

Component and screen tests in vitest (jsdom), each in English and Arabic where words are shown:

- `components/combobox/Combobox.test.tsx`: naming open and closed, matching every word in either language, choosing by pointer and keyboard, clearing, invalid.
- `components/source-picker/SourcePicker.test.tsx`: the Courses tab, one choice, search, the chosen course kept listed, empty, no match, failure.
- `components/thread-header/ThreadHeader.test.tsx`: the course beside the title, Remove from course.
- `features/courses/courses.test.tsx`: the plan by term, unpicked (and not read), empty, search after typing settles, failure and Try again, Arabic; a course's parts read for that course, exam preparation on Idle and Max, withdrawn, not in the catalogue.
- `features/chat/Starters.test.tsx`: the three ways, the lecture attached and the question unsent, the major named, words already written kept, Idle used, not offered with a conversation, Arabic.
- `features/chat/StudiesNudge.test.tsx`: role first, the catalogue's lists, Arabic.
- `features/cards/StudyScreen.test.tsx` and `screens.test.tsx`: the time question, time up, Finish here, Keep going, a course's review, a set filed under a course, the three-row start.

Not verified in a browser in this pass; `visual-qa` remains for these screens.

## 15. For the founders' review

1. CR7: exam preparation shown with "Exam preparation is part of Max." on other plans.
2. CR5: majors listed per university in the interface while the backend accepts a major alone.
3. §6: the three time choices (5, 10, 20 minutes) and that a set's Study all and Retake are not asked.
4. §7: the starters' words, and that they leave once the student has a conversation.
5. The catalogue's data, still to be supplied.
