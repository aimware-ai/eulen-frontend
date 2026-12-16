# Component spec: Time Picker

status: built 2026-12-13, its columns decided by the founders on 2026-12-14 (minutes in fives), in `src/components/time-picker/`, on Base UI Popover, the Select's trigger and the shared menu surface, live in the design playground at `/preview#time-picker`; approved by the founders 2026-12-14 (D37). Used by the Tasks form (`src/features/tasks/TaskFormScreen.tsx`) for a repeating task's time, a one-time task's time and a deadline's time, replacing three Selects of 48 rows each.
inputs: `research/2026-12-13-facts-timeline-time-picker-study.md` (TUFFUI's Slot Picker, ReUI's Time Picker); `components/DatePicker.md` (its sibling: trigger, popup, sounds), `Select.md`, `Dropdown.md` (the menu surface); 30-council-and-tasks.md (the task form; the account's time zone); `eulen-backend` (a task's time is kept to the minute: a rule's `BYHOUR` and `BYMINUTE`, a deadline's moment); `src/components/highlight/` (D31); 15-sound.md §4; FRONTEND_TECH_STACK.md §5.4; Base UI 1.9 Popover; CLAUDE.md §4.2, §5
unknowns: typed times (not built: a typed time in either digit system and clock needs its own normalizing, as typed dates do)
grounding: WCAG 2.2 (1.3.1, 1.4.1, 1.4.3, 1.4.10, 1.4.11, 2.1.1, 2.4.3, 2.4.7, 2.5.3, 2.5.8, 3.3.1, 3.3.2, 4.1.2), WAI-ARIA `listbox` (single choice, the choice following focus), in a non-modal `dialog`

## Purpose and admission

**Used for:** one time of day: when a task runs, when a deadline falls.
**Not for:** a date (the Date Picker), a duration, a time typed from a document, or a choice among a few named times (a Select or Radio).
**Primitive:** Base UI Popover, as the Date Picker: focus into the columns and back to the button, Escape and a press outside, positioning. The columns are Eulen's.

**Why columns:** a time is an hour, a minute and, on a 12-hour clock, AM or PM. A column for each keeps the popup the size of three short lists, however fine the minutes, and a time is set in up to three choices rather than found among 48 or 288.

**What it does not do:** decide which times are possible. Schedule rules (a time already past, a time that does not exist on a clock change) are the backend's, refused with their own message (30-council-and-tasks.md B1). The backend keeps a task's time to the minute; the picker offers minutes in fives.

## API

| Prop | Type | Job |
|---|---|---|
| `value` / `defaultValue` / `onValueChange` | `string \| null` | `HH:MM` on the 24-hour clock; controlled or not; a form's reset restores `defaultValue`; anything else shows as nothing chosen |
| `label` or `aria-label` | `string` | exactly one: a visible label, or a name where the context labels it |
| `placeholder` | `string` | while nothing is chosen; "Choose a time" by default |
| `name` | `string` | submits `HH:MM` in a hidden input |
| `description`, `error` | | the field's hint and error, under it (`FieldMessages`) |
| `disabled`, `readOnly` | `boolean` | read only shows the time with the read-only note, and does not open |
| `id`, `className` | | |

The clock is the interface's own, read from its formatting rather than assumed (`clockFace` in `time-of-day.ts`): whether it has AM and PM, where they go, and its digits. English and Arabic both use a 12-hour clock ("6:30 PM", "٦:٣٠ م"); a 24-hour clock would show 24 hours and no third column. The time is a wall-clock time with no zone of its own; the form says whose zone it is ("Times are in Asia/Amman.").

## Anatomy and measurements

| Part | Values |
|---|---|
| Button | the Select's trigger (`select.css`), outline, medium, a clock at its start in `color.text.secondary` |
| Popup | the menu surface, 0.375 rem padding, as wide as its columns (11.875 rem), never wider than the room the positioner leaves; 6 px below the button, start-aligned, flipping above where there is no room |
| Columns | Hour (12, 1 … 11), Minute (00, 05 … 55) and AM or PM, 0.25 rem apart; each 3.5 rem wide and five rows tall (14.25 rem), scrolling within itself, its scrollbar not drawn; two rows of room above the first row and below the last, so any row can sit in the middle |
| Order | the hour and the minute read left to right in both languages, as a time's digits do; AM or PM where the language writes them, at the end of the line: right of the minute in English, left of the hour in Arabic ("٩:٠٠ ص" drawn right to left) |
| Row | a pill at least 44 px tall, 0.9375 rem (1 rem in Arabic), tabular figures, centered, never wrapping, 2 px apart, snapping to the middle when scrolled |
| Chosen row | ink (`color.text.primary`) with `color.background` text, SemiBold; held in the middle of its column, so the three read across as one time |
| A minute between the steps | kept in its place among them while it is the time's (a task saved at 7:07 shows 00, 05, 07, 10 …), gone once another is chosen |

