# Component spec: Usage Meter

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-03, under D30), in `src/components/usage-meter/`, live in the design playground at `/preview#usage-meter`.
inputs: founder instruction of 2026-12-03 (a Usage Meter after Morphin's, native to Eulen); `research/2026-12-03-usage-meter-study.md`; D30 (interface charts drawn by the client from props); 06-color.md §4 rule 4 (limits are warnings, never red), §5.1 to §5.3 and §5.7; 04-type.md §2.1 (`title-1`); 09-motion.md (`motion.resize`, `motion.number`, `motion.feedback`, `motion.outcome`); 15-sound.md §4 and §5; 12-design-system.md §2 and §8; `components/BarChart.md` (the rolling number, the keyboard model of a row of marks), `Card.md`, `Badge.md`, `Button.md`; `eulen-backend` `eulen/accounts/capabilities.py` (`GET /v1/usage`) and `eulen/services/copy.py` (the usage-window messages); CLAUDE.md §4 to §6
unknowns: the screen that will first use it (03-ia-map.md is not written; the settings page's usage section is the named place). How Eulen's own usage maps onto it is a page's decision, recorded under §Using it with Eulen's usage, not the component's
grounding: WCAG 2.2 (1.1.1, 1.3.1, 1.4.1, 1.4.3, 1.4.11, 2.1.1, 2.2.2, 2.4.7, 4.1.2, 4.1.3), WAI-ARIA 1.2 `meter`, HIG-RTL (fetched 2026-12-03 for the Bar Chart: progress and chronological order reverse in right-to-left; digits never do), the dataviz method (one series per color slot, a 2 px surface gap between neighbours, every value in words, a data equivalent)

## Purpose and admission

**Used for:** one allowance and what was used of it, on a card: what it went to, the pace it is being used at and when it would run out, use over the period by hour, day or week, and caps beside it (seats, storage, notes). Values come from props alone; the meter knows nothing of where they come from (D30) and reimplements no plan rule: the page passes the allowance, the usage and the period, and the meter only measures them (CLAUDE.md §1.1).
**Not for:** values compared across categories or months with no allowance (the Bar Chart), a value the student sets, such as a budget (the Slider), or a single count beside a title (the Badge). Never a number that persuades: no counts of other people, no benchmarks (02-direction.md §5).
**Not a Bar Chart.** Its one bar is a horizontal capsule of the whole allowance, split into the parts it went to; the Bar Chart's bars are vertical capsules on tracks, one per category. Its columns of use are a quiet strip under the bar, in neutral inks against an even-use line, with no axis.
**Primitive:** Eulen's `Card` rendered as a `section` (a region named by the title); the bars are drawn `div`s carrying `role="meter"` (a native `meter` cannot hold the parts, the forecast and the marks drawn inside it: its content is a fallback that is never rendered); the share is Eulen's `Badge`; figures are the shared `RollingNumber` (`src/components/rolling-number/`); motion is CSS transitions on transforms (09-motion.md §6).

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `title` | `string` | required | names the card, its region and its meter |
| `description` | `string` | — | a short line under the title, such as the plan ("Plus plan"); the countdown follows it ("Plus plan · Resets in 13 days") |
| `total` | `number` | required (optional while `status="pending"`) | the allowance for the period: the end of the bar until usage passes it |
| `used` | `number` or `{ id, label, value }[]` | required (optional while `status="pending"`) | what was used: one number, or parts that stack in order with a legend; parts whose value is not a finite number of zero or more are left out; a part of zero stays in the legend |
| `format` | `Intl.NumberFormatOptions` | — | how numbers are written, in the interface's language and digits; a `unit` style writes the unit too ("of 250 GB") while the big figure stays bare ("96") |
| `formatQuantity` | `(value) => string` | — | writes an amount with a unit `Intl` does not name, through the page's own plural message ("10,000 credits", "١٠٬٠٠٠ رصيد") |
| `nearAt` | `number` | 0.8 | the share of the allowance from which the meter, and each cap, is near its end |
| `startsAt`, `resetsAt` | `Date`, time value or ISO string | — | the period: `resetsAt` alone gives the countdown; both turn on the pace forecast |
| `now` | the same | a clock that ticks each minute | the moment the countdown and forecast are measured at |
| `forecast` | `boolean` | `true` | draws the pace: even use today, where the period is heading, and its words |
| `history` | `{ label, columns: { id, label, value \| null }[], unit?, allowance? }` | — | use over the period, one column an hour, day, week or month (`unit`, default `day`); `null` is a column still to come; `allowance` sets the even-use line, `false` leaves it out, and by default it is the allowance spread evenly over the columns |
| `limits` | `{ id, label, used, total \| null, format?, formatQuantity? }[]` | — | caps beside the allowance, each read in its own unit (never the allowance's); a total of `null` is "Unlimited" |
| `action` | `ReactNode` | — | a control in the header, usually the period as a `ButtonGroup` (day, week, month) |
| `footer` | `ReactNode` or `(state) => ReactNode` | — | the next step, usually a Button; a function receives `{ status, used, total, remaining, overage, share, forecast }` so the step can follow the meter |
| `status` | `idle`, `pending` | `idle` | pending while values are on their way (12-design-system.md §2) |

**Words.** Every sentence is a whole catalog message with named placeholders (`usageMeter.*` in `src/lib/i18n/messages.ts`, English and Arabic), plural with Arabic's six categories where it counts (the countdown). A page changes the words it owns: the title, the description, the parts' and caps' labels, the history's label, and the unit through `format` or `formatQuantity`. It does not pass sentences of its own, so every meter speaks the same way in both languages; this replaces Morphin's `words` prop (study §3).

## Behavior

**Scale.** The bar is the allowance, or the usage once it is past the allowance, so the bar ends where usage does. Parts stack from the start edge in the order given, each in the next chart series (06-color.md §5.1: Royal Blue, Rose, Violet, Cornflower, Plum, Lilac), parted by 2 px of the page; a seventh part on shares a neutral (`color.chart.axis`), so a page groups the rest as "Other".

**Status.** `ok`; `near` from `nearAt`; `full` at exactly the allowance; `over` past it. A total of zero or less has no room: any use is over it.

**Forecast.** With both ends of the period, from the first tenth of it on (before that a day or two of use would project wildly, and a forecast the data cannot support is not shown, CLAUDE.md §6 item 3), and until the allowance is used up:
- the elapsed share of the period is where even use would stand today: a 2 px mark across the bar;
- usage at its current rate lands at `used ÷ elapsed`: a hatch from the parts to there (to the allowance at most);
- if that passes the allowance, it runs out at `start + elapsed time × total ÷ used`, and the hatch and the words turn to warning: "At this pace you run out around Dec 14" (an hour, "around 8:52 PM", for a period of two days or less); otherwise "On pace for 5,143 credits".

**Countdown.** "Resets in" days from a day away (rounded), hours from an hour (rounded up), then minutes (at least one); nothing once the moment has passed.

**History.** Columns share the row; each is as tall as its share of the larger of the busiest column and the even-use line, a column above zero at least 6% tall. Columns above even use are drawn in the deeper ink; columns still to come are flat stubs.

**Caps.** A whole cap of 10 or fewer with a whole count draws as pips that fill one after another; any other cap as a 0.375 rem capsule; no cap as "12 · Unlimited". A cap is near, full or over by the same rule as the meter.

## States

| State | What shows |
|---|---|
| Within the allowance | the figure, "of {total}", the share in a neutral Badge; the bar; "{remaining} left"; the forecast's words when there is one |
| Pointed at (a part, in the bar or the legend) | the figure becomes that part's amount and "of …" becomes "{label} · {share}"; the other parts soften toward the track (35%) and the other legend rows step back (45%), on `motion.feedback`. Fine pointers only: every part's amount and share are always in the legend, so nothing waits on a hover |
| A column pointed at or focused | the history's header reads that column's name and amount ("Not yet" for one to come); the other columns step back to 45% |
| Near the end | the Badge in warning; "Close to the end of your allowance" with `triangle-alert`, unless the forecast already says when it runs out |
| Used up | "You’ve used all of your allowance", "0 left" |
| Over | the bar ends at the usage; the stretch past the allowance is striped in the page's color (`color.chart.surface`); a 2 px warning line stands at the allowance, and sends out one pulse when it is crossed (`motion.outcome`); "Over your allowance by {overage}" and "{overage} over" |
| A cap near, full or over | its fill in warning, with `triangle-alert` and "Almost full", "Full" or "Over" before its count |
| Pending, values shown | `aria-busy`; the drawings (bar, columns, pips, cap tracks, swatches) dim to 30% and a loading line (the ring spinner and "Loading") takes the pace line's place; words stay at full contrast |
| Pending, no values yet | the title and header, and a loading line holding the figure's, the bar's and the pace line's place, so nothing jumps when they arrive |
| Failed or offline | not the meter's: a page that could not load the values shows its own message with a next step in the meter's place (12-design-system.md §2), never a meter of zeros, which would say something false |

**Limits are warnings, never failures** (06-color.md §4 rule 4): near, used up and over all use `color.status.warning` with the icon and words, never red. Running out is not the student's mistake (CLAUDE.md §6 item 3).

## Anatomy and measurements

Morphin's measurements, taken from its live documentation (study §1), in Eulen's tokens:

| Part | Measure |
|---|---|
| Card | Eulen `Card`, outline, `md`: 1 rem padding, 0.75 rem between header, content and footer; fills its container up to 28 rem; works down to 320 px |
| Header | the title (`subhead`, SemiBold) and its line (`footnote`, secondary), the action at the inline end; the action wraps under them when the card is narrow |
| Content | 1 rem between the main block, the legend, the history and the caps |
| Figure | `title-1` (1.75 rem Latin, 1.875 rem Arabic), SemiBold, tabular figures, rolling; "of …" in `subhead`, secondary; the share a `md` Badge, 1.25 rem tall |
| Bar | a 0.75 rem capsule (`color.chart.track`) inside 0.25 rem above and below, so the marks across it are 1.25 rem; parts parted by 2 px of `color.chart.surface`; the hatch 1.5 px lines every 0.3125 rem at 135° (45° in Arabic) |
| Pace line | `caption`; the warning icon 0.75 rem |
| Legend | one column, two from a 20 rem card (a container query); 1.25 rem between columns, 0.375 rem between rows; an 0.5 rem swatch, the label, the amount (SemiBold, rolling) and its share (secondary) |
| History | a hairline above, 1 rem in; the header in `caption`; the plot 2.5 rem tall, columns 0.1875 rem apart with 0.25 rem corners; stubs 0.25 rem; the even-use line 1 px dashed |
| Caps | a hairline above, 1 rem in, 0.75 rem apart; each a row (`subhead`) and 0.375 rem pips 0.25 rem apart, or a 0.375 rem capsule |
| Footer | the Card's footer: a wrapping row of buttons |

## Color

| Draws | Token | Value |
|---|---|---|
| Parts | `--color-chart-series-1` … `-6` | 06-color.md §5.1; slot 1 is `color.brand`, so it lifts with more contrast in dark |
| Track, stubs, empty pips | `--color-chart-track` (with `--color-chart-track-edge`) | `color.fill`; a `color.border.control` edge with more contrast |
| Parting gap, overage stripes, a mark's ring | `--color-chart-surface` | `color.background` |
| Hatch (on pace), even-use line | `--color-chart-axis` | `color.border.control` |
| Even-use mark | `color.text.primary` | |
| Columns, below / above even use | `--usage-meter-column` / `--usage-meter-column-above` (component tier) | `color.border.control` / `color.text.secondary` |
| A cap's fill | `--usage-meter-cap` (component tier) | `color.text.secondary`; `color.status.warning` near, full or over |
| Warnings (words, icon, hatch when running out, allowance line, Badge) | `color.status.warning` | |

Measured (WCAG 2 relative luminance, from the token values, 2026-12-03): parts against the page as 06-color.md §5.1 (3.13:1 or more); the warning against the track 5.20, 9.24, 7.08 and 12.28:1 and against the page 5.82, 10.64, 8.24 and 13.80:1 (light, dark, light with more contrast, dark with more contrast); a cap's neutral fill against the track 5.82, 7.86, 8.55 and 12.69:1; columns below even use against the page 3.75, 4.22, 7.41 and 9.28:1 and above it 6.52, 9.05, 9.95 and 14.26:1. Columns above and below even use differ by ink only 1.34 to 2.14:1, so they are told apart by where they stand against the dashed line and by their words ("above even use"), never by ink alone. The card is an outline card on the page, never a filled one: some series fall below 3:1 on `color.fill` (06-color.md §5.1).

**Forced colors:** the track, stubs, empty pips and cap tracks are `Canvas` with a `CanvasText` edge; parts, fills, columns and swatches `CanvasText`; the parting gaps and overage stripes `Canvas`; the hatch and marks `CanvasText`; focus `Highlight`; icons `CanvasText`. Parts are then told apart by their gaps and the legend's words.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Parts, hatch, overage and marks to new places; columns to new heights; a cap's fill | `translate`, `motion.resize` (240 ms, `--ease-out-strong`); each slides inside the capsule that clips it, so rounded ends keep their shape | instant |
| Pips filling | their color on `motion.resize`, one after another, 30 ms apart (`motion.number-stagger`) | instant |
| The figure, the share and the legend's amounts roll | `motion.number` (components/BarChart.md §Rolling numbers) | instant |
| Others soften while one part or column is pointed at | color or opacity, `motion.feedback` (120 ms) | instant |
| Crossing the allowance | one pulse along its line, `motion.outcome` (450 ms): from 4 × 1.3 at 60% to nothing | none |
| Loading | the drawings dim on `motion.feedback` | instant |

Nothing moves on its own: every movement answers a change of values or the pointer (WCAG 2.2.2 does not apply). The figure shown while a part or a column is pointed at appears at once and does not roll (09-motion.md §2: frequent interaction gets no decorative motion).

## Sound

By job (15-sound.md §4): the figure rolling plays `count`, subtle, back when it falls, and not again within a second; the share and the legend roll silently (`RollingNumber`'s `silent`), so one change is heard once. A status that grows more urgent (near, used up, over) plays `warning`, subtle, which outranks `count` in the same moment (§5). Pointing at a part or a column, and moving back down, are silent.

## Accessibility contract

- **Roles and names:** a `region` named by the title; the bar a `meter` named by the title, its value as words: "6,200 of 10,000 credits (62%), 3,800 credits left" or "3,450 of 3,000 credits (115%), 450 credits over" (`aria-valuemax` is the usage once it passes the allowance); the figure row is hidden from assistive technology, since the meter says it; the pace line is read as text; the legend is a list whose rows read as their words; the history is an ordered list named by its label and its even use ("Each day. Even use: 333 credits a day"), each column a list item named by its words ("Tuesday, 2 December: 400 credits, above even use", "Thursday: not yet"); each capped cap a `meter` named by its label ("4 of 5, Almost full"); "Unlimited" is plain text.
- **Keys:** the columns are one tab stop (the last one focused, the first at first); Left and Right follow the reading direction, Home and End go to either end; focus shows the column's value in the header and keeps it when the pointer moves away. A column is a focus stop that does nothing when activated, so it keeps the list item's role, as the Bar Chart's bars (the lint's interactive-role rules are waived on those two lines with that reason, and the `meter` role's on its two lines with the reason above).
- **Live:** one polite `output`, a sibling of the card so its `aria-busy` cannot hold it back: "Loading" once when values are on their way; when they arrive, the meter's value and any status; a status that grows more urgent, once. Never the forecast, which changes with the clock, and nothing on first draw.
- **Direction (HIG-RTL):** in Arabic the bar fills from the right, the hatch runs on to the left, the marks follow, the columns run from the right in time order, and the arrows turn with them; digits keep their order inside each number.
- **Large text:** type in rem; the header, the pace line and the history's header wrap rather than clip.
- **Targets:** the columns are reading aids, not actions, so WCAG 2.5.8 does not apply; the actions in the header and footer are Eulen Buttons with 44 px targets.

## Using it with Eulen's usage

`eulen-backend` reports usage as remaining budget in two rolling windows per pool (`GET /v1/usage`: `general` and `web_search`, each `remaining_5h`, `remaining_5d`, `capacity_5h`, `capacity_5d`, and the tighter window's `fraction_remaining`), with purchased `overage_credits` beside them, and offers more credits only at the moment of a block, never ahead of it. A page that shows it would draw one meter per pool and window (`total` = capacity, `used` = capacity − remaining), never one bar for both pools (§18.2), leave `startsAt` and the forecast off (a window refills continuously and has no fixed reset), and keep any "add credits" step for the used-up state, as the playground's footer does. Per-action breakdowns (`used` as parts) and daily history are not in that response today; a page that needs them asks for a backend enhancement (CLAUDE.md §1.3) rather than computing them.

## Tests

`src/components/usage-meter/UsageMeter.test.tsx` (32): region and meter names and value text; the legend's words and shares; a single amount; invalid parts left out and zero kept; the parts' stacked ends and drawing order; the forecast (runs out, on pace, nothing in the first tenth, turned off, the hour for a short period); the countdown in minutes, hours and days, with the description; near, used up and over, in warning with words and icon; a page's own `nearAt`; announcements once per escalation with `warning`, the crossing pulse, quiet on first draw and on the way down; the headline reading a pointed part; one `count` for a change that rolls six numbers; Arabic digits, words and plural forms; the history's words, even-use line, keys and turned arrows; caps as pips, track and words, each in its own unit, with their states; the footer's state; loading before and over values; the minute clock. `e2e/usage-meter.spec.ts` (Chromium, Firefox, WebKit): the playground's meters read in full; using credits rolls, warns and changes the footer's step, with the allowance line where it belongs; pointing and the keyboard; a period change through pending; the bar filling from the right in Arabic with Arabic-Indic digits and columns from the right; the series and warning colors in light, dark and more contrast; reduced motion; loading; 320 px with no sideways scroll; axe in both languages.

## Owner and version introduced

Introduced on 2026-12-03; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
