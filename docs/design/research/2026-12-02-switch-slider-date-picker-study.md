# Study: Morphin's Switch, Slider and Date Picker

status: complete 2026-12-02
inputs: founder instruction of 2026-12-02, which names Morphin (morphin.dev) as inspiration for the aesthetics and interactions of three form controls without adopting its identity; Morphin's public documentation pages for its Switch, Slider and Date Picker (read 2026-12-02); Base UI 1.9's Switch, Slider and Popover documentation; the WAI-ARIA date picker dialog pattern; Eulen's own Checkbox, Number field and Select
unknowns: Morphin's license is not stated on the pages read (a copyright line only), so nothing was copied from its source; Eulen's controls are written anew on Base UI and Eulen's tokens, and only documented behavior informed them. Morphin states no measurements or durations for these three controls, so every measurement below is Eulen's own.

Evidence behind `components/Switch.md`, `Slider.md` and `DatePicker.md`. Nothing was bought and nothing became a dependency.

## 1. What was observed

- **Switch:** an on or off choice that applies at once, the thumb landing with a small bounce; sizes, thumb icons that swap with a blur, a group under a legend, controlled, disabled and read only, in a form. On Base UI Switch; Space and Enter toggle it.
- **Slider:** a value or a range picked by feel, with a label and a live value that rolls as it changes; sizes, a range, formatted values, vertical, controlled, disabled. On Base UI Slider, one native range input per thumb; the usual keys (arrows, Page Up and Down, Home and End); a press scale on the thumb.
- **Date Picker:** a field-like button that opens a calendar in a popover, for a date or a range, formatted for any locale; sizes, formats and locales, states (including a weekdays-only example), in a form that submits `yyyy-mm-dd` (a range as `start/end`). Base UI Popover for the popover; the calendar is built on react-day-picker. Focus moves to the chosen day or today; Escape returns it to the button.

## 2. Where Eulen differs, and why

| Morphin | Eulen | Reason |
|---|---|---|
| a calendar on react-day-picker | a calendar written on `Intl` and Base UI Popover (`src/components/date-picker/`) | Base UI 1.9 has no calendar, and adding a calendar library is a stack change (FRONTEND_TECH_STACK.md §1.2); `Intl` already gives every month name, weekday and digit in both languages |
| an English placeholder and a locale prop | the interface's own language, digits (Arabic-Indic in Arabic) and first day of the week (Sunday in English, Saturday in Arabic, from CLDR) | one experience in two languages (CLAUDE.md §5); a date picker in Arabic inside an English page keeps its own direction, digits and week |
| a bounce left unspecified | `--ease-toggle-land`, an overshoot of 0.52, 0.69 and 0.86 px over the three sizes' travel | inside the 1 px overshoot 09-motion.md allows for a toggle |
| thumb icons that blur as they swap | the icons cross-fade with the thumb, at `motion.icon` | Eulen keeps blur for floating layers (materials) |
| a live value that rolls | a value that changes in place, in tabular digits | a slider dragged across its range would roll dozens of times a second, past the motion budget; the thumb carries the movement |
| an accent-colored track and thumb | ink (`color.text.primary`) on a quiet rail | the brand color is kept for its own places (06-color.md), as on the Checkbox and Radio |
| thumbs of unstated size | 16 / 20 / 24 px thumbs, each answering to 44 × 44 px; day cells 44 px | the target floor (CLAUDE.md §4.2) |
| a value line in numbers only | `getValueText` writes a value in the page's words, and each thumb is read the same way it is shown | a screen reader hears what a sighted student sees (WCAG 1.3.1, 4.1.2) |
| a range's ends named by the caller | each thumb named "Price, minimum" and "Price, maximum" by default, in both languages | a range is usable without extra work from each page |
| the Select's trigger and the dropdown surface | the same: the Select's trigger and the shared menu surface | one field, one floating layer, across Eulen |

## 3. What Eulen adds

One motion token, `--ease-toggle-land`, for the switch's landing (src/styles/tokens.css). The date picker's grid answers to the WAI-ARIA date grid keys, mirrored in Arabic: left is the next day there. The playground's "Formats and locales" specimen sets an English and an Arabic picker side by side, each in its own language and direction.
