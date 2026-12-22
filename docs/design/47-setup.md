# Setup: design brief

- **Status:** built 2026-12-21 on the founders' instruction of that day, under their advance approval (the brief is written here, the area is built, and the founders review it afterwards). Awaiting their review.
- **Replaces:** the studies nudge (`20-chat.md` §16, N1–N7 and N10–N13).
- **Extends:** `03-ia-map.md`, `20-chat.md` §16 (the context line stays), `23-settings-account.md` §4.1 (the same profile, edited later), `46-courses.md` (the pickers).
- **Sources, read for this document:** the founders' instruction of 2026-12-21; `eulen-backend` on `feat/academic-catalogue` (`fbb06f88`): `eulen/accounts/service.py` (`apply_profile_edit`), `schemas.py` (`MeResponse.profile_missing`), `catalogue_router.py`, `EULEN_BACKEND_ARCHITECTURE.md` §5.4, §8 and §32.24.

## 1. Why, how, what

- **Why.** What Eulen should do for someone depends on what they do. A student sits exams, a lecturer writes and marks them, a researcher does neither. An optional nudge left most accounts unknown, so everyone was treated as a student.
- **How.** A few questions, one at a time, before the workspace opens, asked once. Each changes something the person will see: nothing is asked for its own sake, and what does not apply to a role is not asked of it.
- **What.** The questions (§3), when setup shows (§4), its look (§5), its words (§6), what the roles change (§7), decisions (§8), verification (§9), what the founders may want to look at (§10).

## 2. The three roles

| Role | Arabic | Who they are |
|---|---|---|
| Student | طالب | studies courses and takes exams |
| Lecturer | مُحاضر | teaches courses, and writes and marks their exams |
| Researcher | باحث | does research; assumed to have no study plan, and to be neither a student nor a lecturer |

## 3. The questions

| # | Question | Student | Lecturer | Researcher | What it changes |
|---|---|---|---|---|---|
| 1 | Country | required | required | required | which universities are listed. Jordan alone for now, with its flag; the list is the catalogue's own (`GET /v1/catalogue/countries`), so a country added there appears here |
| 2 | Language | answered already | same | same | the interface and Eulen's emails, at once |
| 3 | Theme | answered already | same | same | this device's look, at once |
| 4 | Name or nickname | optional | optional | optional | what Eulen calls them; people in their groups see it |
| 5 | Role | required | required | required | everything in §7 |
| 6 | University | required | required | optional | the majors and courses offered |
| 7 | Major | required | not asked | optional, and only with a university | a student's study plan |
| 8 | Academic year | required | not asked | not asked | the year Courses opens at |

