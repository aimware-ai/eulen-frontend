# Component spec: Bar Chart

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-03, D30), in `src/components/bar-chart/`, live in the design playground at `/preview#bar-chart`. Refined on 2026-12-04 against Morphin's current Bar Chart (`research/2026-12-04-bar-chart-refinement-study.md`): values below zero, missing values, up to six series side by side, a scale the page can set, a failed state, Morphin's proportions, and its header that changes in place.
inputs: founder instruction of 2026-12-03 (D30: interface charts are drawn by the client, from any source of numbers); `research/2026-12-03-bar-chart-tabs-study.md`; `research/2026-12-04-bar-chart-refinement-study.md`; 02-direction.md §5 ("no persuasion by numbers"); 06-color.md §4 rule 4 (limits are warnings), §5.1 to §5.3 (series, structure, telling series apart) and §5.7; 04-type.md (tabular figures); 09-motion.md (`motion.resize`, `motion.number`, `motion.text`); 15-sound.md §4; `components/Tabs.md`, `Slider.md`, `Switch.md`, `Card.md`; CLAUDE.md §4–§6
unknowns: the screens that will use it (03-ia-map.md; the founders named usage limits on a settings page, and daily, weekly and monthly study activity)
grounding: WCAG 2.2 (1.1.1, 1.3.1, 1.4.1, 1.4.3, 1.4.11, 2.1.1, 2.2.2, 2.4.7, 4.1.2, 4.1.3), HIG-RTL (fetched 2026-12-03: reverse the positions of items in chronological order; reverse numerals that show order or progress, never the digits of a number), the dataviz method (one series needs no legend, two or more always have one; a 2 px surface gap between touching bars; bars grow from a single baseline; hover and focus on every mark; a data equivalent)

## Purpose and admission

