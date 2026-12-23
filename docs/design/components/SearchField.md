# Component spec: Search field

status: built 2026-12-23, awaiting the founders' review; in `src/components/search-field/`, live in the design playground at `/preview#search-field`.
inputs: `components/Input.md` (the field), `Button.md` (Clear), `DataTable.md` (Escape clears first); `26-library.md` §5, `32-writer.md` §4.1, `46-courses.md` §4; 08-interaction.md, 15-sound.md §4; CLAUDE.md §4–§6
unknowns: none
grounding: WCAG 2.2 (1.3.1, 1.4.3, 1.4.11, 2.1.1, 2.4.7, 2.5.8, 4.1.2)

## Purpose and admission

**Used for:** words that search or narrow what the page shows: the Library, the Writer's documents, courses, a card set's terms, a table.
**Not for:** choosing one value from a list as you type (`Combobox`), any other line of text (`Input`), finding words inside an open file (the Reader's Find, whose Enter steps through matches and Escape closes it, `Reader.md`).
**Primitive:** the Input, with `type="search"`.
**Why a component:** each screen built the same field by hand, and they had drifted: four cleared on Escape and the rest left it to the browser, some had no glass, and none could be cleared by touch in one press.

## API

The Input's props (`label` or `aria-label`, `size`, `placeholder`, `description`, `error`, `maxLength`, `disabled`, `readOnly`, `className`, `ref`, native props), without the ones it decides: `type`, the icons, `prefix` and `suffix`. `onValueChange(value)` is called for every change, `""` when cleared. The page still decides when to search, usually once typing has rested for 300 ms.

It adds one part to the Input: `action`, a control inside the field's end.

## Anatomy and measurements

The Input at its size, with the glass (`Search`, 2 px stroke) at its start. While there are words, **Clear** at its end: a ghost `IconButton` with a cross, the field's height less 0.5 rem, as far from the end as from the edges above and below, answering in 44 × 44 px. The field never changes size when it comes and goes. No character count (`Input.md`, `showCount`).

## Behavior

- **Clear** empties the field and keeps the focus in it, ready for other words. It is there only while there are words that can be edited.
- **Escape** clears the words first and goes no further; in an empty field it goes on, so it closes the dialog or popover around it. A page that handles the key itself (`preventDefault`) keeps it. Escape that ends an IME composition is left to the composition.
- The browser's own clear button and suggestions are off.

## Color, states and motion

The Input's and the ghost button's, in every appearance, forced colors included. Clear appears and leaves at once: only what the student did changes.

## Sound

Keystrokes as the Input's (`type`). Cleared by either way: `close`, subtle, in place of the button's `tap`.

## Accessibility contract

`searchbox`, named by its label. Clear is a `button` named "Clear text", the next Tab stop after the field, with a tooltip. When it goes, the focus is in the field. Direction: the words take their own; the glass is at the reading start and Clear at the end, and neither mirrors.

## Copy keys

| Key | English | Arabic |
|---|---|---|
| `searchField.clear` | Clear text | امسح النص |

"Clear text" and not "Clear search", which is the button a page offers when nothing matches ("Clear search", "Clear search and filters").

## Where it is used

The Library, the Library picker (Writer), the Writer's documents, Courses and choosing a course, Sources (Library and Courses), a new card set's source, a set's terms, the Data Table. Search (`src/features/history/SearchScreen.tsx`) still has its own Input, with the same Escape.

## Tests

`SearchField.test.tsx`: every change handed over, Clear only while there are words, its focus, its one sound, by keyboard; Escape before the dialog around it, then the dialog; a page that takes the key; read only and disabled; Arabic, the ref, hint and error. `e2e/segmented-search.spec.ts` (Chromium, Firefox, WebKit): Clear's place in both directions, its 44 px target, the field's size kept, Escape, 320 px, axe in both languages.

## Owner and version introduced

Introduced on 2026-12-23; owned by the frontend design system.
