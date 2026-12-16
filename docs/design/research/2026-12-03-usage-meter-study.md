# Study: Morphin's Usage Meter

status: complete 2026-12-03
inputs: founder instruction of 2026-12-03, which names Morphin's Usage Meter (morphin.dev, a "Max" component) as the primary design reference for a native Eulen component; Morphin's documentation page `/docs/components-max/usage-meter`, read in full on 2026-12-03, as text and as the live page in Chrome, with its server-rendered markup saved to a scratch folder outside the repository (`%TEMP%\morphin-um`), parsed and then deleted; the live examples measured in the browser (computed styles, dimensions, colors, hover and state changes); `eulen-backend` `eulen/accounts/capabilities.py` and `eulen/services/copy.py`; `research/2026-12-03-bar-chart-tabs-study.md` for Morphin's Bar Chart, Card and rolling number, whose source was read then
unknowns: **Morphin's source for this component was not read.** It is a paid "Max" component: `npx morphinui@latest add usage-meter-pro` refuses without a signed-in Lifetime account ("@morphin-pro/usage-meter-pro is Max content"), the browser sign-in the CLI opened was not completed, and the founder chose to proceed from the live documentation instead (2026-12-03). Its timings and easings for the bar and the forecast, and its behavior on keyboard focus, are therefore known only as far as the live page shows them. Nothing was copied: Eulen's component is written anew on Eulen's Card, Badge, rolling number, CSS and tokens

Evidence behind `components/UsageMeter.md`. Nothing was bought and nothing became a dependency.

## 1. What was observed

From the documentation's text and API table, and the four live examples (all parts; one amount; over the allowance; caps), measured in Chrome:

- **Card:** a `section` named by its title, Morphin's Card `filled`, 16 px padding, 12 px gap, 20 px corners, up to 448 px wide (`max-w-md`), working down to 320 px, a container for its own queries. Header: title 14 px Medium, a 12 px muted line ("Pro plan · Resets in 12 days"), an action slot at the inline end (a ButtonGroup, "This month" / "Last month"), wrapping when narrow. Content 16 px apart.
- **Figure:** 30 px Medium tabular, rolling; "of 10,000 credits" 14 px muted; the share a 20 px Badge at the inline end, turning to the warning and destructive Badges.
- **Bar:** a 12 px capsule (`foreground` at 8%) within 4 px above and below; parts stacked by width in `--usage-meter-1` to `-4` (blue `#5b84f5`, teal `#14a898`, violet `#9576f0`, pink `#e2609d`, then a neutral), each ending in a 2 px stroke of the card's color; a hatch after them (`repeating-linear-gradient(135deg, currentColor 0 1.5px, transparent 1.5px 5px)`, `foreground` at 25%, warning at 70% when it runs out); a 2 px even-use tick 20 px tall in the foreground with a 2 px ring of the card; past the allowance a stripe of the card's color (`0 2px, transparent 2px 6px`, 80%) and a red allowance line that "pulses once"; in right-to-left the whole bar is mirrored with `scaleX(-1)`.
- **Line under the bar:** 12 px; "At this pace you run out around Dec 14" (warning) or "On pace for …", and "3,800 left" or "450 over" at the end, tabular.
- **Legend:** one column, two from a 320 px card; 20 px and 6 px gaps; an 8 px dot, the label (truncated), the amount (Medium, rolling) and its share (muted). Hovering a row or a part turns the figure into that part's amount and "{label} · {share}", softens the other parts to 35% and the other rows to 45% (250 ms, `cubic-bezier(0.22, 1, 0.36, 1)`).
- **Daily use:** a hairline above, 16 px in; "Daily use" and "333 credits a day keeps you in" in 12 px; a 40 px plot, columns 3 px apart, 4 px corners, `foreground` 20% (55% above the dashed `foreground` 35% line), days to come as 4 px stubs; hovering a column swaps the header to "9 days ago" and "652 credits" (a 200 ms blur cross-fade) and softens the others; the plot is hidden from assistive technology and a visually hidden table lists every day ("Tomorrow: Not yet").
- **Caps:** a hairline above, 16 px in, 12 px apart; 6 px pips 4 px apart for small whole caps (a 25 ms stagger), a 6 px capsule otherwise, "12 · Unlimited" for none; near in amber, full and over in red with "Full".
- **Footer:** a full-width secondary button ("Upgrade plan"), which the example turns into a filled "Add 5,000 credits" near the limit.
- **Accessibility:** the bar is a `meter` with "6,200 of 10,000 credits, 3,800 left"; each capped cap a `meter`; status changes are announced in a polite `role="status"`, the forecast is not; rolling digits are hidden and the exact value read.
- **API:** `total`, `used` (number or parts), `title`, `plan`, `unit`, `format`, `locale`, `nearAt` (0.8), `startsAt`, `resetsAt`, `now`, `forecast`, `history`, `dailyAllowance`, `limits`, `action`, `footer` (node or function of state), `words`, `reduceMotion`. No forecast in the first 10% of a period.

## 2. Taken, and how Eulen writes it

