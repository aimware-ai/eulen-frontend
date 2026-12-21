# Component spec: Select

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-11-30), in `src/components/select/`, on the shared menu surface `src/components/menu/`, live in the design playground at `/preview#select`.
inputs: founder instruction of 2026-11-30; `research/2026-11-30-dropdown-select-study.md`; `components/Dropdown.md` (the surface, rows, highlight and check); `components/Button.md` (sizes, shape, focus and chevron); 04-type.md, 06-color.md, 09-motion.md, 15-sound.md; FRONTEND_TECH_STACK.md §2.1; Base UI 1.9 Select; CLAUDE.md §4–§6
unknowns: the product's form layouts, as each screen joins 03-ia-map.md; spacing is 05-layout.md's (§3)
grounding: WCAG 2.2 (1.3.1, 1.4.3, 1.4.11, 2.4.7, 2.5.3, 2.5.8, 3.3.1, 3.3.2, 4.1.2), HIG-PRINCIPLES

## Purpose and admission

**Used for:** choosing one value from a known list in a form or a setting: a citation style, an export format, a course; a compact choice in a toolbar ("Sort by").
**Not for:** actions (use `Dropdown`), several values at once (checkboxes, or a future multi-select), a long list that needs searching (the Combobox, `Combobox.md`), a time of day (the Time Picker, `TimePicker.md`), or two or three options that fit on screen (a `ButtonGroup` or radio buttons show them without a click).
**Primitive:** Base UI Select: a button with the `combobox` role that opens a `listbox`, typeahead, keyboard choice, focus return and a hidden input that submits the value under `name`.
**Why a component:** required by the design language for every form and settings page (Settings → Preferences, export, research options); drawn on the Dropdown's surface so a list looks and moves the same wherever it opens.

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `options` | `SelectOption[]` or `SelectOptionGroup[]` | — | each option: `value`, `label`, optional `icon`, `description`, `disabled`; groups: `label` and `options` |
| `label` or `aria-label` | string | — | one is required: a visible label (preferred) or, where the context labels it, `aria-label` |
| `value` / `defaultValue` / `onValueChange` | string or null | — | the chosen value, controlled or not |
| `placeholder` | string | — | shown, in secondary text, while nothing is chosen |
| `name`, `required` | — | — | submits the value with a form; `required` sets `aria-required` |
| `disabled`, `readOnly` | boolean | false | read-only shows the value, keeps its focus stop, and does not open |
| `description` | string | — | a hint under the field, read as the trigger's description |
| `error` | string | — | what is wrong and how to fix it; marks the field invalid and is read as its description |
| `variant` | `outline`, `secondary`, `ghost` | `outline` | outline for forms; secondary filled; ghost for a toolbar or a sentence |
| `size` | `sm`, `md`, `lg` | `md` | 2, 2.25 and 3 rem |
| `fullWidth` | boolean | false | fills the width of its container, however narrow: the 12 rem least width is for a select that sizes itself |
| `leadingIcon`, `id` | — | — | — |

The data shape, rather than composed children, guarantees that the trigger shows the chosen option's label and that typeahead reads every option's label.

## Anatomy and measurements

| Part | Values |
|---|---|
| Label | 0.9375 rem SemiBold (1 rem in Arabic), the text color, 0.375 rem above the trigger; clicking it focuses the trigger without opening the list |
| Trigger | a pill with continuous corners, as the buttons; 2 / 2.25 / 3 rem tall with 0.75 / 0.875 / 1.125 rem inline padding; value 0.875 / 0.9375 / 1 rem Regular (0.0625 rem larger in Arabic); 0.5 rem gap; at least 12 rem wide (except ghost, and full width, which is as wide as its container), truncating a long value with an ellipsis; a 44 px tall hit area at every size |
| Chevron | 0.875 / 1 / 1.125 rem at the inline end, secondary text; turns 180° while the list is open |
| Leading icon | at the inline start, the value's size |
| List | the Dropdown's surface, at least as wide as the trigger, 6 px below it (above it when there is no room below), at most 22rem tall, then it scrolls; it opens with the current value in view |
| Option | the Dropdown's row (44 px tall at least); a description is a second line in `caption`, 0.8333 rem (0.90625 rem in Arabic), in secondary text; the chosen option has a check at the inline end |
| Group | a heading (the Dropdown's group label) over its options; groups are divided by a hairline |
| Hint / error | 0.8333 rem (0.90625 rem in Arabic) under the trigger; the error is in the failure color with an alert icon, so it never relies on color |

## Color

| Variant | Fill | Edge | Hover / open |
|---|---|---|---|
| Outline | `color.background` | `color.border.control` (3:1 against the background, WCAG 1.4.11) | the edge darkens to `color.text.secondary` |
| Secondary | `color.fill` | none | fill + 6% text |
| Ghost | none | none | `color.fill` |

Placeholder: `color.text.secondary`. **Invalid:** the edge and focus ring in `color.status.failure`. **Disabled:** the buttons' disabled colors (outline keeps a hairline edge). **Read-only:** a dashed edge and no chevron. **Focus:** a 2 px ring in `color.focus` at a 0.1875 rem offset, as on the buttons. **Forced colors:** a `ButtonText` edge, `GrayText` when disabled, a `Highlight` ring.

## States

| State | Visual | Behavior |
|---|---|---|
| Empty | the placeholder | — |
| Filled | the chosen option's label | — |
| Open | the hover color, the chevron turned, the list | `aria-expanded="true"`; the highlight rests on the chosen option |
| Focus-visible | the ring | keyboard only |
| Invalid | the failure edge; the error under the field | `aria-invalid="true"`; the error is the trigger's description; shown only after the student tries to submit, never while they are still choosing |
| Disabled | disabled colors | not focusable, does not open |
| Read-only | dashed edge, no chevron | focusable, does not open |
| Disabled option | 40% opacity | skipped by typeahead, announced as unavailable |

## Behavior

- **Opening:** a click, Enter, Space or the arrow keys on the trigger. **Choosing:** a click, or Enter or Space on the highlighted option; typing jumps to a matching option. Escape closes and returns focus to the trigger.
- **Forms:** the value is submitted under `name`. Validation is the form's: on submit, an empty required Select gets an `error` that says what to choose, and the error clears as soon as a value is chosen (the playground's "In a form" example).
- **Non-modal:** the page keeps scrolling and a click outside closes the list.

