# The marketing site's path down from the hero

status: the line was removed 2026-12-26 with the earlier Home (`51-site-home-still-up.md` took its place). The pen's strokes (§5) live on in `site/src/components/pen-marks/`
inputs: the founders' message and screenshots of 2026-12-20 (the red line from the hero between the cards, looping here and there, ending in an arrow at the marked point); `40-site-moments.md`; `41-site-bridge-and-page.md`
unknowns: frame times on a low-end phone while it draws
grounding: WCAG 1.4.11 (not applicable: decorative), WCAG 2.3.3, WCAG 1.3.1

## 1. What it is

One thick white line, drawn by hand, that leaves the hero beside its showcase and runs down through Moments:
- **The opening:** it sweeps down past the opening words.
- **The moments:** it runs down the margin beside each moment's words, crosses the open gap to the next on the other side, and loops round itself three times along the way.
- **The end:** an arrow whose tip stops above the middle of the last moment's window, pointing down at it. That is where the bridge lifts Eulen out of the window.

It is white in every appearance, the founders' choice. On the night it holds 18.3:1. Its first few pixels lie on the hero's own ground: in the dark appearance they show; on the light one they are white on Ivory and barely do, so the line seems to emerge at the hero's edge.

## 2. How it is drawn

The route is built from the measured layout in the scope's own pixels (`scroll-path/path.ts`), so it fits every width and either direction.
- **Measured from:** the hero's showcase, Moments' opening words, and each moment's words and window.
- **Route:** curved through waypoints beside and between them, wavering a little, kept clear of every word and window, then eased round wherever keeping clear bent it.
- **Loops:** pen loops (a prolate cycloid, a little uneven), as large as their room allows: between the first two moments, beside the second and between the third and fourth. None too small to read.
- **The wave:** as wide as the narrower margin allows, so on a phone it never meets the screen's edge.
- **Seeded:** every visit draws the same line.
- **Ink:** the shared ink (`ink/ink.ts`, perfect-freehand): 7.5 px on a wide screen, 5 px on a phone, thicker than the page's other doodles.

**Layout:** wide, the moments' words and windows alternate sides and the line runs in the outer margins. With one column, it runs down the side margins and crosses in the gaps between moments.

**Layering:** over the sections' grounds and words, which it never crosses, and under the windows, which stand in front of it.

## 3. Drawing as the page scrolls

The pen sits 62% of the way down the screen. Each point of the line is drawn once the reading position has reached it: its own height, or a little later where the line runs across the page, so a long run across is drawn over some scrolling rather than at once. The line is re-inked up to the pen on each frame the scroll moves it, and the arrowhead appears with the line's last stretch. It stops for good at the arrow; scrolling back undraws it.

- **Reduced motion:** the whole line is there from the start, still.
- **Forced colors:** drawn in the system's text color.
- **Assistive technology:** it is decorative and hidden (`aria-hidden`).

## 4. Verified, and not

- **Rendered and inspected:**
  - The whole line in English and Arabic, light and dark, at 390, 768, 1024 and 1440 px.
  - The drawing at five scroll positions in Chromium, and part-way in WebKit and Firefox.
  - Forced colors.
- **Tested** (`path.test.ts`, 17 tests), on a wide layout in both directions and on a phone:
  - it starts where the pen sets down and ends with its tip at the mark, pointing down;
  - it never crosses words, windows or the opening words, and stays on the screen;
  - it crosses itself at its loops and mirrors with the direction;
  - each point's reading position is never above the point and always rises;
  - drawing is none before the pen sets down, grows as the page scrolls, and is whole at the end.
- **Not verified:** frame times on a low-end phone while it draws; a real phone.

## 5. The student's marks

As the line passes each window, a student's pen marks it, the founders' instruction of 2026-12-20. The marks are in #d05a7a (`--site-ink-pen`) the founders' choice: 3.7:1 on the windows' light ground. They are drawn with the shared ink at a ballpoint's width (2.6 px). They lie over the windows, unlike the line, which passes under them (`scroll-path/notes.ts`, `notes-layout.ts`).

| Moment | The mark |
|---|---|
| The night before an exam | A wavy ring round **Got it**, a little more than once round, its ends missing each other |
| A passage that won't make sense | Two short underlines beneath the passage's point: "aspirations become boundless" / «الالتحام بالنسب» (`marked` in `moments/content.ts`), one pair per line the words run across |
| An assignment due tomorrow | **3.** handwritten in the margin before the third note's bullet; in Arabic **٣.**, the page's digits, its period on the left |
| Five courses, one week | A brace in the margin joining the two results from one course: the courses "meet" in one search (the founders left this one's choice open) |

- **Timing.** Each mark starts once the reading position has reached it *and* the line has been drawn down to its height, then draws over the next 140 px of scrolling, its strokes in order, as a pen draws them. Scrolling back undraws it.
- **Only on what can be seen.** A mark is left out when its words lie below the window's foot or deep in the fade a conversation runs into there. On a phone (390 px) the third note and the third result are below the window, so **3.** and the brace are not drawn; from 768 px they are.
- **Reduced motion:** the marks are there from the start, still. **Forced colors:** the system's text color. **Assistive technology:** decorative and hidden.
- **Verified:**
  - **Rendered:** English light at 390, 768, 1024 and 1440 px, and Arabic dark at 1440.
  - **Drawing while scrolling:** frames in Chromium, and all marks drawn in WebKit.
  - **Settings:** reduced motion and forced colors.
  - **Tests:** `notes.test.ts`, 7 tests: the ring clears the button and goes more than once round; the underlines lie beneath their words, in the reading direction; the numerals stay within their width with the period next to the line; the brace points outward; the drawing is ordered, none before its start and whole at its end.
- **Not verified:** a real phone, and Firefox.


Screen-reader, real-phone and low-end-device checks are not required for the site (`38-site-structure.md` §9.1).