| From Morphin | In Eulen |
|---|---|
| One card: figure, share, bar, pace line, legend, daily use, caps, footer, in that order, with Morphin's spacing | the same composition and measurements on Eulen's `Card` (`md`: 1 rem and 0.75 rem), up to 28 rem |
| Parts stacked in one capsule, parted by 2 px of the surface | the same, in the chart series 1 to 6 and `color.chart.surface` (06-color.md §5.3's gap) |
| The pace: even-use tick, hatch to where the period lands, "At this pace you run out around …" / "On pace for …", none in the first 10% | the same rule and words, the hatch in `color.chart.axis`, in warning when it runs out; an hour instead of a date for a period of two days or less |
| Past the allowance: the bar ends at the usage, the stretch beyond striped, a line at the allowance that pulses once | the same geometry; the line and words in warning; one pulse on `motion.outcome` |
| Hover a part or a row: the figure reads it, the others soften | the same, on `motion.feedback`; the others soften toward the track so stacked parts stay opaque |
| Daily use against an even-use line, days to come as stubs | `history` for hours, days, weeks or months, with the line's words by unit |
| Caps as pips, a capsule, or "Unlimited" | the same shapes and thresholds (pips up to 10) |
| A footer that follows the state | `footer` as a function of `{ status, used, total, remaining, overage, share, forecast }` |
| A meter with its value in words; polite status announcements; exact values behind the rolling digits | the same, through Eulen's `RollingNumber` and one polite `output` |
| `nearAt`, `startsAt`, `resetsAt`, `now`, `forecast`, `action` | the same props |

## 3. Not taken, and why

| Morphin | Eulen | Reason |
|---|---|---|
| Over, full and a full cap in red, with a destructive Badge | warning, with `triangle-alert` and words, in every case | limits are warnings, never failures (06-color.md §4 rule 4; CLAUDE.md §6 item 3) |
| Near shown by color alone (an amber Badge, amber pips) | "Close to the end of your allowance", "Almost full", each with its icon | never color alone (06-color.md §4 rule 2) |
| Its own palette (blue, teal, violet, pink) | the chart series of 06-color.md §5.1 (Royal Blue, Rose, Violet, Cornflower, Plum, Lilac), added as tokens 2 to 6 | Royal Blue leads a chart Eulen draws, and no series reads as a state (D17, §5.6) |
| A filled card | an outline card on the page | some series fall below 3:1 on `color.fill`: a chart never sits on a fill (06-color.md §5.1) |
| 30 px Medium figure, 14 px Medium title | `title-1` (1.75 rem) and `subhead`, SemiBold | Eulen's roles and its two weights (04-type.md §1–§2) |
| Daily columns in `foreground` 20% and 55% | `color.border.control` and `color.text.secondary`, and "above even use" in words | a data mark at 3:1 or more (WCAG 1.4.11), calm beside the main bar; deeper ink is not the only cue |
| Columns and the plot hidden, a hidden table beside them, read by pointer only | the columns as an ordered list of named items: one tab stop, arrows in the reading direction, Home and End; focus reads in the header | every value reachable by keyboard and screen reader (WCAG 2.1.1), as the Bar Chart |
| Bar widths animated (GSAP in Morphin's other charts) | every bar slides on `translate` inside its clipping capsule | transform only (09-motion.md §6); one animation engine, and CSS for simple changes (FRONTEND_TECH_STACK.md §2.1) |
| A 200 ms blur cross-fade when the header or figure reads a hovered item | the reading appears at once | frequent interaction gets no decorative motion (09-motion.md §2); the Bar Chart does the same |
| The bar mirrored with `scaleX(-1)` in right-to-left | logical layout and a direction factor on each `translate` | direction-aware by construction (12-design-system.md L7); text is never mirrored |
| `words`: any sentence replaced by a page's function | whole catalog messages in both languages; a page sets the unit through `format` or `formatQuantity` | full English and Arabic parity with plural rules; no sentences assembled outside the catalog (CLAUDE.md §5) |
| `unit` as a string ("credits") | `format` for units `Intl` names, `formatQuantity` for others | a fixed string cannot take Arabic's six plural forms |
| Caps inheriting the allowance's unit by default | each cap in its own `format` | "5 of 5 GB" for seats would be false |
| Truncated labels and lines | wrapping | nothing a student needs is clipped (large text) |
| A footer that turns to "Add 5,000 credits" near the limit | the playground offers credits only once the allowance is used up | `eulen-backend` presents overage at the moment of a block, never pre-sold (`UsageResponse.overage_credits`) |
| No loading state | `status="pending"`, before values and over them | every state is designed (12-design-system.md L10) |
| `reduceMotion` prop | the device setting and the account's "Reduce motion" (D10), through CSS | one place decides motion for the whole app |
| Morphin Card, Badge, ButtonGroup, Hugeicons, Tailwind | Eulen's Card, Badge, ButtonGroup, Lucide, plain CSS | the stack and Eulen's identity (FRONTEND_TECH_STACK.md; CLAUDE.md §4.1) |

## 4. Eulen's own usage

`GET /v1/usage` reports two pools (general, web search), each with two rolling windows (5 hours, 5 days) of remaining budget and capacity, plus purchased overage credits; the backend's own message about a window says "I'll tell you exactly when it refills" (`USAGE_WINDOW_APPROACHING`). The meter is general (D30) and takes no position on that model; `components/UsageMeter.md` §Using it with Eulen's usage records how a page maps it, and that a per-action breakdown or daily history would be a backend enhancement, not a client computation.

## 5. What Eulen adds

- **Component:** `src/components/usage-meter/` (`UsageMeter.tsx`, `usage.ts` for the arithmetic, `usage-meter.css`), and the rolling number moved to `src/components/rolling-number/` now that two components share it, with a `silent` prop so one change is heard once.
- **Tokens:** `--color-chart-series-2` to `-6`, `--color-chart-surface` and `--color-chart-axis` (`src/styles/tokens-color.css`, 06-color.md §5.7), as §5.7 anticipated for the first interface chart with a second series; `--type-title-1-size` and `-leading` (`src/styles/tokens.css`, 04-type.md §2.1).
- **Documents:** `components/UsageMeter.md`; 12-design-system.md §8; 06-color.md §5.7; 09-motion.md `motion.number`; 15-sound.md §4.
