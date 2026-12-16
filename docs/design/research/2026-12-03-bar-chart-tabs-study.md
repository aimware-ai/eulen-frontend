# Study: Morphin's Bar Chart and Tabs

status: complete 2026-12-03
inputs: founder instruction of 2026-12-03, which names Morphin (morphin.dev) as inspiration for a Bar Chart and Tabs without adopting its identity, and decides that interface charts are drawn by the client (D30); Morphin's documentation pages read on 2026-12-03: the introduction (`/docs`), Installation (`/docs/installation`), Bar Chart (`/docs/components/bar-chart`) and Tabs (`/docs/components/tabs`); Morphin's own source, installed with its CLI (`npx morphinui@latest add bar-chart tabs --yes`) into a scratch Vite and React project at `%TEMP%\morphin-ct`, outside the repository, read in full, and deleted afterwards (the CLI also installed `rolling-number`, `card`, `lib/motion.tsx` and `lib/sound.tsx`, which were read too); Apple's HIG "Right to left" page (fetched 2026-12-03); Eulen's Button, ButtonGroup, Chip, Switch, Slider, Card and the Dropdown's segmented row
unknowns: none that blocked the work. Morphin's introduction states that its free components are MIT licensed; its Installation page shows only "All rights reserved", so nothing was copied either way: Eulen's two components are written anew on Base UI, CSS and Eulen's tokens

Evidence behind `components/BarChart.md` and `components/Tabs.md`. Nothing was bought and nothing became a dependency.

## 1. What was observed

**Bar Chart** (`bar-chart.tsx`, `bar-chart-variants.ts`, `bar-chart-motion.tsx`, `rolling-number.tsx`):
- One non-negative series as rounded bars on pale tracks (`foreground` at 5%), inside Morphin's Card as a `figure` captioned by its title. Sizes `sm`, `md`, `lg`: plot 128, 176 and 240 px; bars 20, 28 and 36 px wide, capped at 52, 64 and 80 px; gaps 8, 10 and 12 px; corners capped at 16 px ("a full pill turns a wide bar into a blob").
- A summary (`value`, `description`) and an `action` slot. Period controls are composed by the page with a ButtonGroup and a Badge: Weekly, Monthly, Yearly, each replacing `data`, `max` and `ticks`.
- Scale: `max`, or a nice ceiling of 1, 2, 5 or 10 times a power of ten; ticks at 0, half and the top, in compact notation, themselves rolling.
- Interaction: a fine pointer over a column fades in a 1 px ring 2 px off the bar (150 ms in, 250 ms out) and softens the other columns to 55% (250 ms); with a numeric summary, the header swaps to that bar's name and value (a 200 ms cross-blur). Touch and keyboard have no per-bar reading: on narrow screens the plot is a focusable scroll region that the arrows scroll.
- Accessibility: the plot is `aria-hidden`; a visually hidden table lists each category and its value.
- Motion: GSAP. Bars tween `height` over 400 ms on `cubic-bezier(0.45, 0, 0.15, 1)`. Rolling numbers: each digit a strip of 0 to 9 rolled over 550 ms (`power3.inOut`), the last digit first, 30 ms apart, at most 150 ms; the box tweens its width over 400 ms; a window that fades over 0.3 em instead of a hard clip; a text that cannot roll cross-blurs over 200 ms. Digits are detected as the ASCII `0` to `9` only.
- Empty: a line of text ("No data yet") where the plot would be. No loading state; no limit.

**Tabs** (`tabs.tsx`, `tabs-variants.ts`):
- Base UI Tabs. `variant` `primary` (a pill on a soft bar) or `secondary` (a sliding line on a border); sizes `xs`, `sm`, `md`, `lg` at 24, 28, 32 and 40 px; `align`; `orientation`.
- The indicator is Base UI's, placed by its `--active-tab-*` variables and transitioned on `translate`, width and height over 250 ms (`cubic-bezier(0.22, 1, 0.36, 1)`); the primary indicator is a raised pill with a hairline ring and a short shadow.
- Overflow: chevrons and 64 px edge fades appear at an edge that hides tabs; a chevron scrolls 75% of the width and is skipped by Tab; the active tab is revealed by scrolling the list itself. The chevrons are physical (left and right icons, `scrollBy` with a positive left), so they point and scroll the wrong way in a right-to-left list.
- A separator element between tabs; disabled tabs at 50% opacity; the panel fades in over 150 ms; `select`, subtle, with direction, for the student's choice only.

## 2. Taken, and how Eulen writes it

| From Morphin | In Eulen |
|---|---|
| Bars on pale tracks, one series, a summary above | `BarChart` with `summary`; the track is the whole scale, so a bar that fills it has reached the top, which is what a usage limit needs |
| A round top for the scale; ticks at 0, half and the top | the same scale rule; ticks in compact notation with narrow units, static |
| Period controls that change the data | `periods` as Eulen `Tabs` linked to the plot as its panel; the page supplies each period's values |
| The pointed bar's value in the summary's place; the others soften | the same, for the pointer and for keyboard focus; the others step back to 45% |
| Rolling numbers, the last digit first, with a soft window | `RollingNumber`, CSS transitions on each digit strip, in the locale's own digits |
| A data equivalent for screen readers | the bars themselves as an ordered list of named items, which are also the keyboard's stops |
| An indicator measured by Base UI, sliding and resizing | the same variables, on `motion.toggle` |
| Overflow with scroll buttons, edge fades and the active tab kept in view | the same idea, written by logical edge, so it points and scrolls the right way in Arabic |
| A separator between tabs; the student's choice sounds `select` with direction | `TabsSeparator`; the same rule, from 15-sound.md §4 |

