# Component spec: Checkbox

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-01), in `src/components/checkbox/`, on the shared choice drawing `src/components/choice/`, live in the design playground at `/preview#checkbox`.
inputs: founder instruction of 2026-12-01; `research/2026-12-01-form-controls-study.md`; `components/Dropdown.md` (its checked rows); 06-color.md, 09-motion.md, 12-design-system.md §8, 15-sound.md; Base UI 1.9 Checkbox and CheckboxGroup; CLAUDE.md §4–§6
unknowns: the product's settings pages (03-ia-map.md)
grounding: WCAG 2.2 (1.3.1, 1.4.1, 1.4.11, 2.4.7, 2.5.8, 3.3.1, 3.3.2, 4.1.2), HIG-PRINCIPLES

## Purpose and admission

**Used for:** a setting that is on or off and takes effect when a form is saved; several independent choices under one legend; ticking every item of a list at once.
**Not for:** one choice among several (use `Radio`), a setting that applies at once (use `Switch`), actions.
**Primitive:** Base UI Checkbox (a `checkbox` with a native input for forms and the mixed state) and CheckboxGroup (a shared value and a parent box that ticks every child).

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `label` or `aria-label` | node / string | — | one is required |
| `checked` / `defaultChecked` / `onCheckedChange` | boolean | — | controlled or not |
| `indeterminate` | boolean | false | some, not all: a dash, read as "mixed" |
| `parent` | boolean | false | inside a group with `allValues`: ticks or clears every box, and shows a dash for some |
| `value`, `name`, `required` | — | — | what a form submits; inside a group, the group's `name` |
| `disabled`, `readOnly` | boolean | — | — |
| `description` | node | — | a second, quieter line, read as the box's description |
| `error` | string | — | for a lone box; a group shows its own |
| `size` | `sm`, `md` | `md`, or the group's | 0.875 or 1 rem |
| `labelPosition` | `end`, `start` | `end` | `start` puts the label first and the box at the row's end, as in a list of settings |
| `icon` | node | — | before the words, in cards |

**CheckboxGroup:** `legend` or `aria-label`; `value` / `defaultValue` / `onValueChange` (the ticked values); `allValues` (for a parent box); `name`; `disabled`; `description`; `error`; `orientation` (`vertical`, `horizontal`, wrapping); `size`; `variant` (`list`, `cards`).

## Anatomy and measurements

| Part | Values |
|---|---|
| Box | 1 rem (0.875 rem small), radius 0.3125 rem (0.25 rem) with continuous corners, a 1 px `color.border.control` edge |
| Fill | ink (`color.text.primary`), not the brand color: the brand is kept for its own places (06-color.md) |
| Mark | a check or a dash, 0.75 rem (0.625 rem), drawn in the background color with a 0.1875 rem round stroke; the dash mirrors in Arabic, the check does not |
| Row | the label 0.9375 rem (1 rem in Arabic), 0.875 rem small (0.9375 rem in Arabic), 0.75 rem from the box; at least 44 px tall, so the whole row is the target; a description adds a second line in `caption`, 0.8333 rem (0.90625 rem in Arabic) |
| Lone box | its own 44 px hit area |
| Card | 0.875 rem padding, a hairline edge and the card radius; the icon leads, the words follow, the box closes the first line; the chosen card is outlined in ink |
| Group | the legend in the field label's style, 0.375 rem above its boxes; horizontal groups wrap with 1.5 rem between boxes; cards fill a grid of columns at least 13rem wide |

## Color and states

| State | Visual |
|---|---|
| Unchecked | the control edge; on hover it darkens |
| Checked, mixed | filled with ink, the check or the dash in the background color; on hover the ink lightens 12% |
| Focus-visible | a 2 px `color.focus` ring 2 px out (around the card in cards) |
| Invalid | the edge in `color.status.failure`; the error under the box or the group, with an icon |
| Disabled | the buttons' disabled colors, the row's text in secondary text |
| Read-only | a dashed edge; when on, the mark and the edge in ink without the fill, so it never looks editable (forced colors: `CanvasText`) |
| Forced colors | `Highlight` fill, `HighlightText` mark, `GrayText` disabled |

## Behavior

- A press anywhere on the row (label, description, card) toggles it; Space toggles a focused box; Tab moves between boxes.
- **Select all:** the parent ticks every child, clears them all, or shows a dash while some are ticked; the children are its own group's values.
- **Forms:** each ticked box submits its `value` under the name. A required lone box or an empty group is the form's to report on submit (`error`), cleared by the next change.

## Motion

Two beats, on existing tokens: the box **fills** first (scale 50% → 100% with opacity, `motion.feedback`, 120 ms), **then** the check **draws** along its own length (`motion.icon`, 200 ms, delayed by the fill). Clearing runs back: the mark leaves with the fill. A press settles the box to 90% (`motion.press`, `--motion-press-scale-choice`: at 0.97 a 1 rem box would not visibly move). Reduced form: the state changes at once, without the press.

## Sound

`toggle`, forward when ticked, back when cleared (15-sound.md §4). One press, one sound: boxes a parent changes stay quiet. The form plays `error`, subtle, when it rejects the group.

## Accessibility contract

`checkbox` with `aria-checked` (`true`, `false`, `mixed`); named by its label, described by its description and error; groups are a `group` named by their legend and described by their hint and error; meaning never by color alone (the mark, the dash, the error icon); 44 px targets.

Read only: `aria-readonly`, and "Read only" after the description and error in its description (`12-design-system.md` §7, item 8).

## Tests

`Checkbox.test.tsx`: name and description, toggling by the row and by Space with the cues, mixed, `aria-label` and the lone hit area, error, required, disabled and read-only, label position and the group's size, a group submitting each ticked value, the parent ticking every child with one sound, an uncontrolled parent, the group's error and disabled group. `e2e/forms.spec.ts`: the fill-then-draw timing and its reduced form, a 44 px row pressed on its words ticking every chapter, the 44 × 44 px area of a box without a visible label, the read-only look, every state in system colors under forced colors (where the browser emulates them), the form's error and success.

## Owner and version introduced

Introduced on 2026-12-01; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