## Motion

The list's motion is the Dropdown's (`components/Dropdown.md` §Motion): in from 95% scale and a 2 px blur over 150 ms, out 0.25 rem down over 100 ms, the sliding highlight, and the check fading in. The trigger's colors change over 300 ms (`motion.control`) and its chevron turns over 200 ms. Reduced motion: the surface fades in and out on opacity alone (`motion.reduced-fade`, 150 ms, 09-motion.md §5); nothing travels, scales or blurs; the highlight and checks change at once (no sliding highlight); the trigger's colors change at once.

## Sound

| Moment | Cue |
|---|---|
| The list opens | `select` |
| The list closes | `close`, subtle |
| An option is chosen | `select`, which outranks the close that follows |
| The form rejects an empty required Select | `error`, subtle (played by the form, 15 §4 "Field fails validation") |

The trigger is not a button press, so it plays no `tap`.

## Accessibility contract

- **Roles:** the trigger is a `button` with the `combobox` role, `aria-haspopup="listbox"`, `aria-expanded` and `aria-controls`; the list is a `listbox` of `option`s (`aria-selected` on the chosen one) in named `group`s.
- **Name and description:** the visible label names the trigger through `aria-labelledby`; the hint and the error describe it through `aria-describedby`. The hidden input is `aria-hidden` and out of the tab order.
- **Keyboard:** complete, as above; focus is always visible.
- **Targets:** 44 px tall at every size; options 44 px tall.
- **Direction:** the chevron sits at the inline end (the left in Arabic) and does not mirror; every text slot sets `dir="auto"`; times and numbers follow the language's own clock and digits (the playground's reminder times are `Intl` formatted).
- **Large text:** sizes are in rem; the list's options wrap.
- **Read only:** `aria-readonly` on the trigger, and "Read only" after the hint and error in its description (`12-design-system.md` §7, item 8); it keeps its focus stop and does not open.

## Implementation note

The label, hint and error are the shared field parts (`src/components/field/`, 2026-12-01), the same under the Input, the Textarea and the choice groups.

The label is Eulen's own element rather than Base UI's `Select.Label`, with the same behavior (it names the trigger and focuses it when clicked). With the list open, computing the trigger's name through Base UI's label element crashed Playwright's Firefox in the end-to-end tests, while the same markup as a plain element did not (bisected on 2026-12-01).

## Tests

`Select.test.tsx` (Vitest): the combobox named by its label, the placeholder, the description, options and a disabled one, choosing by pointer and the value in the trigger, the cues, the checked current value, typeahead and Enter, focus return, groups and the separator, the error as description with `aria-invalid` and `aria-required`, form submission under `name`, and disabled and read-only not opening. `e2e/menus.spec.ts` (Playwright, Chromium, Firefox and WebKit): the list at least as wide as its trigger and clear of it, the chevron turning, the choice in the trigger, a long list opening with its value in view and chosen by keyboard, the form's error after submitting and its success toast, Arabic mirroring and digits, and axe (WCAG 2.2 AA) with the list open, in light and in dark with high contrast (Chromium and WebKit; in Playwright's Firefox this one scan crashes the browser intermittently, so Firefox covers the open list with every other assertion and the closed Selects with the whole-playground scans).

## Owner and version introduced

Introduced on 2026-11-30; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