## 3. Not taken, and why

| Morphin | Eulen | Reason |
|---|---|---|
| GSAP for bars, rings and numbers | CSS transitions on Eulen's tokens: bars on `motion.resize`, digits on `motion.number` | one animation engine, Motion, and CSS for simple state changes (FRONTEND_TECH_STACK.md §2.1 rule 2) |
| Bars that tween `height` | the bar is as tall as its track and slides on `translate`; the track clips it | transform only (09-motion.md §6), and the rounded top keeps its shape at every height |
| 400 ms bars, 550 ms digits, 150 ms stagger | 240 ms bars; 320 ms digits, 30 ms apart, at most 120 ms of stagger | the outcome budget of 450 ms and calm physics (09-motion.md §2, M5) |
| Digits detected as ASCII only | each strip holds the formatter's own ten digits | Arabic-Indic digits in Arabic (FRONTEND_TECH_STACK.md §5.4); Morphin's strips would show Latin digits |
| A number laid out as separate boxes in the page's direction | the number's digits and separators in a left-to-right run; a unit's words kept whole where the language puts them | digits are never reversed (HIG-RTL); Arabic letters must keep joining |
| A plot hidden from assistive technology, a hidden table beside it, no reading by keyboard or touch | each bar a named list item and a keyboard stop (one tab stop, arrows, Home, End); the list is the data equivalent, read once | every value reachable by keyboard and screen reader, not only by pointer (WCAG 2.1.1, 1.1.1) |
| The value shown on hover only, for fine pointers | on hover and on focus; touch reads by focus | no hover-only affordances (interaction-design) |
| Hover rolls the summary's digits | a bar's value appears at once | frequent interaction gets no decorative motion (09-motion.md §2) |
| A ring drawn around the hovered bar | the other bars step back | one change per moment; nothing drawn around a mark (dataviz: no stroke as separator) |
| A green chart color and a `color` prop per row | the first chart series, `color.brand`, through `--color-chart-series-1` | Royal Blue leads a chart Eulen draws (06-color.md §5.1, D17); a series never takes a state color |
| Bars 20 to 36 px wide in three sizes; corners capped at 16 px | `regular` 1.5 rem and `compact` 0.625 rem tracks, full capsules | the dataviz cap of 24 px; the Switch's and Slider's capsule stood on end |
| No limit, no loading, a one-line empty state | `limit` with a warning mark and words, `status="pending"`, an empty state with its next step | the founders named usage limits; every state is designed (12-design-system.md L10) |
| Its own Card around the chart | no surface of its own; a page puts it in Eulen's Card where it needs one | a chart's ground is transparent (06-color.md §5.2) |
| A percent badge beside the total ("+14.8%") | none | no persuasion by numbers (02-direction.md §5); a page may add its own words |
| Four tab sizes from 24 px | three sizes, bars of 2, 2.25 and 3 rem, and a 44 px band for every tab | the buttons' heights; 44 px targets (CLAUDE.md §4.2) |
| A raised pill with a shadow as the indicator | a pill of the background with a control edge (3:1 on the fill) | shape as well as color tells the active tab; no shadows for grouping (02-direction.md §6) |
| 250 ms on an ease-out | `motion.toggle`, 300 ms with at most 1 px of overshoot | Eulen's approved token for an indicator travelling (09-motion.md §3), as the Dropdown's segmented row |
| A panel that fades in on every switch | no panel motion | only what changed moves (M3) |
| Disabled at 50% opacity, with no reason | a muted label; the reason as visible words linked by `aria-describedby`, read because Base UI keeps the tab reachable | disabled controls explain why (interaction-design) |
| Activation only by Enter or Space | automatic by default, manual where a tab starts slow work (the chart's periods) | WAI-ARIA APG: follow focus when panels show at once |
| Hugeicons, Tailwind, `cva`, Morphin's palette, type and shadows | Lucide, plain CSS and Eulen's tokens | the stack (FRONTEND_TECH_STACK.md §3.17) and Eulen's identity (CLAUDE.md §4.1) |

## 4. Time in Arabic

Apple's "Right to left" (fetched 2026-12-03) asks to reverse the positions of items whose order is meaningful, chronological among them, to flip controls that show progress, and to reverse a sequence of numerals that shows order, while never reversing the digits of a number. So in Arabic a time axis runs from the start edge: the first day stands at the right, the axis at the right edge, and the arrow keys move with the reading direction. Eulen's chart does this by construction: its columns are laid out along the inline axis, and each number keeps its digits in a left-to-right run.

## 5. What Eulen adds

- **Tokens:** `--color-chart-series-1`, `--color-chart-track`, `--color-chart-track-edge` and `--color-chart-label` (`src/styles/tokens-color.css`), each the semantic token it names, so they follow all four appearances (06-color.md §5.7, D30); `--motion-number`, `--motion-number-stagger` and `--motion-number-stagger-max` (`src/styles/tokens.css`, 09-motion.md §3).
- **Documents:** D30 recorded and D19 scoped to pictures in answers (12-design-system.md §9; 06-color.md §5; 04-type.md; FRONTEND_TECH_STACK.md §3.6, §8.2, §9.1).
