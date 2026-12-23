# Component spec: Input

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-01), in `src/components/input/`, with the shared field parts in `src/components/field/`, live in the design playground at `/preview#input`.
inputs: founder instruction of 2026-12-01; `research/2026-12-01-form-controls-study.md`; `components/Select.md` (the field's label, hint, error, edge and states); `components/Button.md` (sizes, shape, focus); 04-type.md, 06-color.md, 09-motion.md, 15-sound.md; FRONTEND_TECH_STACK.md §2.1, §5.4; Base UI 1.9 Input; CLAUDE.md §4–§6
unknowns: the product's forms, as each screen joins 03-ia-map.md; spacing is 05-layout.md's (§3), behavior 08-interaction.md's (§5)
grounding: WCAG 2.2 (1.3.1, 1.3.5, 1.4.3, 1.4.11, 2.4.7, 2.5.3, 2.5.8, 3.3.1, 3.3.2, 4.1.2, 4.1.3), HIG-PRINCIPLES

## Purpose and admission

**Used for:** one line of text in a form or a setting: an email address, a title, a link.
**Not for:** several lines (use `Textarea`), a choice from a known list (use `Select` or radios), numbers (use `NumberField`), a search (use `SearchField`, which is this field with Clear).
**Primitive:** Base UI Input, a native `<input>`; the label is a native `<label for>`.
**Why a component:** every form needs it (sign-in, settings, sources, flashcards); one shell keeps its edge, sizes and states equal to the Select's.

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `label` or `aria-label` | string | — | one is required: a visible label (preferred) or, where the context labels it, `aria-label` |
| `type` | `text`, `email`, `search`, `url`, `tel`, `password` | `text` | text kinds only |
| `value` / `defaultValue` / `onValueChange` | string | — | controlled or not; `onValueChange(value, details)` on every change |
| `size` | `sm`, `md`, `lg` | `md` | 2, 2.25 and 3 rem, as the buttons and the Select |
| `description` | node | — | a hint under the field, read as its description |
| `error` | string | — | what is wrong and how to fix it; marks the field invalid and is read as its description |
| `leadingIcon`, `trailingIcon` | node | — | decorative icons inside the field, hidden from assistive technology |
| `action` | node | — | one control at the very end of the field, inside its edge; a press on it keeps the focus in the field (`SearchField.md`, Clear) |
| `prefix`, `suffix` | string | — | fixed text inside the field (`https://`, `@example.org`), read with the field's description |
| `showCount` | boolean | on with `maxLength`, except for `type="search"` | the character count under the field; without `maxLength` it counts with no limit. A search field's limit guards the request, so it shows no count unless asked (2026-12-14: in a toolbar the count's line lifted the field off the buttons beside it) |
| `ref` | `Ref<HTMLInputElement>` | — | the native input |
| native props | — | — | `name`, `required`, `disabled`, `readOnly`, `maxLength`, `autoComplete`, `placeholder`, `dir`… |

## Anatomy and measurements

| Part | Values |
|---|---|
| Label | the Select's: 0.9375 rem SemiBold (1 / 1.5 rem in Arabic), 0.375 rem above the field |
| Field | a pill with continuous corners; 2 / 2.25 / 3 rem tall; 0.75 / 0.875 / 1.125 rem inline padding; text 0.875 / 0.9375 / 1 rem Regular (0.0625 rem larger in Arabic), and at least 16 px on touch screens so the page never zooms; a 44 px tall hit area at every size; a press anywhere on it focuses the text |
| Icons | 0.875 / 1 / 1.125 rem in secondary text, 0.5 rem from the text |
| Prefix, suffix | the field's text size in secondary text |
| Hint, count | one line under the field, 0.8333 rem (0.90625 rem in Arabic): the hint at the start, the count (tabular figures) at the end |
| Error | under the hint, in the failure color with an alert icon, so it never relies on color |

## Color

The Select's outline field: `color.background` with a `color.border.control` edge (3:1, WCAG 1.4.11) that darkens to `color.text.secondary` on hover. Placeholder in `color.text.secondary`. **Focus:** the edge in `color.focus` at 2 px while focus stays, with the focus trace around it once (`08-interaction.md` §2.1); the failure color when invalid. **Invalid:** the edge in `color.status.failure`. **Disabled:** a hairline edge and the buttons' disabled text. **Read-only:** a dashed edge. **Count:** secondary text; the text color at the limit; the failure color over it (a value set from outside). **Forced colors:** `ButtonText` edge, `GrayText` disabled, `Highlight` ring.

## States

| State | Visual | Behavior |
|---|---|---|
| Empty, filled | placeholder, or the value | — |
| Hover | the edge darkens | — |
| Focus | the ink edge, and the trace once (text fields always show it: the caret is the student's place) | — |
| Invalid | failure edge; the error under the field | `aria-invalid="true"`; set only after a submit, never while typing; cleared by the first change |
| Disabled | disabled colors | not focusable |
| Read-only | dashed edge | focusable and selectable, not editable |
| At the limit | the count in the text color | announced once, politely: "You've reached the limit of 40 characters." |

## Behavior

- **Forms:** native: the value submits under `name`, the browser's reset button clears it (the count follows), and `autoComplete` fills it. Validation is the form's (`noValidate`, then `error`), as the playground's "In a form" shows.
- **Direction:** the text resolves its own direction (`dir="auto"`). A field given one direction (an address, a link) lays out its icons and fixed text in it too, so `https://` stays before the link in Arabic; the label keeps the page's direction.
- **Count:** counts what `maxLength` counts (UTF-16 code units), so the count and the limit never disagree. The visible count is compact ("24/40", Arabic-Indic digits in Arabic); a screen reader hears "24 of 40 characters" as part of the field's description.

## Motion

Only color: the edge over 300 ms (`motion.control`); nothing moves while typing. Reduced form: colors change at once.

## Sound

Keystrokes play `type` through the sound layer's typing hook (`data-cuelume-type`), which leaves out passwords, shortcuts and composition, and plays lighter when typing fast (15-sound.md). A form that rejects the field plays `error`, subtle.

## Accessibility contract

- **Role:** `textbox` (or `searchbox`); named by its label; described by its fixed text, hint, error and count, in that order.
- **Keyboard:** native; focus always visible.
- **Targets:** 44 px tall at every size.
- **Large text:** sizes in rem.
- **Read only:** the native `readonly`, which browsers announce; nothing is added to the description (`12-design-system.md` §7, item 8).

## Tests

`Input.test.tsx` (Vitest): name and description, typing and `onValueChange`, the typing hook and `dir`, `aria-label` and the forwarded ref, fixed text as description, focus from the shell, error and form submission, the count, its limit announcement and form reset, Arabic digits, size and state markers. `e2e/forms.spec.ts` (Chromium, Firefox, WebKit): the drawn sizes and the 44 px target, the form's error after submit and its success toast, the count and its announcement in Arabic, fixed text before an address in Arabic. Axe (WCAG 2.2 AA) with the whole playground, in every appearance and both languages.

## Owner and version introduced

Introduced on 2026-12-01; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
