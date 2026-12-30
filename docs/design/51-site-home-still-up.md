# The marketing site's new Home, "Still up?"

status: built 2026-12-25; approved by the founders 2026-12-26; served at `/`, `/ar`. It took the earlier Home's place on 2026-12-26: asked which of the two goes at `/`, the founders had not answered, and the agent chose this one. Going back means reverting the commit "Put the site's pages at their real addresses"
inputs: the founders' brief of 2026-12-25; `16-brand.md`; `17-character.md`; `50-site-pricing.md` §2 (the published plans); the app's `src/features/billing/allowance.ts` (`ADVERTISED_ALLOWANCE`)
unknowns: final copy (`site/src/components/still-up/words-en.ts`, `words-ar.ts`)
grounding: WCAG 1.3.1, WCAG 1.4.10, WCAG 1.4.11, WCAG 2.1.1, WCAG 2.2.2, WCAG 2.3.3, WCAG 2.4.11, WCAG 2.5.8

## 1. The idea

**An "I" is an eye.** Eulen's two bar eyes are the *ll* of "Still" and "I'll", and the alefs of «أنا». Every headline is something Eulen says for itself, so every headline has its eyes in it. They follow the pointer, blink, squint and wink, and they are what the page moves with.

What the page holds to:
- **One pair of eyes to a view.** On Royal Blue only the eyes show, as an owl's do in the dark. On Ivory the whole owl does.
- **Two colors and the Reader's own mark.** Royal Blue and Ivory. The mark the app's Reader lays on a cited passage (`reader.css`, `.eulen-reader-passage`), a 22% tint of the evidence color with a 2px line under it, is kept for what it means there: this is where the answer came from. Nothing else is highlighted, and nothing is pink (founder, 2026-12-28).
- **The student's pen** (founder, 2026-12-28). Eulen highlights; the student doodles, with the pen the site's other pages have (`pen-marks/`), in the scene's own ink. It marks what matters, once, or answers what the visitor did: "You'll" underlined in Draft; the quiz marked as a paper is, with a star beside a right answer, a ring round a missed one and round the way on, and a star for each at the end; the one change in Watch's week, as the eyes find it; what a plan allows, under the pointer, and Max's Council and Tasks; a memory struck out before it is forgotten; and an arrow to Start free after the one "Yes." It stays out of the hero, the scenes that play, and the app's own panels.
- **Type does the drawing**, in the brand's own faces and nothing else (04-type.md): Inter in English, Rubik in Arabic, and Newsreader for the name beside the mark alone (founder, 2026-12-25). Both are plain enough that an l and an alef are upright bars already. No cards, shadows, icons or pictures.
- **Eulen is never mirrored.** The layout is, in Arabic.

## 2. The scenes (`site/src/components/still-up/`)

