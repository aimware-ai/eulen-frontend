# Component spec: Split Bar

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-03, under D30), in `src/components/split-bar/`, live in the design playground at `/preview#split-bar`.
inputs: founder instruction of 2026-12-03 (a Split Bar after Morphin's, native to Eulen); `research/2026-12-03-split-bar-study.md`; D30 (interface charts drawn by the client from props); 06-color.md §5.1 to §5.3 and §5.7; 04-type.md §2.1; 09-motion.md (`motion.resize`, `motion.number`, `motion.feedback`; §6 transform and opacity only); 15-sound.md §4 and §5; 12-design-system.md §2 and §8; `components/BarChart.md` (the keyboard model of a row of marks, the empty state), `components/UsageMeter.md` (parts in one capsule, slid on `translate`), `Button.md`; CLAUDE.md §4 to §6
unknowns: the screen that will first use it (03-ia-map.md is not written). Which of Eulen's numbers it shows is a page's decision, not the component's
grounding: WCAG 2.2 (1.1.1, 1.3.1, 1.4.1, 1.4.3, 1.4.11, 2.1.1, 2.4.7, 2.5.8, 4.1.2, 4.1.3), WAI-ARIA 1.2 (`list`, `listitem`, `button` with `aria-pressed`, `aria-expanded`), HIG-RTL (fetched 2026-12-03 for the Bar Chart: progress and order reverse in right-to-left; digits never do), the dataviz method (one series per color slot, a 2 px surface gap between neighbours, every value in words, a data equivalent)

## Purpose and admission

**Used for:** one whole split into parts, read as shares in one row at the top of a card or a page: study time by course, sources by type, questions by topic. Point at a part for its exact figures; take a part out of the picture from the legend and the rest stretch to fill the bar; change a filter or a period and each part moves to its new share. Values come from props alone; the bar knows nothing of where they come from (D30) and computes no business rule (CLAUDE.md §1.1).
**Not for:** a trend over time (the Bar Chart), an allowance and what is left of it (the Usage Meter), values that can be negative, or many more than eight parts, which a single bar of shares hides (the legend copes, the reader does not).
**Primitive:** plain elements. The bar is an ordered list whose items are its parts, each a focus stop that reads its numbers, as the Bar Chart's bars; the legend is a list of native `button`s with `aria-pressed`. The total is the shared `RollingNumber`; the "Show all" step is Eulen's `Button`. Motion is CSS transitions on `translate` and colors (09-motion.md §6).

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `title` | `string` | required | names the bar, visibly and for assistive technology |
| `description` | `string` | — | a line of context under the title |
| `segments` | `{ id, label, value, series? }[]` | required | the parts, in drawing order from the reading start; `id` is stable across updates, so a part keeps its place, its color and its legend entry and moves from its old geometry to the new; `series` (1 to 6) pins a part's color |
| `format` | `Intl.NumberFormatOptions` | — | how values are written, in the interface's language and digits; a `unit` style writes the unit in the words ("9.5 hr") while the rolling total stays bare |
| `formatQuantity` | `(value) => string` | — | writes a value with a unit `Intl` does not name, through the page's own plural message ("1,240 cards", "١٬٢٤٠ بطاقة") |
| `totalLabel` | `string` | "Total" | what the readout's figure is while no part is highlighted ("Total hours") |
| `hidden` / `defaultHidden` / `onHiddenChange` | `string[]` / `string[]` / `(hidden) => void` | — / `[]` / — | the parts turned off: held by the page, or by the bar from `defaultHidden`; called after each legend press |
| `legend` | `boolean` | `true` | the legend under the bar |
| `status` | `idle`, `pending`, `error` | `idle` | pending while values are on their way; error when they could not load (12-design-system.md §2) |
| `empty` | `{ message, action? }` | required | what shows when no part is above zero: an honest sentence and a next step, never an empty bar |
| `error` | `{ message, action? }` | a general sentence | what shows with `status="error"`, usually with a "Try again" Button |

`empty` and `error` have the Bar Chart's message shape, written here rather than imported, so the two charts stay independent. Every sentence is a whole catalog message with named placeholders (`splitBar.*` in `src/lib/i18n/messages.ts`, English and Arabic, with Arabic's six plural forms where it counts). A page sets only the words it owns: the title, the description, the parts' names, the total's label and the unit.

