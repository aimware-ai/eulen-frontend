# Study: Morphin's Switch, Slider and Date Picker

status: complete 2026-12-02
inputs: founder instruction of 2026-12-02, which names Morphin (morphin.dev) as inspiration for the aesthetics and interactions of three form controls without adopting its identity; Morphin's public documentation pages for its Switch, Slider and Date Picker (read 2026-12-02); Base UI 1.9's Switch, Slider and Popover documentation; the WAI-ARIA date picker dialog pattern; Eulen's own Checkbox, Number field and Select
unknowns: Morphin's license is not stated on the pages read (a copyright line only), so nothing was copied from its source (§4 later found the free components MIT licensed, on morphin.dev/docs and in the CLI's notice; still nothing was copied); Eulen's controls are written anew on Base UI and Eulen's tokens, and only documented behavior informed them. Morphin states no measurements or durations for these three controls, so every measurement below is Eulen's own.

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
| thumbs of unstated size (the source, read in §4, draws a 20 px tall track that is also the whole press area) | the Switch's 1 / 1.25 / 1.5 rem capsules with 0.625 / 0.875 / 1.125 rem thumbs, each thumb answering to 44 × 44 px inside a 44 px band; day cells 44 px | the target floor (CLAUDE.md §4.2) |
| a value line in numbers only | `getValueText` writes a value in the page's words, and each thumb is read the same way it is shown | a screen reader hears what a sighted student sees (WCAG 1.3.1, 4.1.2) |
| a range's ends named by the caller | each thumb named "Price, minimum" and "Price, maximum" by default, in both languages | a range is usable without extra work from each page |
| the Select's trigger and the dropdown surface | the same: the Select's trigger and the shared menu surface | one field, one floating layer, across Eulen |

## 3. What Eulen adds

One motion token, `--ease-toggle-land`, for the switch's landing (src/styles/tokens.css). The date picker's grid answers to the WAI-ARIA date grid keys, mirrored in Arabic: left is the next day there. The playground's "Formats and locales" specimen sets an English and an Arabic picker side by side, each in its own language and direction.

## 4. The Slider's capsule (follow-up, 2026-12-02)

An instruction of 2026-12-02 asked for a thicker capsule track and a compact thumb inside it, after Eulen's Switch and Morphin's Slider. This time Morphin's source was read as well as its pages: the `morphinui` CLI (0.1.2, MIT, a thin layer over the shadcn CLI) installs each component from its registry item (`https://morphin.dev/r/slider.json`, `switch.json`). The two items were fetched into a temporary directory outside the repository, read, rendered on morphin.dev in Chrome, and deleted. Nothing was copied and nothing became a dependency. Morphin's components are MIT; its identity (palette, type, accent focus ring) is its own and was not taken.

**Observed in the source and the rendering:**
- Track: `--slider-track` 14 / 20 / 28 px, fully round, in a secondary tint; the control is the track, so the press area is 14 to 28 px tall.
- Fill: the primary color, the track's full height, round only at the track's start (a range: square at both ends), ending under the thumb's center.
- Thumb: a primary pill as tall as the track and 8 px longer (22 × 14, 28 × 20, 36 × 28), with a lighter pill inset 2 px inside it and a 1 px shadow; Base UI's `thumbAlignment="edge"` keeps it inside the track at the ends.
- States: a press scales the inner pill to 0.9 on the pressed thumb only (Base UI marks every thumb of a range while one is dragged); focus is a 2 px accent outline 2 px from the thumb; disabled is the whole slider at 50% opacity; reduced motion drops the press.

**Taken, as concepts:** a capsule track that scales with the size; a fill as tall as the track; a compact thumb drawn inside the track's height, its ring in the fill's color; the press felt only by the thumb that moves.

**Not taken:** the pill thumb and its shadow (Eulen's thumb is the Switch's round knob, flat, as the button family draws); the accent color and the accent focus ring (ink and `color.focus`, 06-color.md); 50% opacity for disabled (the Switch's disabled drawing, which keeps the knob legible); the track as the only press area (Eulen keeps the 44 px band); `thumbAlignment="edge"` (it measures the thumb in script and hides it until measured; Eulen keeps Base UI's centered thumbs and pads the travel by half a capsule height in CSS, so nothing waits on a measurement); the sizes 14 / 20 / 28 px (Eulen's are the Switch's 16 / 20 / 24 px, so a slider and a switch side by side are one family).

**Revised 2026-12-03 (founder instruction):** the Slider's thumb is no longer the Switch's round knob. It is a rounded rectangle laid along the track, half as long again as it is tall (15 × 10, 21 × 14 and 27 × 18 px), its corners 0.35 of its height, still flat and in `color.background` inside the fill with the same 3 px ring; the travel is padded by half the thumb's length and that ring rather than by half a capsule height (`components/Slider.md` §Anatomy and measurements). Morphin's two-layer pill and its shadow remain not taken.
