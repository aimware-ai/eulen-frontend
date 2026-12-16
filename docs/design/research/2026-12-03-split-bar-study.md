# Study: Morphin's Split Bar

status: complete 2026-12-03
inputs: founder instruction of 2026-12-03, which names Morphin's Split Bar (morphin.dev, a "Max" component) as the mandatory reference for a native Eulen component; Morphin's documentation page `/docs/components-max/split-bar`, read in full on 2026-12-03 as text and as the live page in Chrome; its live examples (support tickets by channel, with period tabs; revenue by plan, in a currency) measured in the browser: the rendered structure, computed styles, clip geometry before and after pointing at a part, the legend's states before and after a part was turned off, and the readout in each; `research/2026-12-03-usage-meter-study.md` and `research/2026-12-03-bar-chart-tabs-study.md` for Morphin's other charts
unknowns: **Morphin's source for this component was not read.** It is a paid "Max" component (`npx morphinui@latest add split-bar-pro` needs a signed-in Lifetime account), so nothing was installed or copied; its timings beyond what the page states and the computed styles show, and its keyboard behavior beyond its documentation, are known only as far as the live page shows them. Eulen's component is written anew on Eulen's tokens, rolling number, Button, CSS and architecture

Evidence behind `components/SplitBar.md`. Nothing was bought and nothing became a dependency.

## 1. What was observed

From the documentation's text and API table, and the live examples measured in Chrome:

- **Composition:** a title (14 px Medium) and a muted line under it at the start; at the end, aligned to the bottom, the readout: "Total" muted and the figure (about 18 px, Medium, rolling) with a unit word ("6,535 tickets"). Under it the bar, then the legend.
- **Bar:** 40 px tall, a capsule (`border-radius: 999px`, `overflow: hidden`), `touch-action: pan-y`; it is one focusable group (`role="group"`, `aria-roledescription="split bar"`, `tabindex="0"`) whose name lists every share ("Support tickets by channel. Email 42.5%, Chat 29.5%, … Arrow keys read a segment. Enter hides it.").
- **Parts:** each a full-width absolutely positioned layer cut to its share with `clip-path: inset(0 calc(57.46% + 3px) 0 0% round 4px)`, so each part has 4 px inner corners and a 3 px gap before the next. Its fill is its color at 52% alpha; a 3 px stripe of the full color stands at its end edge. Inside, a label run with 12 px padding: the name at 85% white, the share in Medium white.
- **Words in a part:** name and share where both fit ("Email 42.5%"), the share alone where only it does ("13.5%"), nothing below that; those parts' names and shares then sit in a row under the bar, each joined to its part by a thin line ("Social 3.7%", "Other 1.5%").
- **Pointing at a part:** the part's fill rises from 52% to 70% alpha, the others fall to 38%; the part widens, Help center from 9.3% of the bar to 22.7%, enough for "Help center 9.3%", and the others give way in proportion. The readout becomes a dot, the name, the share large ("9.3%") and the value ("610 tickets"). The documentation states a 4.5% widen "or enough to fit its name", and 0.4 s for a small widen, up to 0.7 s for a hidden part, on "a soft S-curve with no overshoot"; the computed fill transition was `0.3s cubic-bezier(0.45, 0, 0.15, 1)`.
- **Legend:** toggle buttons (`aria-pressed`), 32 px tall, 12 px text, 12 px inline padding, in a wrapping row; a round swatch, the name (muted) and the share (bold). Turning Email off: an outline-only swatch, the name struck through, the word "Off"; the total became 3,755 and every share was recomputed over what was left (Chat 29.5% → 51.4%). The documentation: one part always stays on, and turning off the last one shakes its entry and announces why.
- **Keyboard (documented):** Tab to the bar, then through the legend; Right or Down and Left or Up step the highlight; Home and End; Enter or Space turns the highlighted part off; Escape drops the highlight.
- **API:** `segments` (`{ id, label, value, color? }`; zero and negative values dropped; a part keeps its place while its id stays), `title`, `description`, `format`, `unit`, `totalLabel`, `hidden`, `defaultHidden`, `onHiddenChange`, `legend`, `locale` (fixed at `en-US` by default), `label`. Six palette colors in data order, the last two grays. Shares always one decimal.
- **When to use (its own words, summarized):** a share-of-total summary in one row; sometimes the exact figure, sometimes a category out of the picture; a mix that moves into a new split. Not for trends, negative values or more than about eight parts.

## 2. Taken, and how Eulen writes it

