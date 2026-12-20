# The marketing site's interaction states: the app's sensory and motion language, carried over

status: built 2026-12-20 at the founders' instruction; for the founders' review; on the review page only, not yet on `/`
inputs: the founders' message of 2026-12-20 (carry the app's hover, button, accordion and micro-interaction language to the marketing page, consistently, without exaggeration); `09-motion.md`; `components/Button.md`, `components/Disclosure.md`; `12-design-system.md` §7 item 9 (D31)
grounding: WCAG 2.4.7, WCAG 2.5.8, WCAG 2.3.1; `[D:HIG-MOTION]`

Nothing new was invented. Every state on the site is one the app already has, with the app's tokens (`src/styles/tokens.css`) and, where possible, the app's own code. Only controls get states: the plans, the commitments and the windows are not controls, so they do not respond to the pointer.

## 1. Ways in: the app's button

`site/src/components/action/Action.tsx` renders a plain anchor with the app's button recipe (`button.css`, `buttonAttributes`), at the large size:

- **Hero:** ink (`primary`) and `outline`.
- **Institutions:** Royal Blue (`accent`).
- **Closing:** `accent` and `outline`; the hand-drawn lines still find them through `data-line-to`.

It brings everything the app's buttons have:
- the color settling on `motion.control` (300 ms);
- the press settling to 97% on `motion.press` (150 ms), with the 44 px target counter-scaled so it never shrinks (`09-motion.md` §4.8);
- the 2 px focus ring;
- the forced-colors edge;
- the reduced form: colors change at once and nothing scales.

It works before the page's scripts run. The site's own `.home-action` and the review page's `.review-button` were removed.

## 2. Text links

`.home-link` (Compare plans, privacy, the plans' status link) and the footer's links:
- **Underline:** the link's own color at 40%, deepening to the full color under a fine pointer on `motion.link-color` (150 ms, `ease.standard`). The footer's underline draws in from nothing, as before.
- **Focus:** the app's 2 px focus ring.
- **Forced colors:** `LinkText`.
- **Reduced motion:** an instant change.

## 3. Questions: the Disclosure and the sliding highlight

`site/src/components/home/Questions.tsx` replaces the `details` rows.

**Structure.** Each question is a Base UI Collapsible, the primitive the app's Disclosure is built on. Its trigger is a button inside an `h3`.

**Motion, the Disclosure's (`components/Disclosure.md`):**
- the chevron turns to face up on `motion.chevron` (200 ms);
- the answer opens to its height and closes on `motion.resize` (240 ms).

**The sliding highlight.** The questions are a set of sibling options, so under D31 one highlight slides beneath them as the pointer or the keyboard moves (`ItemHighlight`, `09-motion.md` §4.10). Its values and behavior are unchanged; it has the list rows' corners and is inset from the hairlines.

**Find in page.** Closed answers are in the server-rendered HTML (plain `hidden` until the scripts run), then hidden until found. A browser's find opens the question it lands in.

**Reduced motion.** The chevron and the panel change at once, and the highlight is placed without travelling.

**Forced colors.** The highlight is not drawn; the focus ring is `Highlight`.

## 4. The hero showcase's playback control

- **Color and press:** the app's control color and press. The control is its own 44 px target, counter-scaled in the same way.
- **Hover:** only under a fine pointer.
- **Icon change:** play, pause and replay change through the app's `ButtonContent`. The new icon grows from a quarter of its size out of a 2 px blur (`motion.button.content`, §4.9).
- **Reduced motion:** the control is not drawn, because the showcase does not play.

## 5. Sound

The site stays silent. The showcase already turns the app's cues off for the whole page (`showcase/silent.ts`, `keepSilent`, which sets `setAccountSoundsEnabled(false)`; called by the hero's showcase and, since `44-site-header.md`, by the narrow menu), because the site has no setting to turn them off. These new controls make no sound either. Adding sound to the site is a founder decision; this change does not make it.

## 6. Verified, and not

**Rendered and inspected (2026-12-20)** with `C:\w\wf-tools\interact.cjs` (Playwright) against the development server:
- **Engines:** Chromium, WebKit and Firefox, in English.
- **Also in Chromium:** Arabic; reduced motion; forced colors.

**Checked:**
- **Buttons:** hover and press colors; the press scale (0.97) and its release.
- **Playback control:** the icon morph layer during a change.
- **Highlight:** glides between questions, fades in place on arrival, fades out on leave, and follows Tab.
- **Answers:** open to their height with the chevron at 180°; Enter opens a question; a `beforematch` opens its question.
- **Link underline:** 40% at rest, full under the pointer.

The only console error was Firefox's refused plans request, expected with no backend running.

**Tooling:** `pnpm lint`, the site's typecheck and its 98 tests pass.

**Not verified:**
- a real phone (touch: no hover, a tap lights the highlight on the row tapped);
- a screen reader;
- find-in-page by hand.


Screen-reader, real-phone and low-end-device checks are not required for the site (`38-site-structure.md` §9.1).