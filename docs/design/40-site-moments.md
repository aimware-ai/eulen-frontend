# The marketing site's Moments section: the night and the lit windows

status: designed and built 2026-12-19 under the founders' approved concept and their full creative freedom; for the founders' review; on the review page only, not yet on `/`
inputs: the founders' concept messages of 2026-12-19 (the section showcases, "a quiet, warm living companion through the solitude of the night"); the founders' instruction of 2026-12-20 removing Eulen's character family (the kin) from the project, Eulen itself kept; `38-site-structure.md` §5 (Moments, alternating rows); `39-site-hero-and-footer.md`; `16-brand.md`; `17-character.md`; `CLAUDE.md` §4.6
unknowns: final copy (the words here are working copy in both languages); frame times on a low-end phone
grounding: WCAG 1.4.3, WCAG 2.2.2, WCAG 2.3.1

## 1. The idea

Moments is the night a student studies in. After the hero's day, the page goes dark: one flat indigo ground (`--site-night`) with nothing painted on it, Ivory words. (The watercolor sky and the soft glows that first lay across it were removed at the founders' request on 2026-12-19; the bridge after Moments carries the same flat night, so there is no seam.) Each moment is **a lit window** in that night, glowing warm like a desk lamp, and inside it a real surface of Eulen at work. The section is the same night in every appearance; the product in each window follows the visitor's own.

Working copy, in Eulen's voice: "For the hours you study alone. Every student knows these moments. Eulen keeps you company through each of them, at any hour of the night." (Arabic written on its own: «للساعات التي تذاكر فيها وحدك».) Headings are set in Newsreader in English, Rubik in Arabic.

## 2. The five moments and their windows

Each row alternates sides, words then window, and stacks on phones. Each window is drawn by the app's own components and styles, inert and hidden from assistive technology, since the row's words say what it shows. Each plays **one** small detail the first time it is seen.

| Moment | The window | Its detail |
|---|---|---|
| The night before an exam | A flashcard from the student's own lecture, in the study screen's own card (`eulen-study-card`), with Missed it and Got it | The answer turns up |
| A passage that won't make sense | The line, found in the student's reading (`SourcePassage`), and Eulen's plain explanation citing it | Eulen's highlight sweeps across the line |
| An assignment due tomorrow | The student's attached draft and honest notes on its structure, without rewriting it | The notes arrive |
| Five courses, one week | One search across the Library, its matches in two courses, the words found marked | The results arrive one by one |
| A question you'd rather not ask | The new chat late at night: Eulen awake and following the pointer, its real late-night line "Still up? I'm here.", an empty composer | Eulen looks at the visitor; it comes last, because the bridge starts from this Eulen (41 §1) |

The cards' words come in the page's language: the app's `CardsI18n` takes the language from the signed-in student's setting, which the site, with no one signed in, always has as English, so the showcase merges the cards' catalog itself.

## 3. Accessibility and performance

- **Contrast:** Ivory words on the night hold about 15:1; quieter lines hold over 7:1; the lamp-lit labels over 9:1.
- **Motion:**
  - Each window's detail plays once.
  - Eulen's eyes in the last window move only with the pointer, so nothing loops on its own (WCAG 2.2.2).
  - Reduced motion shows every window as it ends.
- **Static and inert:** the windows are HTML and SVG; no image files. Every window is inert.
- **Without scripts:** every window shows its finished state, since the details are hidden only once the page is known to animate them.

## 4. Verified, and not

- **Rendered and inspected:** English wide and phone; Arabic wide (light and dark) and phone; Firefox and WebKit wide. After the kin were removed (2026-12-20): the opening in English and Arabic, wide and phone, in Chromium.
- **Live behavior** (Chromium): with reduced motion, every window is finished.
- **Checks:** `pnpm lint`, `pnpm typecheck`, the site's tests; the production build.
- **Fixed 2026-12-20:** in WebKit, one review run in three logged "ResizeObserver loop completed with undelivered notifications".
  - **Where:** at 390 px, as the showcases' Composers mounted during the scroll.
  - **The cause:** each Composer decided whether its bar shows icons only in its observer's first report, then resized its bar inside that report, after other observers had been told the old sizes.
  - **The fix:** the Composer now decides while it is set up, before its first paint (`components/Composer.md`).
  - **Evidence:** the trace that reproduced it on every run, and 8 plain WebKit runs, came back clean; Chromium and Firefox are clean too.
- **Not verified:** a real phone, a screen reader, a low-end device's frame times.

Screen-reader, real-phone and low-end-device checks are not required for the site (`38-site-structure.md` §9.1).

## 5. Next

Eulen's scroll bridge out of this night, from the Eulen in the last Moment's window, into "How Eulen answers" on Eulen's own color, then the remaining sections of `/` (`41-site-bridge-and-page.md`).
