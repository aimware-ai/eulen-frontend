# Component spec: Combobox

status: built 2026-12-21 under the founders' advance approval of that day (`46-courses.md`), in `src/components/combobox/`; awaiting their review. Used by `src/features/courses/StudiesFields.tsx` for the university and the major, in setup and Settings' Profile.
inputs: the founders' instruction of 2026-12-20 (searchable bilingual lists); `components/Select.md` (which names "a long list that needs searching" as not its job); `components/Dropdown.md` (the surface, rows, highlight and check); `components/Input.md`; 04-type.md, 06-color.md, 09-motion.md, 15-sound.md; Base UI 1.9 Combobox
grounding: WCAG 2.2 (1.3.1, 1.4.3, 2.4.7, 2.5.8, 3.3.1, 3.3.2, 4.1.2)

## Purpose and admission

**Used for:** one value from a list too long to scan, found by typing: a university, a major.
**Not for:** a short list (use `Select`), several values (checkboxes), a search whose results come from the server as the student types (a search field with its own results, as Find any course and the composer's Courses tab do), or free text (an `Input`).
**Primitive:** Base UI Combobox: an input with the `combobox` role that filters a `listbox`, keyboard choice, `aria-activedescendant`, and focus kept in the input.

## API

| Prop | Type | Default | Job |
|---|---|---|---|
| `options` | `ComboboxOption[]` | required | `value`, `label`, optional `description` (a second, quieter line), `icon` (decoration before the label, in the row and, once chosen, in the field) and `keywords` (other names it is found by, such as the other language's) |
| `value` / `onValueChange` | `string \| null` | required | the chosen value; null for none |
| `label` or `aria-label` | string | — | one is required: a visible label, or `aria-label` where the context names it |
| `empty` | string | required | said in the list when nothing matches |
| `clearLabel` | string | none | the clear button's name; without it the choice is not cleared here |
| `placeholder`, `description`, `error`, `disabled`, `className` | — | — | as the Select's |

## Matching

Every word typed must appear, as a substring, in the label, a keyword or the description, folded as the server folds names (`lib/text/fold.ts`: case, Arabic letter forms, diacritics and tatweel). So "mech eng" finds Mechanical Engineering, and an Arabic name finds the English option.

## Anatomy

The label above (`eulen-field-label`), then the field: the input, a clear button once something is chosen (with `clearLabel`), and a chevron that opens the list (not a tab stop, hidden from assistive technology: the input opens it by typing or Arrow Down). The list opens under the field on the Dropdown's surface, its rows the menu's rows with the check at the end; the description and error under the field as every field's.

## Behavior and accessibility

- What is being typed stays when the options arrive or are read again: the input takes the choice's name only when the choice or its name changes.
- Typing opens and filters; Arrow keys move the highlight; Enter or a click chooses, sounding `select`; Escape closes.
- **The input is named by reference** (`aria-labelledby` to the label). While the list is open, Base UI hides everything outside it from assistive technology (`aria-hidden`; its focus manager marks the rest of the page whenever the input is outside the popup, whatever `modal` says). The input itself is exempt, but a `<label for>` would be hidden with the page and the input would lose its name; a referenced label still names it. Tests that read the page while a list is open close it first (Escape).
- The description and error are the input's description; an error sets `aria-invalid`.
- Non-modal: the page stays reachable while the list is open, as the Select's.

## Motion, sound, RTL

The menu's opening (none under reduced motion); `select` on a choice; names in `dir="auto"`, the field and list mirrored by logical properties.

## Tests

`Combobox.test.tsx`: named open and closed, described; every word in either language; choosing by pointer and by keyboard; clearing; nothing matches; typing kept when the options arrive; invalid. The setup and Settings profile tests use it in place.
