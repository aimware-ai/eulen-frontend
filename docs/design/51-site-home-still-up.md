# The marketing site's new Home, "Still up?"

status: built 2026-12-25; approved by the founders 2026-12-26; served at `/`, `/ar`. It took the earlier Home's place on 2026-12-26: asked which of the two goes at `/`, the founders had not answered, and the agent chose this one. Going back means reverting the commit "Put the site's pages at their real addresses"
inputs: the founders' brief of 2026-12-25; `16-brand.md`; `17-character.md`; `50-site-pricing.md` §2 (the published plans); the app's `src/features/billing/compare.ts` (`ADVERTISED_ALLOWANCE`)
unknowns: final copy (`site/src/components/still-up/words-en.ts`, `words-ar.ts`)
grounding: WCAG 1.3.1, WCAG 1.4.10, WCAG 1.4.11, WCAG 2.1.1, WCAG 2.2.2, WCAG 2.3.3, WCAG 2.4.11, WCAG 2.5.8

## 1. The idea

**An "I" is an eye.** Eulen's two bar eyes are the *ll* of "Still" and "I'll", and the alefs of «أنا». Every headline is something Eulen says for itself, so every headline has its eyes in it. They follow the pointer, blink, squint and wink, and they are what the page moves with.

What the page holds to:
- **One pair of eyes to a view.** On Royal Blue only the eyes show, as an owl's do in the dark. On Ivory the whole owl does.
- **Two colors and a marker.** Royal Blue and Ivory, and one pink (`--site-marker`), laid behind the words that matter: the line an answer came from, the note being read, the verdict, the one change in a week. The quiz, which is about what stayed, is pink all over.
- **Type does the drawing**, in the brand's own faces and nothing else (04-type.md): Inter in English, Rubik in Arabic, and Newsreader for the name beside the mark alone (founder, 2026-12-25). Both are plain enough that an l and an alef are upright bars already. No cards, shadows, icons or pictures.
- **Eulen is never mirrored.** The layout is, in Arabic.

## 2. The scenes (`site/src/components/still-up/`)

| Scene | What happens | What it rests on in the product |
|---|---|---|
| **Hero** | By day "Still stuck? Show me."; from 9 pm to 5 am, by the visitor's clock, "Still up? So am I." **Skip to 2 am** shows the night. The eyes can be poked. Scrolling lets the letters fall and draws back from the eyes until they are the owl's. | One free answer, no card |
| **Show** | A page about owls and four questions. Each answer opens with its line marked on the page. The fourth isn't on the page, and Eulen says so. | Answers cite their source; what the material doesn't cover is said |
| **Draft** | Four notes on a draft, each taken or refused. The last line is left for the visitor to write. | Suggestions, never ghost-writing |
| **Quiz** | The visitor turns Eulen's head as far as an owl's goes, then answers two questions about the page above. | Cards from files on Plus, Pro and Max; written by hand on every plan |
| **Council** | Four sides pass, then the verdict. | Max |
| **Watch** | One eye shut, one open: a week of mornings, one message. | Tasks, on Max |
| **Memory** | What the visitor did on this page, each line with **Forget it**. | Memory can be read, changed and forgotten |
| **No.** | Seven questions: six times "No.", then "Yes." | Each answer checked against `eulen-backend` |
| **Plans** | The eyes as tall as each plan's allowance, to scale. | Prices from `GET /v1/plans`; the allowances the founders set |
| **Bed** | "Go to bed. I'll be up." The light can be turned off. | |

**Memory's list is kept by the page alone** (`visit.tsx`): nothing is stored or sent, and it is gone on the next load. The page's one request is for the plans.

**Start free is on screen once at a time:** in the hero, then in the corner, which steps aside for any scene that has its own.

## 3. States and settings

- **Prices** wait, fail, go offline and come back as Pricing's do (`50-site-pricing.md` §2). None is kept or guessed.
- **Reduced motion:** every scene is a finished still, and nothing has to be scrolled through to be read.
- **Moving by itself:** the blinking has a pause, in the bar and then in the corner.
- **Forced colors:** eyes and marks take the system's colors.
- **No scripting:** every scene's words are in the HTML. What is pressed needs the page's scripts, and so do the prices, which a line says.

## 4. How it arrives

- **The hour** is known before the first paint: a line of script in the hero marks it as night, and both hours' words are in the HTML, so the page never opens with the wrong ones.
- **The display faces** arrive over stand-ins sized to match (`still-up.css`), so nothing moves when they do. Arabic's is asked for with the page. English's is not: measured on a slow phone, asking early brought it no sooner and held the script up by about 1.3 s.

- **The Arabic is Jordanian** (founder, 2026-12-27): the language, dialect and tone of a student, simple and smooth to read. It covers everything Eulen, the visitor and the controls say on `/ar`, with the page's title and description. The book's page and the essay under edit stay in standard Arabic, as they would be in life. So does the footer, which every page shares. No other page of the site changes, and the page never says which dialect it speaks.

## 5. Verified, and not (2026-12-25)

- **Layout:** 116 set-ups of size, text size, language and hour: no sideways scroll, nothing cut off or overlapping.
- **axe** (WCAG 2.2 AA and best practice): no violations in four states of the page, in both languages, at 390 and 1440px.
- **Keyboard:** the whole page forward and back, in English at 390 and 1440px and in Arabic at 390px: every stop on screen, ringed, under nothing, and at least 44px.
- **As it would ship:** a production build under the site's real security policy, in Chromium, Firefox and WebKit, both languages: nothing refused, no page errors. It weighs 419 KB in English and 615 KB in Arabic, more than half of that fonts.
- **Unit tests** beside the code: words and their parity, headlines, the eyes, the page's line numbers, the visit and the hour.
- **Not verified:** Safari itself; real prices from a running backend; frame rates. Screen readers and real phones are not owed for the site (`38-site-structure.md` §9.1).

## 6. On `/` since 2026-12-26

The fonts' licences are served with the site, the end-to-end suite covers the page in both languages and three browsers, and the earlier Home and its parts are gone. Left as it is: Home sets its own bar and look, while the other pages keep the shared header and footer; and the English name's face is served whole (132 KB), as one weight at one optical size would be smaller.