| From Morphin | In Eulen |
|---|---|
| One bar that is always the whole; title, line, readout, bar, legend, in that order and those measures (40 px bar, 12 px label padding, 3 px end edge) | the same composition on Eulen's type roles and tokens; the bar 2.5 rem so it grows with text size |
| A tinted fill with the full color at the part's end | each part a tint of its chart series mixed with the page (28%, 44% highlighted, 14% while another is), ending in 0.1875 rem of the series and 2 px of the page |
| Name and share, the share alone, or no words, as the part narrows | the same three steps, measured from the words as laid out in the interface's font |
| Pointing widens the part by 4.5% or enough for its name; the others pale and give way | the same rule, capped at 80% of the bar, and proven to grow the part only on both sides so it never slips from under the pointer |
| The readout: total by default, or the part's name, share and value | the same, with the total beside the value ("6.5 hr of 23.5 hr"), as the brief asks |
| Legend toggles with `aria-pressed`; off shown by an empty swatch, struck-through name and "Off" | the same, with 44 × 44 px targets |
| Shares over the visible parts, one decimal | the same, and "under 0.1%" for a share that would round to a false zero |
| `hidden` / `defaultHidden` / `onHiddenChange`, `legend`, `totalLabel`, `description`, `format` | the same props |
| Stable ids: a part moves from its old split to the new | the same, by React key; CSS transitions retarget mid-flight from where the edges are |

## 3. Not taken, and why

| Morphin | Eulen | Reason |
|---|---|---|
| Parts cut with an animated `clip-path` | every part a full-width layer slid on `translate`, earlier parts on top, inside the capsule that clips them (the Usage Meter's way) | transform and opacity only (09-motion.md §6); the cost is square inner corners where Morphin rounds them 4 px |
| A resize of 0.4 to 0.7 s on an S-curve | `motion.resize`, 240 ms, `--ease-out-strong` | Eulen's token for a mark moving to a new size; frequent interaction stays brief (09-motion.md §2) |
| Its own palette: four hues, then two grays | the chart series 1 to 6 (06-color.md §5.1), coming round with stripes past six (§5.3); a part's `series` pins its slot | Royal Blue leads a chart Eulen draws; a gray would read as "no data"; a color slot never names a state |
| `color` as any CSS color | `series` 1 to 6 | no raw values outside the tokens (CLAUDE.md §4.1) |
| White words on a 52% tint on a dark page | primary ink on a pale tint, measured in all four appearances (6.51:1 or more; 7.47:1 or more with more contrast) | text contrast in light, dark and more contrast (WCAG 1.4.3) |
| Outside labels in a row under the bar, joined by lines | none: a part too narrow for its share keeps its words in the legend, the readout and its accessible name | the legend already lists every name and share, so a second row says it twice (CLAUDE.md §4.2, parsimony) |
| One focusable group with a custom role description, whose name lists every share | an ordered list of the parts, each a focus stop named by its words, one tab stop for the bar (the Bar Chart's model), described by the total | each part is read when it is reached, in Eulen's established pattern; no invented role in either language |
| Enter or Space on the bar turns the highlighted part off | only the legend turns parts off; a part in the bar is a reading stop | an action belongs on a control whose role says it (the legend's toggle buttons), not on a list item |
| Escape drops the highlight | the highlight follows focus and the pointer, and ends when both leave | nothing is left highlighted that nothing holds |
| One part always stays on; the last one refuses with a shake | every part may be turned off: the empty track says "Every part is hidden" with "Show all", and the legend stays | undo over refusal; a state the student can reach and leave, never a control that resists (CLAUDE.md §4.3) |
| Zero and negative values dropped alike | negative and non-finite values left out; zero listed at 0.0% and drawn as nothing | a category with none is still a category; a negative is not part of a whole (SplitBar.md §Behavior) |
| `unit` as a fixed word | `format` for units `Intl` names, `formatQuantity` for others, and the total's label in the page's words | a fixed word cannot take Arabic's six plural forms |
| `locale` fixed at `en-US` | the interface's locale, with Arabic-Indic digits in Arabic | FRONTEND_TECH_STACK.md §5.4 |
| No loading, empty or failed state | `status` (`idle`, `pending`, `error`), `empty` and `error`, in the Bar Chart's message shape | every state is designed (12-design-system.md L10) |
| Tailwind, Morphin's chart primitives | plain CSS on Eulen's tokens, `RollingNumber`, `Button`, Lucide | the stack and Eulen's identity (FRONTEND_TECH_STACK.md; CLAUDE.md §4.1) |

## 4. What Eulen adds

- **Component:** `src/components/split-bar/` (`SplitBar.tsx`, `split.ts` for the arithmetic, `split-bar.css`), with 38 unit tests, and `e2e/split-bar.spec.ts`.
- **Playground:** `src/preview/SplitBarSection.tsx`, six specimens: parts of a whole with periods, formats and units, narrow parts and a zero, many parts, one part, and the states.
- **Documents:** `components/SplitBar.md`; 12-design-system.md §8; 06-color.md §5.7; 15-sound.md §4 and §9; the index and the README.
- **No new token values:** the series, surface, track and label tokens are used as they are; the three tints are component-tier mixes of them.