## Color and states

| State | Visual | Behavior |
|---|---|---|
| Nothing chosen | the placeholder in the trigger's placeholder color; no row in ink | the first key or press in a column sets a time, the rest from midnight (12:00 AM) |
| Chosen | the time in the button; its rows in ink | |
| Open | the popup; the sliding highlight under the pointer or the keyboard's row | |
| Invalid | the trigger's error edge and the error under it | `aria-invalid`, described by the error |
| Read only | the trigger's read-only look and the read-only note | does not open |
| Disabled | the trigger's disabled colors | does not open; its hidden input is not submitted |

**Forced colors:** the menu surface's `CanvasText` edge, a `CanvasText` edge on each row; the chosen rows in `Highlight` / `HighlightText`, kept from the system's text backplate (`forced-color-adjust: none`), which would otherwise cover their words with `Canvas`; focus outlined in `Highlight`.

## Behavior

- **Opening:** a press, Enter or Space; focus lands on the chosen hour, or the first hour.
- **A choice applies at once:** a press on a row, or ArrowUp and ArrowDown, Home and End within a column, changes the time in the button and the form, and the column glides to hold it in the middle. In a column with nothing chosen, the first arrow chooses the row holding focus. Space chooses the row holding focus.
- **Between columns:** ArrowLeft and ArrowRight, as the columns are drawn (so in Arabic, ArrowLeft from the hour goes to AM or PM); Tab and Shift+Tab, in the order a time is said: hour, minute, AM or PM, and Tab past the last column moves on to the next field, closing the popup. One tab stop per column: its chosen row.
- **Closing:** Enter, Escape or a press outside, focus back on the button. The time stays as chosen: each choice already applied, as a native time field's does.
- At a column's edge, a key does nothing and the page does not scroll.

## Motion

The menu surface's entrance and exit (`Dropdown.md` §Motion; reduced, opacity alone). After a choice the columns scroll smoothly to hold it in the middle; when the popup opens they are already there; under reduced motion they move at once. The sliding highlight (09-motion.md §4.10). A row presses to the choice scale with its hit area kept (09-motion.md §4.8); under reduced motion nothing scales.

## Sound

As the Date Picker (15-sound.md §4): `select` when it opens; `select` for a row pressed that changes the time (none for the row already chosen); `close`, subtle, whenever it closes. The arrow keys are silent, as moving through a list is: what they choose is seen in the column and the button, and heard from a screen reader.

## Accessibility contract

- **Button:** named by its label and the time it holds as one message (`timePicker.trigger`: "Time, 9:00 AM"), described by its hint, error and the read-only note.
- **Popup:** a non-modal `dialog` named "Choose a time", in the field's `lang` and `dir`; inside, a `listbox` per column named Hour, Minute and AM or PM, each described by the whole time ("9:30 AM"), so a row alone ("30") is heard with the time it makes; each row an `option` with `aria-selected`, named by the words it shows.
- **Reflow and text size:** at 320 px the popup fits with room to spare; at 200% text its columns widen with the text and every row is read whole.

## Copy

`timePicker.trigger`, `timePicker.placeholder`, `timePicker.dialog`, `timePicker.hour`, `timePicker.minute`, `timePicker.period`, in English and Arabic (`src/lib/i18n/messages.ts`).

## Tests

`src/components/time-picker/TimePicker.test.tsx` (15): reading and writing `HH:MM`; the clock read from English, Arabic and a 24-hour locale; minutes in fives with a minute between them kept; naming and description; the placeholder; opening on the chosen time in three columns with one tab stop each; a press applying at once, with `select` only on a change; the keys within and between columns and Enter closing quietly; a minute between the steps; nothing chosen; Arabic digits and the order of the columns; Escape; read only; invalid, the hidden input and a form reset; disabled. `e2e/facts-timeline-time-picker.spec.ts` (Chromium, Firefox, WebKit): the keys, 44 px rows and the chosen rows held in the middle before and after a choice; Arabic digits and the columns' order; 320 px; axe (WCAG 2.2 AA) while open. `e2e/press-target.spec.ts` holds a press at a row's edge. `e2e/appearance.spec.ts` (Chromium) pins the chosen rows' forced colors. `e2e/backend/tasks.spec.ts` sets a task's time with it against the real backend.

## Owner and version introduced

Introduced on 2026-12-13; owned by the frontend design system.
