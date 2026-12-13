# Component spec: Time Picker

status: built 2026-12-13, in `src/components/time-picker/`, on Base UI Popover, the Select's trigger and the shared menu surface, live in the design playground at `/preview#time-picker`; open to the founders' review. Used by the Tasks form (`src/features/tasks/TaskFormScreen.tsx`) for a repeating task's time, a one-time task's time and a deadline's time, replacing three Selects of 48 rows each.
inputs: `research/2026-12-13-facts-timeline-time-picker-study.md` (TUFFUI's Slot Picker); `components/DatePicker.md` (its sibling: trigger, popup, sounds, keyboard), `Select.md`, `Dropdown.md` (the menu surface); 30-council-and-tasks.md (the task form; the account's time zone); `src/components/highlight/` (D31); 15-sound.md §4; FRONTEND_TECH_STACK.md §5.4; Base UI 1.9 Popover; CLAUDE.md §4.2, §5
unknowns: typed times (not built: a typed time in either digit system and clock needs its own normalizing, as typed dates do)
grounding: WCAG 2.2 (1.3.1, 1.4.1, 1.4.3, 1.4.10, 1.4.11, 2.1.1, 2.4.3, 2.4.7, 2.5.8, 3.3.1, 3.3.2, 4.1.2), WAI-ARIA `listbox` with `group`s, in a non-modal `dialog`

## Purpose and admission

**Used for:** one time of day from a known set: when a task runs, when a deadline falls.
**Not for:** a date (the Date Picker), a duration, a time typed from a document, or a choice among a few named times (a Select or Radio).
**Primitive:** Base UI Popover, as the Date Picker: focus into the times and back to the button, Escape and a press outside, positioning. The grid of times is Eulen's.

**Why not the Select:** a day in half hours is 48 rows in one column, read by scrolling. Four to a row under the part of the day puts the whole day on screen, the hour and its half side by side, as a calendar puts a month.

**What it does not do:** decide which times are possible. The caller passes `times`; schedule rules (a time already past, a time that does not exist on a clock change) are the backend's, refused with their own message (30-council-and-tasks.md B1).

## API

| Prop | Type | Job |
|---|---|---|
| `times` | `readonly string[]` | the times that can be chosen, `HH:MM` on the 24-hour clock; sorted, de-duplicated, anything else ignored |
| `value` / `defaultValue` / `onValueChange` | `string \| null` | controlled or not; a form's reset restores `defaultValue` |
| `label` or `aria-label` | `string` | exactly one: a visible label, or a name where the context labels it |
| `placeholder` | `string` | while nothing is chosen; "Choose a time" by default |
| `name` | `string` | submits `HH:MM` in a hidden input |
| `description`, `error` | | the field's hint and error, under it (`FieldMessages`) |
| `disabled`, `readOnly` | `boolean` | read only shows the time with the read-only note, and does not open |
| `id`, `className` | | |

Times are written with `timeStyle: short` in the interface's language and digits ("6:30 PM", "٦:٣٠ م"). The time is a wall-clock time with no zone of its own; the form says whose zone it is ("Times are in Asia/Amman.").

## Anatomy and measurements

| Part | Values |
|---|---|
| Button | the Select's trigger (`select.css`), outline, medium, a clock at its start in `color.text.secondary` |
| Popup | the menu surface, as wide as four 4.5 rem columns 4 px apart, 12 px padding and a gutter kept for a scrollbar where scrollbars take room (a classic scrollbar widens the popup, never narrows the times); never wider than the room the positioner leaves (the viewport less 12 px each side, without the page's scrollbar); scrolls inside the height left, opening on the chosen time; 6 px below the button, start-aligned |
| Part of the day | Night (00:00–05:59), Morning, Afternoon, Evening, in six-hour quarters; a part with no times is left out; its name in `footnote` SemiBold, `color.text.secondary`, 8 px apart from the next part |
| Time | a pill at least 44 px tall, 0.875 rem (0.9375 rem in Arabic), tabular figures, centered, never wrapping |
| Chosen time | ink (`color.text.primary`) with `color.background` text, SemiBold |
| Columns | four; three under 18.5 rem of list and two under 14 rem (a phone's width, large text), so every time is read whole |

## Color and states

| State | Visual | Behavior |
|---|---|---|
| Nothing chosen | the placeholder in the trigger's placeholder color | |
| Chosen | the time in the button; in ink in the grid | |
| Open | the popup; the sliding highlight under the pointer or the keyboard's time | |
| Invalid | the trigger's error edge and the error under it | `aria-invalid`, described by the error |
| Read only | the trigger's read-only look and the read-only note | does not open |
| Disabled | the trigger's disabled colors | does not open; its hidden input is not submitted |

**Forced colors:** the menu surface's `CanvasText` edge; the chosen time in `Highlight` / `HighlightText`; focus outlined in `Highlight`.

## Behavior

- **Opening:** a press, Enter or Space; focus lands on the chosen time, or the first.
- **Keys** (one tab stop, roving): ArrowLeft and ArrowRight move one time, mirrored in Arabic; ArrowUp and ArrowDown one row, keeping the column, across parts of the day, following the number of columns drawn; PageUp and PageDown to the same place in the part before or after; Home and End to the day's first and last time; Enter or Space chooses. At an edge, focus stays and the page does not scroll.
- **Choosing** closes the popup and returns focus to the button. Escape and a press outside close it without choosing.

## Motion

The menu surface's entrance and exit (`Dropdown.md` §Motion; reduced, opacity alone). The sliding highlight (09-motion.md §4.10). A time presses to the choice scale with its hit area kept (09-motion.md §4.8); under reduced motion nothing scales.

## Sound

As the Date Picker (15-sound.md §4): `select` when it opens; `select` for a time chosen (closing then adds nothing); `close`, subtle, when it closes without a choice; `navigate`, subtle, with direction, for PageUp and PageDown.

## Accessibility contract

- **Button:** named by its label and the time it holds as one message (`timePicker.trigger`: "Time, 9:00 AM"), described by its hint, error and the read-only note.
- **Popup:** a non-modal `dialog` named "Choose a time", in the field's `lang` and `dir`; inside, a `listbox` named by the label, one `group` per part of the day named by its heading, each time an `option` with `aria-selected`.
- **Reflow and text size:** the columns drop to three and two before a time would be cut; at 320 px and at 200% text nothing scrolls sideways.

## Copy

`timePicker.trigger`, `timePicker.placeholder`, `timePicker.dialog`, `timePicker.part.night|morning|afternoon|evening`, in English and Arabic (`src/lib/i18n/messages.ts`).

## Tests

`src/components/time-picker/TimePicker.test.tsx` (13): reading `HH:MM`, the four parts, ordering and grouping; naming and description; the placeholder; opening on the chosen time in four groups of 48 options and choosing; the keyboard model; moving by three columns where three are drawn; Arabic mirroring and digits; Escape with a quiet close; read only; invalid, the hidden input and a form reset; disabled. `e2e/facts-timeline-time-picker.spec.ts` (Chromium, Firefox, WebKit): the keyboard model and 44 px times, Arabic mirroring and digits, three whole columns at 320 px, axe (WCAG 2.2 AA) while open. `e2e/backend/tasks.spec.ts` sets a task's time with it against the real backend.

## Owner and version introduced

Introduced on 2026-12-13; owned by the frontend design system.