- **University and major are picked, never typed**, from searchable lists that find either language's name and a university's abbreviation (`components/Combobox.md`). A university shows its logo; a major shows an icon for its field (§5).
- **University comes before major**, here and in the backend, which refuses a major without a university.
- **A university that is not listed** (S3): under the list, a student or lecturer may tick "My university isn’t listed". The list is cleared and turned off, and no major is asked, since majors are a listed university's; a student goes on to the year, a lecturer finishes. Nothing is typed in its place. Picking a university, another country or the researcher's role takes it back. Settings offers the same box (§7).
- **Saved together at the end**, in one request, because the backend takes a profile whole. The language and the look are kept as they are chosen.
- **Going back** keeps every answer. Changing the role drops what the new role is not asked (a lecturer's major and year); changing the university drops the major.
- **How many steps** is said only once the role is known ("Step 5 of 8"). Before that a total would be a guess ("Step 1").

## 4. When it shows

- When `GET /v1/me` lists anything in `profile_missing`: a new account is asked everything; an account from before, or one whose role now needs more, is asked for what is missing and nothing else.
- In place of the workspace, at whatever address was opened. Finishing continues to that address.
- **It never holds back someone already set up.** The role is kept on the device per account, so a later visit opens the workspace at once and already laid out for that role; the account decides once it is read. Only a first visit on a device waits for that read. If the account cannot be read, the workspace opens and says so where it matters, and stays open while it is read again: the wait comes once, before the first answer.
- **Sign out** takes Back's place on the first question, so no one is held in it.

## 5. Look

The sign-in steps' own page and narrow column (`PublicFrame`), one question to a page: the step, the question (`h1`), one line of why, the answer, then Back and Continue. Choices are cards, one under another, at least 44 px tall. Each new question takes focus, so it is read aloud and the keyboard goes on from it. No illustration, no progress bar, no animation beyond the components' own.

- **Logos** are the universities' own, each from its own site (`public/universities/PROVENANCE.md`), on a white tile in either appearance, since they are drawn for white paper. One that is missing or fails to load leaves a plain building icon.
- **The flag** is the public-domain drawing (`public/flags/PROVENANCE.md`). A country with no drawing takes a globe.
- **A major's icon** is chosen by the words of its name, in either language (`features/courses/major-icons.ts`), and falls back to a graduation cap. Every icon and logo is decoration: the name beside it says it all, so assistive technology is not told of them.

## 6. Words

In `features/setup/messages.ts`, English and Arabic, loaded with setup. Each question says what the answer does. The country is asked as "Where do you study or work?", never as where someone is from. A refusal is said under its field ("Choose your university to continue."). A failed save keeps every answer and says so, with the reference.

## 7. What a role changes in the app

| | Student | Lecturer | Researcher |
|---|---|---|---|
| Courses in the rail | their study plan, opened at their year | the courses of their university, to search | not there; its addresses lead home |
| A course's page | exam preparation (Max) | Write an exam | — |
| Ways to start a first chat | a lecture's ideas, a topic from their major, three things they remember | exam questions from a lecture, an exam, a lecture plan | a paper read critically, what the evidence says, a study design |
| Sources in the composer | Courses, My studies | Courses | neither |
| Settings, Profile | country, university (or "isn’t listed"), major, year | country, university (or "isn’t listed") | country, university and major, all but the country clearable |
| Setting up a task | may name a course | may name a course | is not asked for one |

What the models are told of each role is the backend's (`EULEN_BACKEND_ARCHITECTURE.md` §8).

## 8. Decisions

| # | Decision | Why |
|---|---|---|
| S1 | Setup comes before the workspace, and cannot be put off | The founders' instruction: the role and what it needs are required. It replaces "optional and non-blocking" (§32.24). |
| S2 | One question to a page | Each is a single tap or one search. Eight fields on one page would read as a form. |
| S3 | A student or lecturer whose university is not listed finishes by saying so | The founders' decision of 2026-12-22, replacing "cannot finish". It is a choice, never a typed name, so the profile still names only what the catalogue holds (eulen-backend §32.24). Such a student's Courses says there is no plan to show and offers search. |
| S4 | Researchers get no Courses at all, rather than an empty one | An empty study plan would say they are a student who has not finished setting up. |
| S5 | The role last seen is kept on the device | Without it, every visit would wait for the account before drawing anything, or a researcher's rail would show Courses for a moment. |
| S6 | Flashcards stay for every role | They hold what anyone wants to remember; nothing in them says student. |

## 9. Verification

- `features/shell/SetupGate.test.tsx`: each role's questions in order and the one request that saves them, required and skipped answers, a university that is not listed, going back, language and look as they change, an account asked only for what it lacks, a failed save tried again, a known account opening at once, an account that cannot be read, and the workspace kept open while it is read again.
- `features/courses/major-icons.test.ts`, `features/settings/ProfileSection.test.tsx`, `features/chat/Starters.test.tsx`, `features/courses/courses.test.tsx`: what each role sees elsewhere.
- `e2e/app/setup.spec.ts` (the production image) and `e2e/backend/onboarding.spec.ts` (a real eulen-backend with the catalogue it carries, and the visual matrix).
- Looked at in Chromium on 2026-12-21 with the shipped catalogue behind a stand-in API: a student in English at 1280 px, light; a lecturer in Arabic at 390 px, dark; a researcher at 1280 px, dark. axe found nothing on those pages except, while a list is open, the skip link inside the part of the page Base UI hides (`components/Combobox.md`).

## 10. For the founders' review

1. §7's ways to start, for lecturers and researchers.
2. The order Arabic, then English, in the language question.
