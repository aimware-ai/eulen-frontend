# Component spec: Date Picker

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-02), in `src/components/date-picker/`, on Base UI Popover, the Select's trigger and the shared menu surface, with a calendar written on `Intl`; live in the design playground at `/preview#date-picker`.
inputs: founder instruction of 2026-12-02; `components/Select.md` (the trigger, sizes and states); `components/Dropdown.md` (the menu surface); `research/2026-12-02-switch-slider-date-picker-study.md`; FRONTEND_TECH_STACK.md §5.4 (Arabic-Indic digits, the Gregorian calendar in both languages); 09-motion.md; 15-sound.md; Base UI 1.9 Popover; the WAI-ARIA date picker dialog pattern; CLAUDE.md §4–§6
unknowns: the product's dated fields (03-ia-map.md); typed dates (not built: a typed date in either digit system and order needs its own normalizing, like the Number field's); other calendars than the Gregorian (none is configured, FRONTEND_TECH_STACK.md §5.4)
grounding: WCAG 2.2 (1.3.1, 1.4.1, 1.4.3, 1.4.10, 1.4.11, 2.1.1, 2.4.3, 2.4.7, 2.5.8, 3.3.1, 3.3.2, 4.1.2, 4.1.3), WAI-ARIA date picker dialog and grid patterns, HIG-PRINCIPLES

## Purpose and admission

**Used for:** one date or a span of days, chosen from a month: an exam day, a study break.
**Not for:** a time of day (the Time Picker, `TimePicker.md`), a date typed from a document (an `Input`, until typed dates are built), dates far in the past such as a birth date (paging back month by month is slow).
**Primitive:** Base UI Popover (focus into the calendar and back, Escape and a press outside close it, positioning). Base UI has no calendar, and adding a calendar library would change the stack (FRONTEND_TECH_STACK.md §1.2), so the month grid is Eulen's, written on `Intl.DateTimeFormat` (`Calendar.tsx`, `calendar-date.ts`).

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `label` or `aria-label` | string | — | one is required |
| `mode` | `single`, `range` | `single` | one date, or a first and last day |
| `value` / `defaultValue` / `onValueChange` | `"YYYY-MM-DD"` or `{ start, end }`, or `null` | — | ISO 8601 calendar dates; `null` is empty |
| `format` | `Intl.DateTimeFormatOptions` | day, short month, year | how the date is written, in the interface's language and digits; a range is written as one span |
| `min`, `max` | `"YYYY-MM-DD"` | — | the span that can be chosen |
| `isDateUnavailable` | `(date) => boolean` | — | days that cannot be chosen besides those outside the span |
| `weekStartsOn` | 0–6 | the language's | Sunday in English, Saturday in Arabic (CLDR) |
| `size` | `sm`, `md`, `lg` | `md` | the Select's 2, 2.25 and 3 rem |
| `placeholder`, `fullWidth`, `description`, `error` | — | — | as the Select |
| `name` | string | — | submits `2026-12-14`, or `2026-12-14/2026-12-20` for a range |
| `required`, `disabled`, `readOnly` | boolean | — | required leaves out Clear; read only shows the date and does not open |
| `open` / `defaultOpen` / `onOpenChange`, `id`, `className` | — | — | |

## Anatomy and measurements

**Button:** the Select's outline trigger, at least 13 rem wide, with a calendar icon at its start and the date or the placeholder; its hit area is 44 px tall at every size.
**Calendar:** the menu surface, padded 0.75 rem and 0.75 rem from the screen's edges: a header with the previous and next month buttons (ghost icon buttons) around the month and year; a row of narrow weekday letters (each column's full name is its `abbr`); six weeks of 44 px day cells, always six, so the calendar keeps its height; a footer with the range's instruction and Clear, when either applies.
**Text:** the month and year 1 rem SemiBold (1.0625 rem in Arabic), tabular figures; the weekday letters 0.8333 rem (0.90625 rem in Arabic), secondary text; the days 0.9375 rem (1 rem in Arabic), tabular figures; the footer's instruction 0.8333 / 1.125 rem (0.90625 / 1.375 rem in Arabic), secondary text. The smallest are the readability floor (`04-type.md` §2.4).
**Days:** round. Today is ringed and semibold. A chosen day is ink with background-colored digits. A range is a band of `color.fill` between its two ink ends, rounded at its ends and at the end of each week. Days of the months either side are secondary text and can be chosen. A day that cannot be chosen is struck through, not only paler.
**Narrow screens:** the room around the days gives way before the days. Below 310 px and 3 rem of room (seven 44 px days, the 2 px edge, and 0.75 rem of padding and of margin at each side; 353.2 px at the default text size), the margin to the screen's edges shrinks to none, then the padding shrinks to 0.25 rem, so the days stay 44 px down to 310 px and 0.5 rem of room (317.2 px). The room is the page's width without a classic scrollbar, the space the calendar is placed in. Where scrollbars overlay the page, as on phones, the room is the viewport, so a 320 px screen (the reflow width, WCAG 1.4.10) keeps 44 px days. Only in less room do the seven days share the width, still well over WCAG 2.5.8's 24 px: 42 px at 320 px with a 15 px classic scrollbar. The page never scrolls sideways. `DatePicker.tsx` measures the room (`documentElement.clientWidth`, watched by a ResizeObserver, so a scrollbar that comes or goes counts). It passes the room to the CSS as `--calendar-room` and gives the positioner the same margin (`calendarMargin`), from the `--target-min` token. Where the space beside the button is short, the calendar keeps the menu surface's height limit and scrolls inside it.