| Scene | What happens | What it rests on in the product |
|---|---|---|
| **Hero** | By day "Still stuck? Show me."; from 9 pm to 5 am, by the visitor's clock, "Still up? So am I." **Skip to 2 am** shows the night. The eyes can be poked. Scrolling lets the letters fall and draws back from the eyes until they are the owl's. | One free answer, no card |
| **Show** | A page about owls beside the app's own chat: the question as the student's message, the status line, the answer arriving with its citation, the sources (closed, as in the app: `components/Source.md`), and the questions left under "Ask next" (`Exchange.tsx`, from `SourceList`, `FollowUps`, `TurnStatus` and the message styles). The cited passage is marked on the page as the answer arrives. The app's labels stay as the app has them, in Modern Standard Arabic; Eulen's own words are Jordanian. The fourth question isn't on the page, and Eulen says so. Under 60rem "Ask next" offers the first and the last of the three left. | Answers cite their source; what the material doesn't cover is said |
| **Draft** | A draft in the app's Writer. One card is Eulen's suggestion, in the app's own review (`Review.tsx`): three tracked changes, each accepted or rejected, then Finish review; what is cut falls off the page. The other is its feedback, in the Writer's markup: each remark quotes the student's words, and Show in document selects them. The app shows these at different moments; Home sets them side by side. The last line is only the visitor's to write, in the document itself. Where the cards stack (under 60rem) the draft is shorter: two changes, and only the remark on the last line. | Nothing goes in until it is accepted; the student's words stay theirs. Suggestions and feedback are on Plus, Pro and Max (`writer_drafting`) |
| **Think** | How much Eulen thinks first. On Royal Blue, the app's composer, solid, with its Thinking menu in front of it: no tilt, fade, shadow or glow (founder, 2026-12-28), in the app's own styles (`ThinkingControl`). Each level puts a question it suits in the composer, and Eulen shuts its eyes over it for longer the deeper it goes. The composer is a picture (`inert`); the levels are real radio buttons. | Four levels, starting on Deep (`inference_default_reasoning_level`); Deepest is on Plus, Pro and Max, the rest on every plan (`permitted_levels`) |
| **Research** | A Deep research run on the app's own Research trail (`ResearchTrail.tsx`), sped up, which the lead says: the question splits in three, each part is searched, read and settled, and the report arrives under the folded steps with its Sources. The eyes read what is being worked on. It runs once, when it comes into view, and is `inert` until it is done; with reduced motion, after a Tab, or with no scripts it is simply finished. A pressed citation marks its source. The sources are open here from the start, since they are what the run came back with and its citations point to them; closed, a pressed citation opens them again. Under 60rem the Sources list is left out. The app's Cancel is not shown. The five studies are real, and the report says of each what it found (`RESEARCH_SOURCES`). | A run is durable and goes on with the page closed (`deep_research.py`). Plus 1 and Pro 2 every 5 days, Max within its allowance (`deep_research_runs_per_5d`) |
| **Library** | The app's Library beside one of its courses, on Royal Blue, each on a flat panel of the app's ground: the app's own search field, kinds, rows and course page (`library.css`, `courses.css`). Eulen looks for one word, finds one file by its title and another by its tag, then opens the course they are for (`play.ts`). After, the visitor can search, filter, and open any of the three courses. A course's next step leads to the Quiz. Under 60rem there are four items, not six. Left out: the dates, More, and what adds or files things. | Search reads titles, notes and tags (`workspace/library.py`). A course's next step is the first that applies (46-courses.md §4.3). Both are on every plan; Idle adds files until its free answer is used |
| **Groups** | A study group's page and one of its shared conversations, in one flat frame on Ivory, in the app's own rows, avatars and messages (`groups.css`, `message.css`). Two members ask, Eulen answers each (`play.ts`), then the visitor, who can write in the group, asks from "Ask next", opens the other conversation, or adds the shared cards. The conversation scrolls in its frame and follows its newest words, as the app's does. Dates are the visitor's own today. Under 60rem the shared cards are left out, and the members are the avatars in the conversation's header alone. Left out: what only an owner has, the message menus and the composer. | Joining a group is on Plus, Pro and Max, starting one on Max (`entitlements.py`). Everyone in it reads a shared conversation, and those who can write ask in it |
| **Quiz** | The visitor turns Eulen's head as far as an owl's goes, then answers two questions about the page above. | Cards from files on Plus, Pro and Max; written by hand on every plan |
| **Council** | A Council session on the app's own Council trail (`CouncilTrail.tsx`), sped up, which the lead says: four views of one question form apart, each reviews the others, and Eulen answers under them. The eyes go from view to view. It plays as Research does (`play.ts`, `run.css`); after, the views open again and each can be read in full. On Royal Blue, on a flat panel of the app's ground. Under 60rem each review is only said to be done. The app's Cancel is not shown. | The four views and their order (`PANELIST_LABELS`), and one round of review (`council.py`). Council is on Max |
| **Watch** | One eye shut, one open: a week of mornings, one message. | Tasks, on Max |
| **Plans** | The eyes as tall as each plan's allowance, to scale. | Prices from `GET /v1/plans`; the allowances the founders set |
| **Memory** | What the visitor did on this page, each line with **Forget it**, which the pen strikes out first. | Memory can be read, changed and forgotten |
| **No.** | Seven questions: six times "No.", then "Yes." | Each answer checked against `eulen-backend` |
| **Bed** | "Go to bed. I'll be up." Then the site's shared footer. | |

