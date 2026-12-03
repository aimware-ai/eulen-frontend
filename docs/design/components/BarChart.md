# Component spec: Bar Chart

status: built for founder review (founder instruction of 2026-12-03, D30), in `src/components/bar-chart/`, live in the design playground at `/preview#bar-chart`. Not yet approved.
inputs: founder instruction of 2026-12-03 (D30: interface charts are drawn by the client, from any source of numbers); `research/2026-12-03-bar-chart-tabs-study.md`; 02-direction.md §5 ("no persuasion by numbers"); 06-color.md §4 rule 4 (limits are warnings) and §5 (series and structure tokens); 04-type.md (tabular figures); 09-motion.md (`motion.resize`, `motion.number`); 15-sound.md §4; `components/Tabs.md`, `Slider.md`, `Switch.md`, `Card.md`; CLAUDE.md §4–§6
unknowns: the screens that will use it (03-ia-map.md; the founders named usage limits on a settings page, and daily, weekly and monthly study activity); whether a screen wants a second series (not built: one series is all the named uses need)
grounding: WCAG 2.2 (1.1.1, 1.3.1, 1.4.1, 1.4.3, 1.4.11, 2.1.1, 2.2.2, 2.4.7, 4.1.2, 4.1.3), HIG-RTL (fetched 2026-12-03: reverse the positions of items in chronological order; reverse numerals that show order or progress, never the digits of a number), the dataviz method (one series needs no legend; thin marks with a surface gap; hover and focus on every mark; a data equivalent)

## Purpose and admission

