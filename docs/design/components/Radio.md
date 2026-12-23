# Component spec: Radio

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-01), in `src/components/radio/`, on the shared choice drawing `src/components/choice/`, live in the design playground at `/preview#radio`.
inputs: founder instruction of 2026-12-01; `research/2026-12-01-form-controls-study.md`; `components/Checkbox.md` (the shared drawing); `components/Dropdown.md` (the rows variant); 06-color.md, 09-motion.md, 15-sound.md; Base UI 1.9 RadioGroup and Radio; CLAUDE.md §4–§6
unknowns: the product's settings pages (03-ia-map.md)
grounding: WCAG 2.2 (1.3.1, 1.4.1, 1.4.11, 2.1.1, 2.4.7, 2.5.8, 3.3.1, 3.3.2, 4.1.2), HIG-PRINCIPLES

## Purpose and admission

**Used for:** one choice among two to about six, all worth seeing at once: an answer length, a study mode, a quiz difficulty.
**Not for:** a long list (use `Select`), several choices (use `Checkbox`), a few short choices side by side that change the page at once (a `SegmentedControl`).
**Primitive:** Base UI RadioGroup and Radio: a `radiogroup` of `radio`s with one tab stop, arrow keys that move and choose, and native inputs for forms.

## API

**RadioGroup:** `legend` or `aria-label`; `value` / `defaultValue` (string or null) / `onValueChange(value, details)`; `name`; `required`; `disabled`; `readOnly`; `description`; `error`; `orientation` (`vertical`, `horizontal`); `size` (`sm`, `md`); `variant` (`list`, `cards`, `rows`); `inputRef`.
**Radio:** `value`; `label` or `aria-label`; `description`; `disabled`; `readOnly`; `size`; `labelPosition` (`end`, `start`); `icon` (cards and rows).

## Anatomy and measurements

The Checkbox's row, card and group, with a circle: 1 rem (0.875 rem), the control edge; the chosen circle fills with ink and a dot of the background color, 0.375 rem (0.3125 rem), lands in it.
**Rows:** the Dropdown's row geometry (44 px tall, the menu-item radius, its sliding highlight), with the icon leading, the words, and the radio closing the row, for a choice that reads like a menu.
**Cards:** as the Checkbox's; the chosen card is outlined in ink.

## Color and states

As the Checkbox: hover, focus-visible ring (around the card or row in those variants), invalid edge with the error under the group, disabled, dashed read-only (when chosen, the dot and the edge in ink without the fill), forced colors.

## Behavior

- **Keyboard:** Tab reaches the chosen radio (or the first); the arrow keys move between radios and choose as they go, skipping unavailable ones; in Arabic, Left moves forward and Right back. A press anywhere on a row chooses it.
- **Controlled:** the page can hold the choice (the playground's "Text size" changes the passage beside it).
- **Forms:** the chosen value submits under `name`. A required group with nothing chosen is the form's to report on submit (`error`), cleared by the next choice.

## Motion

Two beats, as the Checkbox: the circle fills (120 ms, `motion.feedback`), then the dot lands from 0 with `ease.toggle`'s small settle (`motion.icon`, 200 ms, delayed by the fill). The press settles to 90%. Reduced form: the change is immediate.

**Rows:** the sliding highlight (`09-motion.md` §4.10, `ItemHighlight`), with the Dropdown's values, under the row the pointer is on or the arrow keys moved to; the pointer passes over disabled and read-only rows; it does not rest on the chosen row, whose radio shows the choice. Reduced form: it moves to its row at once.

## Sound

`select`, forward or back by where the choice moved in the list (15-sound.md §4). A choice the page makes is not sounded. The form plays `error`, subtle, when it rejects the group.

## Accessibility contract

`radiogroup` named by its legend, with `aria-required` and `aria-invalid`, described by its hint and error; each `radio` named by its label and described by its description; one tab stop; meaning never by color alone (the dot, the error icon); 44 px targets.

Read only: the group carries `aria-readonly`; each radio in a read-only group, or read only on its own, says "Read only" after its description (`12-design-system.md` §7, item 8).

## Tests

`Radio.test.tsx`: the group's and options' names and descriptions, arrow keys with the forward and back cues, choosing by the row, a controlled value with an unsounded page change, required and invalid with form submission, skipping an unavailable option, read-only and disabled, the cards and rows layouts, the rows' sliding highlight (only in rows) and the group's size. `e2e/forms.spec.ts`: arrow keys toward the inline end in English and Arabic, the dot's delay and the inked card, the rows' highlight gliding under the pointer and the arrow keys, the form's error and success.

## Owner and version introduced

Introduced on 2026-12-01; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