**Used for:** the student's own numbers across days, weeks, months or categories: study time this week, messages each day against the plan's daily limit, quiz scores, a change from last week (below zero as well as above), and up to six series side by side for a comparison (this week against last week). Values come from props alone; the chart knows nothing of where they come from (D30).
**Not for:** stacked series, two scales, or a single figure (a figure is text: a stat or the Badge); more than six series (fold the rest into fewer, or use small multiples). Never numbers that persuade: no counts of other people, no benchmarks, no scale figures (02-direction.md §5, item 1). Charts and diagrams inside answers stay the server's pictures (06-color.md §5.4).
**Primitive:** a `figure`; the bars are an ordered list; period tabs are the Eulen `Tabs`; numbers roll through the shared `RollingNumber`; motion is CSS transitions (09-motion.md §6; the stack's one engine, Motion, is not needed for transform transitions).

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `title` | `string` | required | names the chart, visibly and for assistive technology |
| `data` | `{ id, label, longLabel?, value }[]` | required | the bars in order; `label` sits under the bar, `longLabel` is read and shown on focus |
| `data[].value` | `number \| null \| (number \| null)[]` | required | a finite number (below zero grows down from the zero line); `null` when there is none, drawn and read as "no data", never as zero; with `series`, one value per series in their order |
| `series` | `{ id, label }[]` | — | two or more draw each row as a group of bars with a key under the chart; up to six |
| `format` | `Intl.NumberFormatOptions` | — | how values are written (a unit, a percentage, a sign), in the interface's language and digits |
| `limit` | `number` | — | the most a bar can hold (a plan's daily limit): the top of every track; a bar that reaches it is marked |
| `max` | `number` | — | the top the scale prefers, so charts side by side share one; it grows to fit a larger value or tick, so no bar is cut short; `limit` takes its place where both are given |
| `ticks` | `number[]` | zero, half and the top | the axis numbers, when the page knows better ones (quarters of a full score) |
| `summary` | `{ label, value }` | — | the figure above the bars ("Total this week"); it rolls to each new value |
| `periods` | `{ value, label }[]` | — | period tabs; the page supplies each period's `data` (and may change `format` with it: minutes for a week, hours for a year) |
| `period`, `defaultPeriod`, `onPeriodChange` | `string`, callback | the first period | held by the page or by the chart |
| `periodsLabel` | `string` | "Period" / "الفترة" | names the period tabs |
| `variant` | `regular`, `compact` | `regular` | compact, for a card: thinner, shorter bars with no axis, no names under the bars and no limit marks; the title, the summary, any period tabs and any key stay |
| `status` | `idle`, `pending`, `error` | `idle` | pending while new values load; error when the page could not load them (12-design-system.md §2) |
| `empty` | `{ message, action? }` | required | what shows when there are no rows |
| `error` | `{ message, action? }` | "These numbers couldn’t load." / "تعذّر تحميل هذه الأرقام." | what shows with `status="error"`: the page's own words and its next step, usually Try again |

### API change of 2026-12-04, and why

`data[].value` widened from `number` to `number | null | (number | null)[]`. Every existing caller (`value: number`) compiles and draws exactly as before. The widening carries the three things a single number cannot: a missing value (`null`), which a page must be able to tell apart from zero (a day without a quiz has no score; 0% would be a false statement about the student); one value per series for a comparison, kept on the row it belongs to rather than in parallel arrays the page must keep aligned; and, with the number unchanged, values below zero, which were dropped before. The rules for each row:
- A single value that is neither a finite number nor `null` (`NaN`, `Infinity`) leaves its row out, as before.
- With `series`, an array shorter than the series fills the rest with "no data"; entries past the last series are not drawn; a non-finite entry is "no data"; a single number stands for the first series.
- Without `series`, only the first entry of an array is drawn.
- `series` past the sixth are not drawn, and the chart logs one warning (`eulen.bar-chart`); six is the number of chart color slots (06-color.md §5.1), and a seventh series would need a texture the client does not draw yet.

`BarChartEmpty` was renamed `BarChartMessage`, now shared by `empty` and `error`; nothing else used the old name. New exports: `BarChartSeries`, `BarChartMessage`, `BarChartStatus`, `BAR_CHART_MAX_SERIES`.

**Scale.** The top is `limit`; or else `max` grown to the largest value or tick; or else the round number (1, 2 or 5 times a power of ten) at or above the largest value. The bottom is zero, or, when a value or tick is below zero, the round number below the lowest (−15 gives −20). The zero line stands where zero falls between them. A value other than zero is drawn at least 3% of its side, so it never reads as nothing; zero draws an empty track. The axis (regular only) shows the page's `ticks` that fall on the scale, or else 0, half and the top (the bottom, 0 and the top with values below zero), in compact notation with narrow units; each tick rolls to its new value when the scale changes, silently.

## States

| State | What shows |
|---|---|
| Values | bars on their tracks, the axis and names (regular), the summary |
| Below zero | the track spans the whole scale; a bar grows up or down from a zero line in `color.chart.axis` drawn across every column; its end at the zero line is square, its other end round |
| No data | a track drawn as an empty dashed outline in `color.chart.axis`, never the solid pale track a zero stands on; read as "{label}: no data"; pointing at it or focusing it shows "No data" |
| Two or more series | each row a group of bars, 2 px apart, in the chart series' fixed order; grouped bars stand on the zero line with no track, since series 2 to 6 do not clear 3:1 on the track's fill (06-color.md §5.1); a key under the chart lists every series in order, each with a swatch painted as its bars are |
| Pointed at or focused | that row's value (each series' value after its swatch, with several) and full name take the summary's place, in a cross-fade; the other bars step back to 45% |
| At the limit | the bar fills its track; in the regular chart, a warning mark (`triangle-alert`, `color.status.warning`) above it, and under the chart the mark with "Reached the limit of {limit}"; read as "{label}: {value}, at the limit" (with series, that series' value carries it). Limits are warnings, never failures, and the bar keeps the series color: a state is shown with its icon and words, never by recoloring a series (06-color.md §4 rules 1 and 4) |
| Pending | `aria-busy`; the bars already shown dim to 30% under a loading line (the ring spinner and "Loading"); with nothing shown yet, the line stands where the bars will be, in a plot that keeps its height; "Loading" is announced once |
| Empty | the plain message and its next step (usually a secondary Button), in the plot's place; no bars, no axis |
| Failed | `status="error"`: the `circle-alert` icon in `color.status.failure`, the page's plain message and its next step (Try again) in the plot's place, announced once; no bars, no axis, no key, and no summary, which could be stale. The tabs stay, so another period can be chosen. Never the empty state, which would say there is nothing when there may be |
| Large values | the axis shortens them ("2.5M", "٢٫٥ مليون"); the summary, a bar's reading and its words stay exact |
| Long names | a name wraps under its bar, up to 7 rem wide, and is never cut off; every name hangs the same distance under its bar; when the names do not fit, the row of bars scrolls |

## Anatomy and measurements

| Variant | Plot height | Track width | Grouped bar | Column gap | Summary figure |
|---|---|---|---|---|---|
| `regular` | 176 px (11 rem) | 24 px (1.5 rem) | 12 px (0.75 rem), 2 px apart | 10 px (0.625 rem) | `title-2`, SemiBold |
| `compact` | 56 px (3.5 rem) | 10 px (0.625 rem) | 6 px (0.375 rem), 2 px apart | 2 px (4 px grouped) | `headline`, SemiBold |

The title is `subhead` SemiBold; the summary's label, the key and the legend `footnote`; names and ticks `caption` in `color.chart.label`, ticks in tabular figures; a grouped reading's values `headline` SemiBold. The axis stands 12 px from the bars, and a name 8 px under its bar. Each track is a capsule (`--radius-pill`, continuous corners): the Switch's and the Slider's capsule stood on end. The bar is a capsule as tall as its side of the zero line, slid to its share; the side clips it, so its rounded end keeps its shape at every height. A column is at least as wide as its name, which is never clipped: when the names do not fit (twelve months at 320 px, or long Arabic day names), the row of bars scrolls, and a focused bar scrolls itself into view. The chart has no box of its own; a page puts it in a Card where it needs one (06-color.md §5.2: a transparent ground; with more than one series, an outline card, never a filled one, §5.7).

## Color

Through the chart tokens (`src/styles/tokens-color.css`, 06-color.md §5.7), which follow all four appearances:

| Token | Draws | Value |
|---|---|---|
| `--color-chart-series-1` | the bars of one series, and the first of several | `color.brand` |
| `--color-chart-series-2` to `-6` | the second to the sixth series, in order | 06-color.md §5.1 |
| `--color-chart-track` | the tracks | `color.fill` |
| `--color-chart-track-edge` | a track's edge | transparent; `color.border.control` with more contrast |
| `--color-chart-axis` | the zero line; the outline of a track with no data | `color.border.control` |
| `--color-chart-label` | names, ticks and the key's words | `color.text.secondary` |

The bars stand 7.37, 4.97, 7.09 and 7.01:1 against their tracks and 8.25, 5.72, 8.25 and 7.88:1 against the page (light, dark, and each with more contrast); series 2 to 6 stand 3.13:1 or more against the page, where grouped bars are drawn. The pale track (1.12 to 1.16:1) is a recessive aid, like a gridline: the scale is read from the axis and every value is in words. The zero line and a missing value's outline stand 3.75, 4.22, 7.41 and 9.28:1. With more contrast each track takes a control edge (7.41 and 9.28:1). **Series without color:** a bar's place in its group, the key's order and each reading's words tell series apart (06-color.md §5.3). **Forced colors:** tracks are `Canvas` with a `CanvasText` edge, bars `CanvasText`, every other series (2, 4, 6) an outline of `CanvasText` on `Canvas`, as its swatch in the key, the bar pointed at `Highlight`, focus `Highlight`; the zero line, the marks and the failed icon `CanvasText`.

## Rolling numbers

The summary's figure rolls to each new value (09-motion.md, `motion.number`), through the rolling number it shares with the Usage Meter (`src/components/rolling-number/`, `components/UsageMeter.md`); so do the axis numbers, silently:
- The value is formatted with `Intl.NumberFormat` in the interface's locale, so Arabic shows Arabic-Indic digits. Each digit is a strip of the locale's own ten digits, turned to its value; only changed digits move, the last digit first (30 ms apart, at most 120 ms of stagger), each over 320 ms on `--ease-standard`, and a soft edge at the top and bottom of each digit's window.
- Digits are keyed by their place from the decimal point, so the ones stay the ones as a number grows and decimals that appear leave the whole part in place; a place that appears after the first draw rolls up from zero. The number's digits and separators sit in a left-to-right run, while a unit or a sign stays where the language puts it, each word whole so Arabic letters still join: "+0.25 hr" in English, the sign at the digits' start (on the right) in Arabic, as `Intl` writes it with its bidi mark. A sign that appears (0 becoming −5) leaves the digits in place, so they roll.
- First draw and reduced motion: the value at once. A new value mid-roll turns on from where each strip is.
- **Announced once, politely:** the drawing is hidden; a polite live region (`output`, outside the figure so its `aria-busy` cannot hold it back) says "{label}: {value}" once each time the value changes, says "Loading" once when values start loading and the error's words once when they fail, then the settled summary; never per digit, never on first draw for the summary. The axis numbers are never announced.
- A bar's value shown on hover or focus does not roll (frequent interaction gets no decorative motion, 09-motion.md §2).

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Bars to new heights (a new period, a value changed, a sign changed) | `translate`, `motion.resize` (240 ms, `--ease-out-strong`); a bar mid-move turns from where it is | instant |
| The summary figure and the axis numbers roll | `motion.number` (above) | instant |
| A reading takes the summary's place, and back | `motion.text`: out 150 ms (`--motion-text-out`, ease-in) to a 2 px blur, in 200 ms (`--motion-text-in`, strong ease-out) 60 ms later from a 2 px blur; both stay in one place, so nothing moves | instant |
| Other bars step back while one is pointed at or focused | opacity, `motion.feedback` (120 ms) | instant |
| Period tabs | `components/Tabs.md` | instant |

## Sound

By job (15-sound.md §4): a new summary value plays `count`, subtle, back when it falls; one that changes again within a second is not heard. The axis numbers never sound. A period chosen plays the tabs' `select`, which outranks `count` in the same moment (§5). Pointing at or focusing a bar is silent.

## Accessibility contract

- **Roles and names:** a `figure` named by the title; the bars an ordered `list` named by the title; each row a `listitem` named by its own words: "{longLabel}: {value}" (", at the limit" when it is; "no data" when there is none), or with series "{longLabel}. {series}: {value}, {series}: {value}", so values never depend on color, height or a bar's place. That list is the non-visual equivalent of the chart: every value, in order, in words, reachable in a screen reader's reading order. The key is a plain list of the series' names.
- **Keys:** the rows are one tab stop (the last one focused, the first at first); Left and Right follow the reading direction (from the interface's `DirectionProvider`), Home and End; focus shows the row's values in the summary's place, and keeps them there when the pointer moves away. A bar is a focus stop that does nothing when activated, so it keeps the list item's role (the lint's interactive-role rules are waived on those two lines with that reason). In the failed and empty states, the message's action is the focus stop.
- **Live:** one polite `output`, a sibling of the figure, for the summary, for loading and for a failure.
- **Direction (HIG-RTL):** time runs from the start edge: in Arabic the first day stands at the right and the axis at the right edge, as chronological items and order-showing numerals reverse; digits within a number are never reversed, and a sign stays where Arabic puts it.
- **Large text:** plot, tracks and type are in rem; names wrap and are never clipped; the row scrolls.
- **Motion:** nothing moves on its own; every movement answers a change of values or of the bar pointed at (WCAG 2.2.2 does not apply).

## Tests

`BarChart.test.tsx`: names of the figure, list and bars; rows left out only when their value is neither a finite number nor `null`; a missing value read and drawn as no data, never zero; a legacy single value unchanged; values below zero on a scale round at both ends, with the zero line and signed ticks; two series in groups with a key and every series read; value arrays shorter or longer than the series, a single number with series, a non-finite entry; at most six series, with the log's warning; the page's `max` and `ticks`, and a `max` that grows; axis numbers that roll silently; the failed state with the page's words and next step, the summary hidden, announced once and recovering through loading, and the default words in Arabic; shares, the round top and the sliver; one tab stop with the arrows, Home and End, and the value in the summary's place; Arabic digits and turned arrows; the limit in words, mark and legend; the empty state; pending; a new total announced once, rolled by place, and `count` with its direction, silent within a second; the rolling number's Arabic strips, its left-to-right run, a sign kept outside the run where the language puts it and digits kept when a sign appears; period tabs with manual activation; the compact variant. `e2e/tabs-bar-chart.spec.ts` (Chromium, Firefox, WebKit): a period change through pending to the new values, the format changing from minutes to hours, and the announcement, on `motion.resize`; the value where the total stands by pointer and by keyboard; a comparison's values by keyboard and the key; values below zero growing down from the zero line, the sign at the digits' start in Arabic; a missing value's dashed outline read as no data; the failed state recovering through Try again; long names unclipped at large sizes; Monday at the right in Arabic with Arabic-Indic digits; the series and track colors in light, dark and dark with more contrast; reduced motion, including the reading's cross-fade; empty and loading; 320 px with no sideways scroll; axe in both languages and all four appearances.

## Owner and version introduced

Introduced on 2026-12-03; refined on 2026-12-04; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
