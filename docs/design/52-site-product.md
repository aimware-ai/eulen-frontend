# The marketing site's Product page

status: built 2026-12-25; approved by the founders 2026-12-26; served at `/product`, `/ar/product`
inputs: `38-site-structure.md` §3–§7 and sheet 03 (removed with this page, §11 there); `44-site-header.md` (the panel's chapters); `50-site-pricing.md` (`usePricing`, the app's comparison); the app's shipped features (`src/features/`: chat, reader, writer, cards, courses, dashboard, tasks, groups, search); `eulen-backend`'s entitlement matrix (`eulen/accounts/entitlements.py`) as published by `GET /v1/plans`
unknowns: final copy (`site/src/pages/product-words.ts`)
grounding: WCAG 1.3.1, WCAG 1.4.1, WCAG 1.4.10, WCAG 2.4.3, WCAG 2.4.8

## 1. Decisions taken for this preview

Taken by the agent, for the founders to confirm:
- **The site's current design.** Product uses what About, Institutions and Pricing already share: the header, the footer, the pen's marks and Home's closing band. The newer "Still up?" direction for Home has not been decided, so nothing here depends on it.
- **Eight chapters, not seven.** Courses and exams has shipped since sheet 03 (courses, topics with their own ways in, exam dates sent to a calendar with reminders, cards due before an exam), so it is a chapter of its own, between Flashcards and quizzes and Dashboard and memory. The header's panel lists it too (§5).
- **Only what is in the app today** (P6). Every chapter, specific and demonstration describes a feature a student can use now. Reference-manager sign-in is not named, because it depends on each deployment's credentials. There is no in-app calendar either: exams go to the student's own calendar as a file.
- **Brand fonts** (the founders' rule of 2026-12-25). Headings are Inter in Latin and Rubik in Arabic, at weights 400 and 600. Newsreader appears only in the name beside the owl.
- **Eulen speaks as "I"** (Q3). Plan names, labels and figures stay plain.

## 2. The page (`site/src/components/product/`)

**In order:**
1. **Head.** "Everything I can do for you, part by part", with "for you" underlined by the pen. A lead says that each part names the plans that include it. Then **Start free** (primary), **See plans** (to Pricing) and Eulen, idle, at the end side.
2. **Contents.** At 900px and wider, a sticky list of the chapters beside the text, numbered with the locale's digits. The chapter being read carries `aria-current="location"`, a rose edge and a heavier weight, so it is never marked by colour alone. Narrower, the list is a closed "On this page" disclosure above the first chapter, which closes when a chapter is chosen.
3. **Eight chapters**, each with its own address (`#chat`, `#library`, `#writer`, `#flashcards`, `#courses`, `#dashboard`, `#tasks`, `#groups`). Each has its numeral drawn by the pen, a name and its one-line purpose, **Included in** (§3), a lead, a demonstration on a tinted desk, and two to four specifics. A specific whose plans differ within the chapter carries a note naming them.
4. **Also in Eulen** (`#also`): Search everything (with its shortcut, Ctrl K or ⌘ K), Explain it back, Notifications, Take your work with you (the export formats) and The way that suits you (contrast, sounds, motion).
5. **The site's closing band**, Home's own.

**The chapters, their demonstrations and what decides "Included in":**

| Chapter | Demonstration (the app's own components and words, inert) | Included in |
|---|---|---|
| Chat | A question, a cited answer and its source passage, over the composer with its thinking, deep research and Council controls | every plan |
| Library and Reader | A page of a reading with a passage selected and the Reader's selection bar (Ask about this, Explain it simply, Make a card, Save to Library) | every plan |
| Writer | A suggested change under review: the sentence struck and its replacement, Reject and Accept | every plan |
| Flashcards and quizzes | A study-session card, Missed it and Got it, and the reading it leads to next | `card_sets` |
| Courses and exams | A course's topics, each with its ways in, the next exam, the cards due before it and Add to calendar | every plan |
| Dashboard and memory | Cards due by course, "Have a few minutes?" and the study streak | `dashboard` is not `none` |
| Tasks | Three tasks: a watched page, deadline preparation and a research question, each with its schedule and state | `agent_tasks` |
| Study groups | A group's members, its shared conversations and a shared card set | `study_group_membership` |

**Notes within chapters** (`NOTES` in `Product.tsx`):

| Specific | Note | From |
|---|---|---|
| Chat: As much thought as the question needs | Deepest | the last of `reasoning.levels` is in the plan's `reasoning_levels` |
| Chat: Deep research | what each plan has of it, in the app's comparison's words (Plus 1 run every 5 days, Pro 2, Max within your allowance) | `comparisonRows`, row `deepResearch` |
| Chat: Council | Council | `council` |
| Writer: You decide every change, Feedback against your rubric | Suggestions, Feedback | `writer_drafting` |
| Writer: Spreadsheets and slides | Spreadsheets and slides | `writer` is not `document` |
| Flashcards: Made from your material | Making sets | `card_generation` |
| Dashboard: Your week, looking back | Weekly recap | `weekly_recap` |
| Dashboard: Memory you control | Memory, on every plan | every plan |
| Study groups: Invite by link | Starting a group | `study_groups` |

Every plan answer comes from `GET /v1/plans`, read by the app's own schema through Pricing's `usePricing`. The rules are in `product/plans.ts`. They never encode which plan has what, only which entitlement decides a part, so a change to the matrix changes the page. A plan the site has no name for is left out. If any plan lacks the entitlement a rule needs, the line isn't shown at all, rather than guessed.

**Demonstrations** are windows onto the app (`ShowcaseFrame`): the app's components with its own catalog words (`FeatureWords`), inert and hidden from assistive technology. The chapter's lead and specifics say in words what each one shows. Chat and the Reader have a set height, with the thread and the page fading out under it. The others are as tall as their content. Their content is real study material written for the page: a price-ceiling question in microeconomics, Kuhn on normal science, a thesis about street trees, the folds of a mitochondrion. Arabic has its own versions, not translations of the English.

## 3. Included in, and its states

Under each chapter's name, **Included in** then the four plans as chips, in the backend's order. A plan that doesn't include the part has its name struck through by the pen. A plan that does has a darker outline and a heavier weight. Neither is shown by colour alone: the strike is a stroke through the name, and a visually hidden sentence ("Included in Plus, Pro, and Max." or "Included in every plan.") says it in words. The chips themselves are hidden from assistive technology.

| State | What the page shows |
|---|---|
| Loading | Four placeholder chips the size of the real ones. Notes aren't shown yet. |
| Failed (refusal, unreadable answer, no answer in ten seconds, offline) | No plans line and no notes. Everything else on the page stands without them, and Pricing remains the next link in the bar. |
| No scripting | The plans line is hidden (`@media (scripting: none)`). |
| Ready | The chips, the strikes as each line comes into view, and the notes. |

## 4. The pen's marks

| Mark | Where | When |
|---|---|---|
| Underline | "for you" in the heading | As it comes into view |
| Numeral, 1 to 8 | Each chapter's number | As it comes into view |
| Strike (new) | A plan that doesn't include the part | As its line comes into view, one after another |
| Ring | An Also in Eulen shortcut | Under the pointer on its item |

Two additions to the pen came with this page (`pen-marks/marks.ts`):
- **Strike.** One stroke through the middle of the line, 3 to 4px past each end, rising slightly in the reading direction. It starts at the start side in both scripts. Tested for its bounds and direction.
- **Numerals 5 to 8**, in both scripts (Latin, and Arabic-Indic ٥ to ٨), because Product has eight chapters.

With motion reduced, the marks are there from the start. In forced colours they are drawn in `CanvasText`.

## 5. Changed elsewhere with this page

- **The header's panel** (`site/src/pages/header-words.ts`): "Over time, and together" now starts with Courses and exams (`/product#courses`), so the panel lists all eight chapters.
- **Home's showcases** (`components/home/showcases.tsx`): `CitedAnswer` and `Review` are exported for Product's Chat and Writer. `Review` now takes its draft as a property, and Home passes its own.
- **The footer at its narrowest** (`site-footer.css`): below 20rem of width the link groups stack in one column. At 320px with 200% text, Arabic's "Sign in ↗ (opens the app)" was wider than its half column on every page.
- **The header at its narrowest** (`site-header.css`): below 18rem, the bar's gutters and gaps tighten, so the name, Start free and Menu fit at 320px with 200% text. Before this, the page scrolled 3px sideways in Arabic on every page.
- **Every site heading in Inter and Rubik** (the founders' decision of 2026-12-25). They chose to switch every heading on the site to Inter and Rubik, keeping Newsreader only for the name beside the owl (the header's lockup and the footer's signature, where Eulen sits on the name). Done in the same change: About, Institutions, Pricing, Home, Moments and Not found now set their headings, titles, plan names and Pricing's table header in `--font-ui` at 600, or at 400 where they were regular. Their Arabic rules keep only the line height and letter-spacing they still need.
- **Home's institutions band at its narrowest** (`home.css`): at 320px with 200% text, its Arabic heading ran about 60px past the band's end edge, because `overflow-wrap: break-word` left the word «للجامعات» whole. The heading now breaks with `anywhere`, as About, Institutions and Pricing do, and the band's side padding gives way to a tenth of its width.
- **Pricing's cards while loading** (`pricing.css`): at 320px with 200% text, the rem-sized price placeholders widened each card's column, and the page scrolled 57px sideways until the prices arrived. Each card now has one column its own width, and placeholders never exceed it.

## 6. Open

- **Copy** is the agent's draft in both languages, for the founders' review.

## 7. Verified, and not

- **Against the real backend:** the local `eulen-backend` stack's `GET /v1/plans`, read by the review server at `127.0.0.1:5180`. All eight chapters' lines and the ten notes match the matrix: Dashboard, Study groups, Flashcards' Making sets, the Writer notes and Weekly recap are Plus, Pro and Max; Tasks, Council and Starting a group are Max; Deepest is Plus, Pro and Max; deep research gives each plan's own line.
- **Width:** no sideways scroll at 320px with 200% text in either language, or at 390 and 1440px. After the heading change, Home, About, Institutions, Pricing (loading and ready) and Not found are clean the same way, with nothing cut off at an edge.
- **Headings:** on every page, in both languages, every visible heading, title and table header is Inter or Rubik at 400 or 600, with no letter-spacing in Arabic. Newsreader remains only in the footer's name and the header's lockup.
- **axe** (WCAG 2.2 AA) in both languages: no violations, on Product and, after the heading change, on Home, About, Institutions, Pricing and Not found.
- **Keyboard:** the head's two actions, the contents' nine links, then the footer. Nothing inside a demonstration takes focus (21 controls, all inert). Choosing a chapter moves to it below the header, and `aria-current` follows.
- **Reduced motion and forced colours:** looked at in screenshots. The marks are there from the start; desks, chips and the contents are outlined in system colours.
- **Unit tests:** `product/plans.test.ts` (every rule, unknown entitlements, unnamed tiers, deep research's row) and `pen-marks/marks.test.ts` (strike, numerals 1 to 8). All 137 site tests pass, with lint, styles, formatting and types clean.
- **Since 2026-12-26** the site's end-to-end suite covers the page in Chromium, Firefox and WebKit. Screen readers, real phones and low-end frame times are not owed for the site (CLAUDE.md §4.4).
- **Local environment:** some browser requests to the local API stalled in Docker's port relay and never reached it, while curl's were answered in milliseconds. In those runs the page waits, then falls back to §3's failed state as designed.

**WebKit's loading time** (2026-12-26). The English page took about 5.6 s to load in Playwright's WebKit: nested single-column grids, measured again at each level, with words that may break anywhere. The page and its list of chapters are flex columns instead, which takes 0.55 s; no element moved at 320, 768 or 1440 px in either language. Not measured on a real iPhone or Mac.
