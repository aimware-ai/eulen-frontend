# Study: Morphin's form controls

status: complete 2026-12-01
inputs: founder instruction of 2026-12-01, which names Morphin (morphin.dev) as inspiration for the aesthetics and interactions of four form controls without adopting its identity; Morphin's public documentation pages for its Input, Textarea, Checkbox and Radio; Base UI 1.9's Input, Checkbox, CheckboxGroup, Radio, RadioGroup and Field documentation; Eulen's own Select, Dropdown and button family
unknowns: Morphin's license was not stated on the pages read, so nothing was copied from its source: Eulen's controls are written anew on Base UI and Eulen's tokens, and only observed behavior and measurements informed them. Whether Morphin is the "Reference A" of the earlier studies was not established, so this record names it directly.

Evidence behind `components/Input.md`, `Textarea.md`, `Checkbox.md` and `Radio.md`. Following the founders' rule, nothing was bought and nothing became a dependency.

## 1. What was observed

- **Input:** a rounded field 40 px tall at its default size, with icon and prefix slots, a hint and a character count under it, and the usual states.
- **Textarea:** the Input's look, grown taller; sizes, auto resize, a character count and a fixed-height variant.
- **Checkbox:** the box fills first and then the check draws itself; labels, an indeterminate dash, groups with "Select all"; sizes, cards, label position, horizontal groups.
- **Radio:** the circle fills and then shows its dot; groups with arrow keys, labels and descriptions; sizes, cards, menu-like rows, horizontal groups.

## 2. Where Eulen differs, and why

| Morphin | Eulen | Reason |
|---|---|---|
| a 40 px default field | 2 / 2.25 / 3 rem, with a 44 px hit area | the same sizes as Eulen's buttons and Select, so a field and its button line up (Button.md, Select.md) |
| a fill and a check that overlap in time | two beats on existing tokens: fill over `motion.feedback`, then the mark over `motion.icon`, delayed by the fill | the instruction asks for fill, then check; Eulen's motion tokens already name both durations (09-motion.md) |
| a path drawn over an estimated length | `pathLength="1"` on each path | the draw is exact at every size and in every browser |
| an accent-colored fill | ink (`color.text.primary`) | the brand color is kept for its own places (06-color.md) |
| rows sized to the text | rows at least 44 px tall, the whole row the target | the target floor (CLAUDE.md §4.2) |
| a visible count only | the count is also the field's description ("24 of 40 characters"), and reaching the limit is announced once | a screen-reader user needs the same information (WCAG 4.1.3) |
| menu rows as their own control | a `rows` variant of the radio group on the Dropdown's row geometry | one row in Eulen, whether it acts or chooses (Dropdown.md) |
| an animated textarea height | the height changes at once | an animated height leaves the text behind the caret |
| a number input | `NumberField` (2026-12-02), on Base UI NumberField | Arabic-Indic and Western digits and separators are accepted and normalized (FRONTEND_TECH_STACK §5.4); see `components/NumberField.md` |
| text below 16 px on phones | typed text at least 16 px on touch screens | mobile browsers zoom the page into smaller fields |
| — | an LTR field in Arabic keeps its icons and fixed text in the field's direction | `https://` must stay before the link it belongs to |

## 3. What Eulen adds

The shared field parts (`src/components/field/`) now serve the Select too, so a label, a hint and an error look and read the same under every control. Two motion tokens were named for values already in use: `--motion-row` (a list row's hover, also the Dropdown's) and `--motion-draw` with `--motion-draw-stagger` (the toast's check and cross), plus `--motion-press-scale-choice` for the 90% press of a 0.875–1 rem control.