## Color and states

The trigger's are the Select's (outline, focus ring, invalid, disabled, dashed read-only). Days: the sliding highlight (`color.fill`, a step darker on a range's band) under the day the pointer or the keyboard is on, the press scale, the 2 px focus ring. The highlight lies under a chosen day's ink and today's ring, and the pointer passes over unavailable days. Forced colors: `Highlight` for chosen days, their numbers in `HighlightText` kept from the system's text backplate (`forced-color-adjust: none`), `CanvasText` edges for today and the band, `GrayText` for unavailable days.

## Behavior

**Opening.** A press, Enter or Space on the button (or the page, through `open` or `defaultOpen`) opens the calendar on the chosen day, or on today, inside the span; that day holds the grid's one tab stop and takes focus.
**Keys (in the grid).** Arrows move by day and week, left and right following the reading direction (in Arabic, left is the next day); Home and End go to the week's first and last day; Page Up and Page Down move by month, and with Shift by year; Enter or Space chooses; Tab moves between the month buttons, the grid and the footer; Escape closes and returns focus to the button. At the first or last month of the span, its button rests (`aria-disabled`) and keeps focus. Choosing a day of the month either side shows that month, and focus stays on the day.
**Choosing.** One date closes the calendar and returns focus to the button. A range takes two presses in either order: after the first, the band follows the pointer or the focused day, and the footer says "Now choose the last day."; the second closes it. Clear empties an optional date.
**Language.** Dates, weekday and month names and digits are the interface's (Arabic-Indic in Arabic), in the Gregorian calendar, formatted in UTC from the ISO date so no time zone moves a day. "Today" is the student's own day. The calendar keeps the language and direction of the field that opened it, even inside a page in the other language.
**Forms.** The date submits under `name` as ISO 8601 through a hidden input; a form's reset brings back the first value. Required is the form's to report on submit (`error`), cleared by the next choice.

## Motion

The popover grows in from its button and fades out on the menu surface's motion. A new month slides in 0.75 rem from the side it came from over `motion.enter`, with its title, mirrored in Arabic. Moving across the days, by pointer or by arrow keys, the sliding highlight glides from day to day in the days' round shape, with the Dropdown's values (`09-motion.md` §4.10, `ItemHighlight`): it follows the pointer and the keyboard; it holds its day over the gaps and over unavailable days; leaving the grid, it returns to the day the keyboard focused, or fades out where it is. A new month slides over it: for the slide's 320 ms the highlight waits at its day's place, under the band if the day is on one, and shows once the month has landed. Days press to `motion.press-scale-choice`; a chosen day's colors change on `motion.row`. Reduced form: the popover fades in and out on opacity alone (`motion.reduced-fade`, 150 ms, 09-motion.md §5), with nothing travelling, scaling or blurring, months change without sliding, the highlight moves to its day at once, no press.

## Sound

As the Select it looks like (15-sound.md §4): opening plays `select`, closing a subtle `close`; a chosen day plays `select` (which outranks the close it causes); a month change, by its buttons or Page Up and Page Down, plays `navigate`, subtle, back when it goes back. Clear plays the ghost button's `tap`.

## Accessibility contract

- **Button:** named by its label and then the date it holds, as one message whose separator is the language's ("Exam day, Dec 14, 2026"; "يوم الاختبار، ١٤ ديسمبر ٢٠٢٦"), described by the hint and error; not through `aria-labelledby`, which crashed Playwright's Firefox (2026-12-02); `aria-haspopup="dialog"` and `aria-expanded`.
- **Calendar:** a dialog named "Choose a date" (or "Choose the first and last day"); the grid is named by the month and year, which is announced politely as it changes; each day is a button named by its full date, `aria-current="date"` for today, `aria-selected` on the cells of the chosen day or of every day in a chosen range, `aria-disabled` when it cannot be chosen; the range's instruction is a polite live region.
- **Focus:** a day the keyboard moves to shows its focus ring in every browser (it is focused with `focusVisible`: Firefox would otherwise draw no ring when the calendar was opened with a press), and the sliding highlight lies under it.
- **Targets:** 44 px for the button and each day, down to 317.2 px of room at the default text size (above).
- **Read only:** a button cannot carry `aria-readonly`, so "Read only" follows the hint and error in its description (`12-design-system.md` §7, item 8); it keeps its focus stop and does not open.

## Tests

`calendar-date.test.ts`: ISO dates and impossible dates, weekdays, month lengths and leap years, moving by months across years, the six-week grid for either first day, today in local time, CLDR week starts, clamping. `DatePicker.test.tsx`: name, description and placeholder; opening on today with its sound; every grid key; Arabic keys, week and digits; month buttons and the span; unavailable days; ranges in either order; the sliding highlight following the arrow keys from a keyboard opening, tinted on the band; Clear and required; Escape; read only and disabled; errors; controlled; formats; form values and reset. `e2e/date-picker.spec.ts` (Chromium, Firefox, WebKit): drawn sizes and hit area, keys and focus return, 44 px days (and at 358, 340, 320 and 318 px of viewport in both languages, inside the screen with no sideways scroll, and shared equally at 280 px), axe with the calendar open, ranges with the band, the Arabic grid and keys, both languages side by side, the sliding highlight following the pointer and the arrow keys, with the focus ring shown, in English and in Arabic, and placed at once under reduced motion; the month slide and reduced motion, read only, disabled and the span, the form's error and success. Axe (WCAG 2.2 AA) with the whole playground, in every appearance and both languages.

## Owner and version introduced

Introduced on 2026-12-02; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