**Why this order** (founder's request, 2026-12-28). Reading comes first, then writing, thinking and looking things up, then what the student keeps and shares, then a turn of their own. Council and Watch are Max's two, so the plans follow them at once: "All of me, with Council and Tasks" is said right after both were seen. What a price raises comes next, trust (Memory, which has the visit to look back on by then) and objections (No.), which end in "Yes." and lead to bed. The header leads to the plans from any width that fits the link (`top-bar.css`), and from a phone at once.

**How it loads** (2026-12-28). The pre-rendered page has every scene whole, and all its styles (`styles.ts`). In the browser only the header, the hero and one language's words come with it; each scene's code comes as the visitor nears it, or in its turn while they stand still (`later.tsx`, `scenes.ts`). What a small screen leaves out is hidden by the styles as well as by the code, so no scene changes its height as it wakes, except Memory, which gains what the visitor did, and Plans, which gains its prices. A scene already on the screen when its code arrives stays as it is and does not play. The name, and the link to the other language, are set in a few letters cut from their typefaces (`label-fonts.css`).

**On a small screen** (under 60rem) one rhythm runs between the scenes (`--up-between`), the hero's scroll is shorter, and Show, Draft, Research, Library, Groups and Council show less of what they have. The corner's way in makes room for any part it would lie over (`data-asking`).

**Memory's list is kept by the page alone** (`visit.tsx`): nothing is stored or sent, and it is gone on the next load. The page's one request is for the plans.

**Start free is on screen once at a time:** in the hero, then in the corner, which steps aside for any scene that has its own. In the corner it has no edge: it takes the color of whatever it is over, and its owl and words the ink that reads on it (`site-header/ground.ts`).

**The header** has Product, Pricing (the plans on this page), Institutions, the other language and Sign in, in the order and by the names of the other pages' header. Under 60rem it keeps Pricing, the language and Sign in. **The footer** is the one every page has.

## 3. States and settings

- **Prices** wait, fail, go offline and come back as Pricing's do (`50-site-pricing.md` §2). None is kept or guessed.
- **Reduced motion:** every scene is a finished still, and nothing has to be scrolled through to be read.
- **Moving by itself:** the eyes blink only for a few seconds after the visitor last did something (`rig.ts`, `ATTENTION_MS`), so there is nothing to pause; the founder had the pause control removed (2026-12-28). The scenes that play (Show, Research, Library, Groups, Council) run once, for up to about 17 seconds, and are finished stills when the device asks for less motion, which is the one way to stop them (WCAG 2.2.2).
- **Forced colors:** eyes and marks take the system's colors.
- **No scripting:** every scene's words are in the HTML. What is pressed needs the page's scripts, and so do the prices, which a line says.

## 4. How it arrives

- **The hour** is known before the first paint: a line of script in the hero marks it as night, and both hours' words are in the HTML, so the page never opens with the wrong ones.
- **The display faces** arrive over stand-ins sized to match (`still-up.css`), so nothing moves when they do. Arabic's is asked for with the page. English's is not: measured on a slow phone, asking early brought it no sooner and held the script up by about 1.3 s.

- **The Arabic is Jordanian** (founder, 2026-12-27): the language, dialect and tone of a student, simple and smooth to read. It covers everything Eulen, the visitor and the controls say on `/ar`, with the page's title and description. The book's page and the essay under edit stay in standard Arabic, as they would be in life. So does the footer, which every page shares. No other page of the site changes, and the page never says which dialect it speaks.

## 5. Verified, and not (2026-12-28)

- **axe** (WCAG 2.2 AA): no violations with every scene awake, in both languages at 390 and 1440px, in English at 320px, and in forced colors.
- **Keyboard:** the first Tab finishes every scene that would play, so none is passed over (`play.ts`). A screen reader that moves on without Tab finds a scene empty of its panels only while it plays, for up to about 17 seconds.
- **As it ships:** the production image under its real security policy, in Chromium, Firefox and WebKit, both languages (`e2e/site/`), with every scene as tall awake as it was pre-rendered. Before the visitor scrolls it weighs about 230 KB in English and 250 KB in Arabic.
- **Unit tests** beside the code: words and their parity, headlines, the eyes and their blinking, the app's labels, the visit and the hour.
- **Not verified:** Safari itself; real prices from a running backend; frame rates on a real phone. On a simulated phone four times slower than a laptop, scrolling skips a few frames as scenes wake. Screen readers and real phones are not owed for the site (`38-site-structure.md` §9.1).

## 6. On `/` since 2026-12-26

The fonts' licences are served with the site, the end-to-end suite covers the page in both languages and three browsers, and the earlier Home and its parts are gone. Left as it is: Home sets its own bar and look, while the other pages keep the shared header; and the English name's face is served whole (132 KB), as one weight at one optical size would be smaller.
