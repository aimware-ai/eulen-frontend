# Study: refining the Bar Chart against Morphin's

status: complete 2026-12-04
inputs: founder instruction relayed on 2026-12-03 to refine and reinforce the existing Bar Chart against Morphin's (morphin.dev), matching its look, behavior and UX as closely as Eulen's identity allows, and to cover single and multiple series, values above, below and at zero, comparisons, bounds and ranges, missing and empty data, large values, long labels, loading, failure and dynamic formatting; Morphin's Bar Chart page (`/docs/components/bar-chart`, read 2026-12-04); Morphin's source as its CLI installs it; `research/2026-12-03-bar-chart-tabs-study.md` (the first study, whose decisions stand unless this one says otherwise); the dataviz method's mark specs; 06-color.md §5
unknowns: none that blocked the work

Evidence behind the 2026-12-04 revision of `components/BarChart.md`. Nothing was copied and nothing became a dependency.

## 1. How the source was read

Morphin's CLI (`morphinui` 0.1.2, read in full first: no install scripts, no dependencies) is a thin wrapper that adds its registry to a project and runs `shadcn add` against `https://morphin.dev/r/{name}.json`. Running it would have let shadcn install GSAP and `class-variance-authority` into a scratch project with their install scripts unread, so the two registry items the CLI fetches for the chart (`bar-chart`, `rolling-number`) were fetched directly into a scratch folder outside the repository (`Desktop\aimware\_morphin-ref`), their files read as text and never run, and the folder deleted afterwards. The files: `bar-chart.tsx`, `bar-chart-variants.ts`, `bar-chart-motion.tsx`, `rolling-number.tsx`, `rolling-number-variants.ts`, `rolling-number-motion.ts`.

## 2. What was observed

- **Admission.** "One nonnegative series"; Morphin's page sends signed values, stacked series and multiple axes elsewhere. Rows that are not finite and zero or more are dropped.
- **Sizes.** `sm`, `md` (default), `lg`: plot 128, 176, 240 px; bars from 20, 28, 36 px wide up to 52, 64, 80 px, filling their column; gaps 8, 10, 12 px; corners capped at 16 px. The axis is 40 px wide, 12 px from the bars, its numbers `text-xs`, right-aligned; a name sits 8 px under its bar, `text-xs`, truncated.
- **Header.** The title is small and muted (`text-sm`); the value large (`text-2xl`, medium weight). Pointing at a bar cross-fades the title into that bar's name, and the value rolls to the bar's value; the description (a change badge) fades out. The swap is opacity and a 2 px blur over 200 ms, with both texts mounted in one grid cell, so nothing jumps.
- **Scale.** `max` is a preferred top that grows to include every value and tick, so no bar is clipped; `ticks` sets the axis numbers; `formatTick` writes them by hand. By default the ticks are 0, half and the top, in compact notation, and they roll to new values like the summary.
- **Marks.** One color for the series, or a color per row; the pale track at 5% of the foreground.
- **Interaction.** A fine pointer over a column fades in a 1 px ring 2 px around its bar and dims the others to 55% over 250 ms. Touch and keyboard have no per-bar reading: on narrow screens the plot is a focusable scroll region.
- **Accessibility.** The plot is hidden from assistive technology; a visually hidden table lists every category and value, with column names the page supplies.
- **States.** An empty line ("No data yet"). No loading, no failure, no limit, no missing values.
- **Motion.** GSAP tweens a bar's `height` over 400 ms (`cubic-bezier(0.45, 0, 0.15, 1)`); numbers roll over 550 ms. Digits are recognized as ASCII 0 to 9 only.

## 3. Taken in this revision, and how Eulen writes it