## Behavior

**Values: zero, negative, empty.**
- A value that is not a finite number, or is negative, is not a part of a whole: it is left out of the bar, the legend, the total and every share. A page that needs to show a loss or a net change uses another chart.
- A part of zero is listed in the legend at "0.0%" and can be turned off like any other, but draws nothing and is not a focus stop in the bar.
- No part above zero (no parts, only zeros, or every value left out) is the empty state: the page's sentence and next step, never a bar of nothing.
- Every part above zero turned off is the all-hidden state, which is not empty: the empty track says "Every part is hidden" with a "Show all" button, and the legend stays, so any part can be turned back on.

**Shares.** A part's share is its value over the sum of the visible parts. Shares are written as percentages with one decimal (Morphin's precision), in the interface's digits; a share above zero but under 0.1% reads "under 0.1%" rather than a false "0.0%". Rounded shares may add up to 99.9% or 100.1%; nothing is forced to add up, because that would misstate a part.

**Drawing.** Parts run from the reading start (the right in Arabic) in the order given. Each is a pale tint of its series, so its words read in the primary ink, and ends in 0.1875 rem of the series itself, then 2 px of the page before the next part (06-color.md §5.3's gap). A part above zero is never drawn narrower than 6 px, so it can be seen and pointed at; that sliver is taken from the other parts in proportion, unless the bar is too narrow to give every part one.

**Series.** The first part takes slot 1 (Royal Blue), the next slot 2 and so on (06-color.md §5.1). Past six the slots come round, each round with stripes of the page: 45°, then 135°, then both (§5.3), on the bar and on the legend's swatches alike. A part's `series` pins its slot, unstriped, for pages that keep a category's color across views.

**Words in the bar.** A part shows its name and its share where both fit, its share alone where only that does, and no words below that: they are measured as laid out, in the interface's font, and the part's words are then always in the legend, the readout and its accessible name. There is no second row of labels under the bar (study §3).

**Highlight.** Pointing at a part (a fine pointer), focusing it, or pointing at or focusing its legend entry highlights it:
- the readout above the bar becomes the part's swatch, name, share (large) and "{value} of {total}";
- the part deepens and widens by 4.5% of the bar, or as far as its name and share need, up to 80%; the others pale and give way in proportion, so the part only grows on both sides and never slips from under the pointer;
- the highlight ends when the pointer leaves and nothing inside the bar or legend holds focus.

**Legend.** One entry per part, in order, each a toggle: swatch, name, share. An entry turned off shows an empty swatch, its name struck through and the word "Off" (meaning never by color alone). With more than eight parts the legend lists the first seven, plus any part turned off, and keeps the rest behind "Show {count} more" (`aria-expanded`), which becomes "Show fewer". The bar always draws every part.

**Updates.** A part keeps its element while its `id` stays, so new values move it from where it stands to its new share; a new target mid-flight continues from where the edges are (CSS transitions retarget). After the first draw, a part that joins grows from nothing where it stands; a part that leaves the data disappears at once and the rest move to fill its place. A part turned off closes where it is.

## States

| State | What shows |
|---|---|
| Parts | the title and line; "Total" (or the page's label) and the rolling total; the bar; the legend |
| A part highlighted | the readout reads it; it deepens and widens; the others pale; its legend entry turns to the primary ink |
| A part off | its legend entry off (empty swatch, struck through, "Off"); it closes; the rest stretch; the total and every share follow |
| Every part off | the empty track with "Every part is hidden" and "Show all"; the legend, with every entry off |
| One part | it fills the bar; highlighting does not widen it |
| Many parts | the slots come round with stripes; slivers of 6 px; the legend's first seven and "Show {count} more" |
| Pending, values shown | `aria-busy`; the bar pales (each part's tint to 10%, its edge to 30%) with its words at full contrast; the legend is unchanged, so a loading swatch is never mistaken for an empty "Off" one; the readout is the ring spinner and "Loading" |
| Pending, no values yet | the title, the readout's loading line, and the empty track holding the bar's place, so nothing jumps when values arrive |
| Failed | the page's message (or "These numbers couldn’t load.") with `circle-alert` in `color.status.failure`, and its next step, in the bar's place |
| Empty | the page's message and next step in the bar's place; no readout |

## Anatomy and measurements

Morphin's measurements, taken from its live documentation (study §1), in Eulen's tokens:

| Part | Measure |
|---|---|
| Header | the title (`subhead`, SemiBold) and its line (`footnote`, secondary); the readout at the inline end, aligned to the bottom, wrapping under the title when narrow; it holds `title-3`'s line height in every state |
| Readout | the label (`footnote`, secondary), the figure (`title-3`, SemiBold, tabular, rolling); highlighted, a 0.75 rem swatch, the name (`footnote`, primary), the share (`title-3`) and "{value} of {total}" (`footnote`, secondary) |
| Bar | 2.5 rem tall, a capsule on `color.chart.track`; 0.75 rem gap below the header |
| A part | its tint; a 0.1875 rem end of the series and a 2 px gap of `color.chart.surface` (none at the bar's end); words in `footnote`, the name Regular and the share SemiBold, 12 px in from its start, 6 px apart, 13 px clear of its end |
| Legend | a wrapping row; each entry a 44 × 44 px target at least, 0.5 rem padding, a 0.75 rem swatch painted as the part (tint and full-color end), the name (`color.chart.label`) and the share (SemiBold, primary) 0.375 rem apart |
| Empty, failed | the message (`subhead`) at most 40 ch, the next step beside or under it, at least the bar's height |

## Color

| Draws | Token | Value |
|---|---|---|
| A part's end, a swatch's edge | `--color-chart-series-1` … `-6` | 06-color.md §5.1 |
| A part's fill | `color-mix(in oklab, series 28%, color.chart.surface)`; highlighted 44%, while another is highlighted 14%, loading 10% | the tints are component tokens (`--split-bar-tint`, `-active`, `-quiet`) |
| Gap, stripes | `--color-chart-surface` | `color.background` |
| Track | `--color-chart-track` (with `--color-chart-track-edge`) | `color.fill`; a control edge with more contrast |
| Words in a part, the figure | `color.text.primary` | |
| Legend names, readout labels | `--color-chart-label`, `color.text.secondary` | |
| Failure icon | `color.status.failure` | |

Measured (WCAG 2 relative luminance, from the token values, mixed in OKLab as the browser does, 2026-12-03), the lowest of the six series in each appearance (light, dark, light with more contrast, dark with more contrast): primary text on a part at rest (28%) 9.23, 10.50, 10.60 and 12.40:1; on a highlighted part (44%) 6.51, 7.24, 7.47 and 8.37:1, so the more-contrast floor of 7:1 holds; on a pale part (14%) 12.22, 13.95, 14.03 and 16.20:1; on a loading part (10%) higher still. Each part's end is its series at full strength, 3.13:1 or more against the page in every appearance (06-color.md §5.1), which is what carries the part's boundary (WCAG 1.4.11); the tint is a ground for words, and every value is in words. Neighbours stay apart by their gap and their ends, and the legend's words and order (06-color.md §5.3).

**Forced colors:** the bar and parts `Canvas`, each part's end `CanvasText` with a `Canvas` gap, words `CanvasText`; the highlighted part `Highlight` with `HighlightText`; swatches `CanvasText` (an entry off: `Canvas` with a `CanvasText` edge); focus `Highlight`; the failure icon `CanvasText`. Parts are then told apart by their ends and the words.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Parts to new places (new values, a part off or on, a highlight widening) | `translate`, `motion.resize` (240 ms, `--ease-out-strong`); each part is a full-width layer slid so it ends where it should, earlier parts on top, inside the capsule that clips them, and its words slide with it | instant |
| A part joining after the first draw | grows from nothing where it stands (`@starting-style`, the same transition) | instant |
| Words appearing in a part | fade in on `motion.feedback` after a `motion.feedback` delay, once the part has begun to move; words that no longer fit leave at once | instant |
| Highlight and loading | a part's fill and its edge on `motion.feedback` | instant |
| The total | rolls (`motion.number`) | instant |

Nothing moves on its own: every movement answers new values, a legend press or the pointer. The readout of a highlighted part appears at once and does not roll (09-motion.md §2: frequent interaction gets no decorative motion).

## Sound

A legend press plays `toggle`, subtle, back when turning a part off (15-sound.md §4, as a filter chip); "Show all" plays `toggle`, subtle; "Show more" and "Show fewer" play `open` and `close`, subtle. The total rolls with `count`, subtle, when the page's values change, and silently when a legend press changed it, so one moment is heard once (§5). Highlighting is silent.

## Accessibility contract

- **Roles and names:** a `figure` named by the title. The bar is an ordered list named by the title and described by the total ("Total hours: 23.5 hr"); each part above zero and visible is a list item named by its words: "Cell Biology: 40.4%, 9.5 hr of 23.5 hr". Parts off or at zero are drawn closed and hidden from assistive technology. The readout and the words inside the bar are hidden from assistive technology, because the items and the description say the same. The legend is a list named "Parts of {title}" of toggle buttons (`aria-pressed`), each named by its visible words ("Calculus 12.8%", "Calculus Off"), so voice control can say them.
- **Keys:** Tab reaches the bar once (its first part, then the last focused) and then each legend entry. In the bar, Left and Right follow the reading direction, Down and Up go to the next and the previous part, Home and End go to either end; the part focused is highlighted and read. Enter and Space on a legend entry turn its part off or on; "Show all" and "Show more" are buttons. Parts in the bar are reading stops that do nothing when activated, so they keep the list item's role (the lint's interactive-role rules are waived on those lines with that reason); turning a part off is the legend's job, where the control says what it does.
- **Focus:** the bar draws a 2 px `color.focus` ring around itself while one of its parts holds keyboard focus, and that part is the highlighted one; each legend entry draws its own ring.
- **Live:** one polite `output`, a sibling of the figure so its `aria-busy` cannot hold it back: "Loading" once when values are on their way and the total once they settle; after a legend press "Cell Biology hidden. Total hours: 14 hr" or "… shown. …"; "Every part is hidden" when the last goes; "Every part shown. …" after "Show all". Nothing on first draw, and never per digit.
- **Direction (HIG-RTL):** in Arabic the parts run from the right, the words in each part sit at its right, the arrows turn with them and the legend reads from the right; digits keep their order inside each number.
- **Large text:** type in rem and the bar's height in rem; the header and the legend wrap rather than clip; words that no longer fit in a part leave for the legend and the readout, never truncated.
- **Targets:** each legend entry and "Show more" is at least 44 × 44 px; "Show all" is an Eulen Button with a 44 px target. The parts in the bar are reading aids, not actions.

## Tests

`src/components/split-bar/split.test.ts` (17): which values take part; shares; series slots and stripe rounds, and a pinned slot; widths at rest, widened by a step or by the words' need up to the cap, growing only on both sides, not for a lone part, a zero or before measuring; slivers held to 6 px from the rest, the highlighted part kept as wide as its words need, nothing when the bar is too narrow; ends; fit with its sub-pixel tolerance. `src/components/split-bar/SplitBar.test.tsx` (21): names, description and items' words; ends and stacking; zero listed and not drawn, negative and invalid left out; "under 0.1%"; a legend press with its shares, total, announcement and sounds, and back; the page holding what is off; every part off and "Show all"; empty; failed with the page's words and the general sentence; loading before values, then the total said; one tab stop, arrows, Down, Home and End, turned in Arabic; the readout and the widening on focus, and the highlight following focus into the legend; the legend's pointer highlight; a part keeping its element across new values; Arabic words and Arabic-Indic digits; the long legend, the part off past its limit, and stripes; one cue for a press; fit by measured words; no legend; a single part. `e2e/split-bar.spec.ts` (Chromium, Firefox, WebKit): the playground's bar read in full; pointing reads and widens a part; the legend turning a part off and on; the keyboard and the bar's focus ring; a period change through pending with each part keeping its element; Arabic from the right with Arabic-Indic digits; the long legend; the states; 44 px targets; reduced motion; forced colors (Chromium); 320 px with no sideways scroll in both languages; nothing running at rest (no re-render, no resize callback for its elements, no motion but the loading rings, over 3 s); axe in both languages.

## Owner and version introduced

Introduced on 2026-12-03; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