**Used for:** one series of the student's own numbers, zero or more, across days, weeks, months or categories: study time this week, messages each day against the plan's daily limit, questions answered. Values come from props alone; the chart knows nothing of where they come from (D30).
**Not for:** negative values, stacked or grouped series, two scales, or a single figure (a figure is text: a stat or the Badge). Never numbers that persuade: no counts of other people, no benchmarks, no scale figures (02-direction.md §5, item 1). Charts and diagrams inside answers stay the server's pictures (06-color.md §5.4).
**Primitive:** a `figure`; the bars are an ordered list; period tabs are the Eulen `Tabs`; motion is CSS transitions (09-motion.md §6; the stack's one engine, Motion, is not needed for transform transitions).

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `title` | `string` | required | names the chart, visibly and for assistive technology |
| `data` | `{ id, label, longLabel?, value }[]` | required | the bars in order; `label` sits under the bar, `longLabel` is read and shown on focus; rows that are not finite numbers of zero or more are left out |
| `format` | `Intl.NumberFormatOptions` | — | how values are written (a unit, a percentage), in the interface's language and digits |
| `limit` | `number` | — | the most a bar can hold (a plan's daily limit): the top of every track; a bar that reaches it is marked |
| `summary` | `{ label, value }` | — | the figure above the bars ("Total this week"); it rolls to each new value |
| `periods` | `{ value, label }[]` | — | period tabs; the page supplies each period's `data` |
| `period`, `defaultPeriod`, `onPeriodChange` | `string`, callback | the first period | held by the page or by the chart |
| `periodsLabel` | `string` | "Period" / "الفترة" | names the period tabs |
| `variant` | `regular`, `compact` | `regular` | compact, for a card: thinner, shorter bars with no axis, no names under the bars and no limit marks; the title, the summary and any period tabs stay |
| `status` | `idle`, `pending` | `idle` | pending while new values load (12-design-system.md §2) |
| `empty` | `{ message, action? }` | required | what shows when there are no rows |

**Scale.** The top of every track is `limit`, or else the round number (1, 2 or 5 times a power of ten) at or above the largest value. A value above zero is drawn at least 3% tall, so it never reads as nothing; zero draws an empty track. The axis (regular only) shows 0, half and the top, in compact notation with narrow units.

## States

| State | What shows |
|---|---|
| Values | bars on their tracks, the axis and names (regular), the summary |
| Pointed at or focused | that bar's value and full name take the summary's place; the other bars step back to 45% |
| At the limit | the bar fills its track; in the regular chart, a warning mark (`triangle-alert`, `color.status.warning`) above it, and under the chart the mark with "Reached the limit of {limit}"; read as "{label}: {value}, at the limit". Limits are warnings, never failures, and the bar keeps the series color: a state is shown with its icon and words, never by recoloring a series (06-color.md §4 rules 1 and 4) |
| Pending | `aria-busy`; the bars already shown dim to 30% under a loading line (the ring spinner and "Loading"); with nothing shown yet, the line stands where the bars will be, in a plot that keeps its height; "Loading" is announced once |
| Empty | the plain message and its next step (usually a secondary Button), in the plot's place; no bars, no axis |
| Failed or offline | not the chart's: values come from the page, so a page that could not load them shows its own error with a next step (12-design-system.md §2) in the chart's place, never the empty state, which would say there is nothing when there may be |

## Anatomy and measurements

| Variant | Plot height | Track width | Gap | Summary figure |
|---|---|---|---|---|
| `regular` | 160 px (10 rem) | 24 px (1.5 rem) | 8 px (0.5 rem) | `title-3`, SemiBold |
| `compact` | 56 px (3.5 rem) | 10 px (0.625 rem) | 2 px | `headline`, SemiBold |

The title is `subhead` SemiBold; the summary's label and the legend `footnote` in `color.text.secondary`; names and ticks `caption` in `color.chart.label`, ticks in tabular figures. Each track is a capsule (`--radius-pill`, continuous corners): the Switch's and the Slider's capsule stood on end. The bar is a capsule as tall as its track, slid up to its share; the track clips it, so its rounded top keeps its shape at every height. A column is at least as wide as its name, which is never clipped: when the names do not fit (twelve months at 320 px, or long Arabic day names), the row of bars scrolls, and a focused bar scrolls itself into view. The chart has no box of its own; a page puts it in a Card where it needs one (06-color.md §5.2: a transparent ground).

## Color

Through the chart tokens (`src/styles/tokens-color.css`, 06-color.md §5.7), which follow all four appearances:

| Token | Draws | Value |
|---|---|---|
| `--color-chart-series-1` | the bars | `color.brand` |
| `--color-chart-track` | the tracks | `color.fill` |
| `--color-chart-track-edge` | a track's edge | transparent; `color.border.control` with more contrast |
| `--color-chart-label` | names and ticks | `color.text.secondary` |

The bars stand 7.37, 4.97, 7.09 and 7.01:1 against their tracks and 8.25, 5.72, 8.25 and 7.88:1 against the page (light, dark, and each with more contrast). The pale track (1.12 to 1.16:1) is a recessive aid, like a gridline: the scale is read from the axis and every value is in words. With more contrast each track takes a control edge (7.41 and 9.28:1). **Forced colors:** tracks are `Canvas` with a `CanvasText` edge, bars `CanvasText`, the bar pointed at `Highlight`, focus `Highlight`; the marks `CanvasText`.

## Rolling numbers

The summary's figure rolls to each new value (09-motion.md, `motion.number`), through the rolling number it shares with the Usage Meter (`src/components/rolling-number/`, `components/UsageMeter.md`):
- The value is formatted with `Intl.NumberFormat` in the interface's locale, so Arabic shows Arabic-Indic digits. Each digit is a strip of the locale's own ten digits, turned to its value; only changed digits move, the last digit first (30 ms apart, at most 120 ms of stagger), each over 320 ms on `--ease-standard`, and a soft edge at the top and bottom of each digit's window.
- Digits are keyed by their place from the decimal point, so the ones stay the ones as a number grows and decimals that appear leave the whole part in place; a place that appears after the first draw rolls up from zero. The number's digits and separators sit in a left-to-right run, while a unit or a sign stays where the language puts it, each word whole so Arabic letters still join.
- First draw and reduced motion: the value at once. A new value mid-roll turns on from where each strip is.
- **Announced once, politely:** the drawing is hidden; a polite live region (`output`, outside the figure so its `aria-busy` cannot hold it back) says "{label}: {value}" once each time the value changes, and after a load it says "Loading" once and then the settled summary; never per digit, never on first draw.
- A bar's value shown on hover or focus does not roll (frequent interaction gets no decorative motion, 09-motion.md §2).

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Bars to new heights (a new period, a value changed) | `translate`, `motion.resize` (240 ms, `--ease-out-strong`); a bar mid-move turns from where it is | instant |
| The summary figure rolls | `motion.number` (above) | instant |
| Other bars step back while one is pointed at or focused | opacity, `motion.feedback` (120 ms) | instant |
| Period tabs | `components/Tabs.md` | instant |

## Sound

By job (15-sound.md §4): a new summary value plays `count`, subtle, back when it falls; one that changes again within a second is not heard. A period chosen plays the tabs' `select`, which outranks `count` in the same moment (§5). Pointing at or focusing a bar is silent.

## Accessibility contract

- **Roles and names:** a `figure` named by the title; the bars an ordered `list` named by the title; each bar a `listitem` named by its own words, "{longLabel}: {value}" (", at the limit" when it is), so values never depend on color or height. That list is the non-visual equivalent of the chart: every value, in order, in words, reachable in a screen reader's reading order.
- **Keys:** the bars are one tab stop (the last one focused, the first at first); Left and Right follow the reading direction (from the interface's `DirectionProvider`), Home and End; focus shows the value in the summary's place, and keeps it there when the pointer moves away. A bar is a focus stop that does nothing when activated, so it keeps the list item's role (the lint's interactive-role rules are waived on those two lines with that reason).
- **Live:** one polite `output`, a sibling of the figure, for the summary and for loading.
- **Direction (HIG-RTL):** time runs from the start edge: in Arabic the first day stands at the right and the axis at the right edge, as chronological items and order-showing numerals reverse; digits within a number are never reversed.
- **Large text:** plot, tracks and type are in rem; names are never clipped, the row scrolls.
- **Motion:** nothing moves on its own; every movement answers a change of values (WCAG 2.2.2 does not apply).

## Tests

`BarChart.test.tsx`: names of the figure, list and bars; invalid rows left out; shares, the round top and the sliver; one tab stop with the arrows, Home and End, and the value in the summary's place; Arabic digits and turned arrows; the limit in words, mark and legend; the empty state; pending; a new total announced once, rolled by place, and `count` with its direction, silent within a second; the rolling number's Arabic strips and its left-to-right run; period tabs with manual activation; the compact variant. `e2e/tabs-bar-chart.spec.ts` (Chromium, Firefox, WebKit): a period change through pending to the new values and announcement, on `motion.resize`; the value where the total stands by pointer and by keyboard; Monday at the right in Arabic with Arabic-Indic digits; the series and track colors in light, dark and dark with more contrast; reduced motion; empty and loading; 320 px with no sideways scroll; axe in both languages and all four appearances.

## Owner and version introduced

Introduced on 2026-12-03 for founder review; owned by the frontend design system.