| From Morphin | In Eulen |
|---|---|
| The `md` plot, 176 px | the regular plot grows from 160 to 176 px (11 rem) |
| A 10 px gap between columns, 12 px from the axis, a name 8 px under its bar | the same, in Eulen's spacing tokens |
| A large summary figure (24 px) | `title-2` (22 px), Eulen's nearest step, up from `title-3` |
| The header's reading cross-fades in place, both texts mounted in one cell, 2 px blur | the summary and the reading cross-fade in one cell on `motion.text` (out 150 ms, in 200 ms 60 ms later, 2 px blur); the reading keeps its words while it fades out. A new token, `--motion-text-out`, carries the 150 ms 09-motion.md already specified |
| Axis numbers that roll to a new scale | the same, through the shared `RollingNumber`, silent so one change is heard once |
| `max` that grows to fit, and `ticks` | `max` and `ticks`, with the same growth rule; `limit` keeps its meaning and wins where both are given |
| The others dimmed while one bar is pointed at | kept (45%, `motion.feedback`), for focus as well as the pointer |

## 4. Not taken, and why

| Morphin | Eulen | Reason |
|---|---|---|
| Bars that widen to 64 px with corners capped at 16 px | 24 px capsules, full pill | the dataviz cap of 24 px, and Eulen's capsule (the Switch's and Slider's) is its identity; a 64 px pill would be a blob, and a 16 px corner a second shape |
| The bar's value rolls in the header on hover | it appears at once | frequent interaction gets no decorative motion (09-motion.md §2) |
| A ring around the bar pointed at | the others step back | nothing drawn around a mark (dataviz) |
| The title replaced by the bar's name | the title stays; the name takes the summary label's place | the title names the figure for assistive technology and in 06-color.md §5.2 keeps `color.text.primary`; replacing it would leave a chart unnamed on screen |
| A muted title | `color.chart.title` (`color.text.primary`) | 06-color.md §5.2 |
| Names truncated with an ellipsis | names wrap under their bar up to 7 rem and are never clipped; the row scrolls | WCAG 1.4.4 and 1.4.10; Arabic names are longer |
| A color per row | the chart series' fixed order | color follows the series, never a row or a rank (06-color.md §5.1) |
| A hidden table, a plot hidden from assistive technology | named list items that are also the keyboard's stops | every value reachable by keyboard and screen reader (first study, §3) |
| Nonnegative only; dropped rows | below zero, missing values and up to six series (§5) | the founder instruction, and pages that need them (a change from last week, a day without a quiz, this week against last) |

## 5. What Eulen adds beyond Morphin

- **Below zero.** The scale's bottom is the round number below the lowest value; the track spans the whole scale, split at the zero line into two sides that each clip their bar, so the bar's end at zero is square and its far end round, and it still moves by `translate` only. A zero line in `color.chart.axis` runs through every column and gap (dataviz: bars grow from a single baseline).
- **No data.** `null` keeps its row and draws an empty dashed outline in `color.chart.axis` (3:1 or more in every appearance) instead of the solid track a zero stands on, and is read as "no data". Saying zero for a day with nothing recorded would be a false statement about the student (CLAUDE.md §6 item 3).
- **Series side by side.** Up to six, in the chart series' fixed order, as bare bars 2 px apart on the zero line with a key under the chart. They take no track: series 2, 4 and 6 fall below 3:1 on `color.fill` (06-color.md §5.1), which WCAG 1.4.11 would fail. The key's order, a bar's place in its group and the reading's words tell series apart without color; in forced colors every other series becomes an outline, as its swatch does.
- **Failed.** `status="error"` with the page's words and next step in the plot's place, announced once, summary hidden; distinct from empty.
- **Dynamic formatting.** `format` may change with the data (minutes for a week, hours for a month), and the rolling number turns by digit, not by formatter, so the change rolls.
- **A sign where the language puts it.** The shared rolling number drew a sign inside its left-to-right digit run, which put Arabic's sign on the wrong side ("+٠٫٢٥" where `Intl` and the browser write "٠٫٢٥+"), contrary to its own documented contract. Signs now stay outside the run, and the number keeps its digits when a sign appears. No earlier caller formatted a sign, so nothing else changed.

## 6. Verified

Rendered in Chromium and WebKit, in light and dark, each with standard and more contrast, in English and Arabic, with forced colors emulated, at 320 px and with the root font at 200%; the pointer and keyboard readings of a comparison, a value below zero and a missing value were looked at in both languages. The Arabic sign was compared against the browser's own rendering of the same `Intl` string.
