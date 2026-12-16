# Component spec: Number field

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-02), in `src/components/number-field/`, on the Input's shell and the shared field parts, live in the design playground at `/preview#number-field`.
inputs: founder instruction of 2026-12-02; `components/Input.md` (the shell, label, hint, error, sizes and states); `research/2026-12-01-form-controls-study.md`; FRONTEND_TECH_STACK.md §5.4 (Arabic-Indic digits; numeric fields accept both systems); 15-sound.md; Base UI 1.9 NumberField (its documentation and its v1.9.0 parsing source); CLAUDE.md §4–§6
unknowns: the product's numeric settings (03-ia-map.md); percentages, units and currency (not built: none is needed yet, and each changes what typed text means)
grounding: WCAG 2.2 (1.3.1, 1.4.1, 1.4.3, 1.4.11, 2.1.1, 2.4.7, 2.5.8, 3.3.1, 3.3.2, 4.1.2, 4.1.3), WAI-ARIA spin button pattern, HIG-PRINCIPLES

## Purpose and admission

**Used for:** a number the student types or adjusts in a form or a setting: cards per session, a daily goal in minutes, hours of study, a page to go to.
**Not for:** a number picked from a few named choices (use radios or a `Select`), a quantity that is a slider's job, identifiers that only look like numbers (a phone number, a student ID, a code: use `Input`, as they keep their own digits and leading zeros).
**Primitive:** Base UI NumberField: a text input (a native `type="number"` refuses Arabic-Indic digits), a hidden native number input that carries the value in a form, and the − and + buttons.

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `label` or `aria-label` | string | — | one is required |
| `value` / `defaultValue` / `onValueChange` | `number \| null` / `number` / `(value, details)` | — | controlled or not; `null` is an empty field; `details.reason` says how it changed |
| `min`, `max` | number | — | the range; a number outside it becomes the nearest end when the field is left |
| `step` | number | 1 | what a button, an arrow key or Alt with an arrow key adds |
| `largeStep` | number | ten steps | what Shift with an arrow key adds |
| `decimals` | number | the step's decimals | the most digits after the decimal mark; 0 refuses the mark itself |
| `size` | `sm`, `md`, `lg` | `md` | the Input's sizes |
| `steppers` | boolean | true | the − and + buttons; the arrow keys step either way |
| `description`, `error` | — | — | as the Input |
| `name`, `required`, `disabled`, `readOnly`, `placeholder`, `id` | — | — | native |
| `ref` | `Ref<HTMLInputElement>` | — | the visible input |

## Anatomy and measurements

The Input's shell, label, hint and error. With steppers, the shell is inset 0.25 rem and holds − at its inline start, the number centered, and + at its inline end: round ghost buttons the shell's inner height less 0.5 rem (1.375 / 1.625 / 2.375 rem), with 0.875 / 1 / 1.125 rem icons in secondary text. Split, the buttons never share a hit area, and each answers to 44 × 44 px. Digits are tabular, so a number does not shift as it steps. Without steppers, the number sits at the start like any text.

## Color and states

The Input's: edge, focus ring, invalid, disabled, dashed read-only, forced colors. The buttons are the ghost button's: `color.fill` on hover, a deeper fill and the press scale while pressed; at the end of the range, and in a read-only or disabled field, they rest in the disabled color (forced colors: `ButtonText`, `GrayText` when resting, `Highlight` on hover).

## Behavior

**Typing and normalizing (`normalize.ts`).** Each change is normalized before it is parsed:
- Digits in any system are read: Western, Arabic-Indic, Persian, full-width.
- Every comma (`,` `٬` `،` `，`) is read as the thousands separator and every point (`.` `٫` `．`) as the decimal mark, in the interface locale's own form. So `1,234.5` reads as 1234.5 in Arabic as in English, where Base UI alone would read it as 1.
- Spaces a pasted number carries are removed, and the caret keeps its place.
- What would be a guess is refused, and the text stays as it was: a second decimal mark, a decimal mark in a field for whole numbers, more digits after the mark than the field keeps (it is never rounded away), letters.
- Paste takes the same path as typing.

**Leaving the field.** It shows the number it understood, in the interface's digits (Arabic-Indic in Arabic, with the Arabic decimal and thousands separators and the letter mark that keeps a minus before the number). A number outside the range becomes the nearest end, and the field says so, politely: "Changed to 50, the most allowed." An empty field holds no number (`null`).

**Keys.** Up and Down step; Shift steps by `largeStep`; Home and End go to `min` and `max` when they are set. The buttons repeat while held. They are left out of the tab order: the arrow keys are the keyboard path (the spin button pattern).

**Forms.** The number submits under `name` as Western digits (the hidden native input). Required is the form's to report on submit (`error`), cleared by the next number.

## Motion

Color only, as the Input; the buttons press to `motion.press-scale`. Reduced form: no press, colors change at once.

## Sound

Keystrokes play `type` (the typing hook skips arrows and other non-character keys). A step plays `count`, subtle, back when it goes down: once per press or key press, never while a button or key is held (15-sound.md §4–§5).

## Accessibility contract

- **Role:** `spinbutton` (on the text input), named by its label, described by its hint and error; `aria-valuenow` (the number), `aria-valuetext` (the number as shown, in the interface's digits), `aria-valuemin`, `aria-valuemax`. Base UI's English role description is not used.
- **Buttons:** named "Increase" and "Decrease" in the interface language, unavailable (`aria-disabled`) at the end of the range or when the field cannot change.
- **Announcements:** a number moved into the range is announced through a polite status.
- **Direction:** the field follows the page; in Arabic − is on the right and + on the left, as the reading order runs.
- **Targets:** 44 px for the field and each button.
- **Read only:** the native `readonly` on the input, and "Read only" after the hint and error in its description, since a spin button's read-only state is not announced (`12-design-system.md` §7, item 8); both buttons are unavailable.

## Tests

`normalize.test.ts`: each locale's separators, every comma and point in either form, spaces and the caret, refusing a second mark, a mark in whole numbers and extra decimals, reading text back in either digit system with any minus. `NumberField.test.tsx`: name, value, range and description; Arabic names and digits; Western digits in Arabic and Arabic-Indic in English; a Western comma in Arabic; paste; refusals; clearing; buttons and keys with their sounds, once per press; held keys; the range and its announcement in both languages; resting buttons; a controlled number; forms; read-only and disabled; no steppers; size and the shell. `e2e/number-field.spec.ts` (Chromium, Firefox, WebKit): the drawn sizes and the buttons' 44 px areas, buttons and keys, Arabic typing with the range announcement, the mirrored order, the controlled sentence, the form's error and success. Axe (WCAG 2.2 AA) with the whole playground, in every appearance and both languages.

## Owner and version introduced

Introduced on 2026-12-02; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
