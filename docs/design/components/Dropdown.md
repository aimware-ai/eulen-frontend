# Component spec: Dropdown

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-11-30), in `src/components/dropdown/` and the shared menu surface `src/components/menu/`, live in the design playground at `/preview#dropdown`.
inputs: founder instruction of 2026-11-30; `research/2026-11-30-dropdown-select-study.md` (Reference A's Dropdown and Select, from their documentation and MIT source); 02-direction.md, 04-type.md, 06-color.md, 09-motion.md, 12-design-system.md, 15-sound.md; `components/Button.md` (its menu, trigger and chevron); FRONTEND_TECH_STACK.md §2.1; Base UI 1.9 Menu; CLAUDE.md §4–§6
unknowns: none; the surface's radius and spacing are 05-layout.md's (§4)
grounding: WCAG 2.2 (1.3.1, 1.4.3, 1.4.11, 2.1.1, 2.4.7, 2.5.3, 2.5.8, 4.1.2), WAI-ARIA menu pattern, HIG-PRINCIPLES

## Purpose and admission

**Used for:** a menu of actions on a thing (a note's "more actions"), view settings that turn on and off, one choice among a few (sort order), actions grouped under submenus (move to, add to collection), and a few short choices side by side (text size).
**Not for:** choosing a value in a form (use `Select`, which submits a value and shows it in its trigger), navigation between pages (use links), or one default action with alternatives (use `SplitButton`, whose menu is this surface).
**Primitive:** Base UI Menu (FRONTEND_TECH_STACK §2.1). Roles, keyboard, typeahead, focus return, collision handling and the submenu's safe hover path are the primitive's.
**Why a component:** required by the design language (12 §8, "Dialog, sheet, menu") and used by the split button, the Select and every "more actions" in the product: one surface, one highlight, one set of rows.

## Members

| Component | Base UI part | Job |
|---|---|---|
| `Dropdown` | `Menu.Root` | owns the open state; non-modal by default |
| `DropdownTrigger` | `Menu.Trigger` | an Eulen `Button` (outline by default) with a turning chevron, or your own element through `render`; `iconOnly` requires `label` |
| `DropdownContent` | `Menu.Portal`, `Positioner`, `Popup` | the surface; `side`, `align`, `sideOffset` (px, or Base UI's offset function: the Action Card's menu opens over its card with `-anchor.height`), `alignOffset`, `collisionPadding`, `width` (a length, a number of px, or `trigger`), `restOnChecked` |
| `DropdownItem` | `Menu.Item` | an action; `icon`, `variant` (`default`, `destructive`), `inset`, `shortcut`, `trailingIcon`; closes the menu |
| `DropdownLinkItem` | `Menu.LinkItem` | a row that is a real link; closes the menu |
| `DropdownCheckboxItem` | `Menu.CheckboxItem` | a setting that turns on or off; the menu stays open |
| `DropdownRadioGroup` + `DropdownRadioItem` | `Menu.RadioGroup`, `Menu.RadioItem` | one choice among several; `variant="segmented"` draws the choices side by side; `label` shows a heading and names the group |
| `DropdownGroup` | `Menu.Group` | related rows under an optional `label` |
| `DropdownSeparator` | `Menu.Separator` | a hairline between groups |
| `DropdownSub` + `DropdownSubTrigger` | `Menu.SubmenuRoot`, `Menu.SubmenuTrigger` | a submenu; its `DropdownContent` opens toward the inline end |

## Anatomy and measurements

Sizes are in rem, so the menu grows with the reader's text size; its offsets from the trigger are in px:

| Part | Values |
|---|---|
| Surface | 14rem wide by default (at most the viewport less 1.5 rem; `width` changes it), 0.25 rem padding, 0.875 rem radius with continuous corners, the one background, a 1 px hairline and `elevation.float` (06 §4, rule 7). It scrolls inside the space the viewport leaves (`--available-height`). |
| Placement | below the trigger, lined up with its end (as the split button's menu), 8 px away, kept 12 px from the viewport's edges; it flips or shifts when there is no room. A submenu opens toward the inline end, 6 px away, its first row lined up with its trigger's row (−5 px). |
| Row | 44 px tall at least (the target floor, CLAUDE.md §4.2), 0.5 × 0.625 rem padding, 0.625 rem radius, 0.5 rem gap, 1 rem icon; 0.9375 rem Regular in English, 1 rem in Arabic; a description is a second line in `caption`. `inset` lines a row without an icon up with rows that have one (2.125 rem). |
| Inline end | the shortcut (`caption`, 0.8333 rem, 0.90625 rem in Arabic; secondary text, tabular figures, always left to right), the check (1 rem), the submenu's chevron (1 rem, secondary text, mirrored in Arabic) or a trailing icon. |
| Group label | `caption` SemiBold, 0.8333 rem (0.90625 rem in Arabic), secondary text, 0.5 / 0.625 / 0.25 rem padding. |
| Separator | 1 px hairline, 0.25 rem margin. |
| Segmented row | a pill track (2 px padding, the text color at 5%) 0.25 rem from the row's edges and 0.375 rem from the sides; segments 2 rem tall and at least 44 px wide, equal width, `caption` SemiBold, 0.8333 rem (0.90625 rem in Arabic), or a 1 rem icon; the chosen segment sits on an indicator of the text color at 12%. Each segment answers to the whole 44 px row. |

## Color

Rows use the text color on the background; the highlight is `color.fill`. Destructive rows use `color.status.failure` with a 10% tint of it for their highlight, and always carry an icon and words. Disabled rows are drawn at 40% opacity. Secondary text (labels, shortcuts, chevrons) is `color.text.secondary`. All values come from the four appearances in `tokens-color.css`, so the surface follows light, dark and both increased-contrast appearances; every pairing passes axe's contrast checks in all four (`e2e/menus.spec.ts`, `e2e/appearance.spec.ts`).

**Forced colors:** the surface keeps a `CanvasText` edge; the highlight and the segmented indicator give way to a `Highlight` outline; the chosen segment is drawn in `Highlight` / `HighlightText`, kept from the system's text backplate (`forced-color-adjust: none`), which would cover its label with `Canvas`.

## States

| State | Visual | Behavior |
|---|---|---|
| Closed | the trigger at rest | — |
| Open | the trigger in its hover color with its chevron turned; the surface | `aria-expanded="true"` |
| Highlighted row | the sliding highlight under it | by pointer or keyboard; focus is on the row |
| Submenu open | its trigger row stays highlighted | the path stays lit while the pointer is in the submenu |
| Checked | a check at the inline end | `aria-checked` |
| Chosen segment | the indicator under it, the text color | `aria-checked` |
| Disabled row | 40% opacity, no pointer response | reachable by keyboard and announced as unavailable (`aria-disabled`, the WAI-ARIA menu pattern); the highlight shows where focus is |
| Destructive row | failure color, its own tint | prefer an undoable action with an undo in its toast (CLAUDE.md §4.3) |
| Disabled trigger | the button's disabled colors | does not open |

## Behavior

- **Opening:** a click, Enter, Space or the arrow keys on the trigger. `openOnHover` is available on the trigger (the split button uses it); the Dropdown itself opens on purpose.
- **Keyboard:** the arrow keys move through rows (wrapping), typing jumps to a matching row, Enter or Space chooses, Escape closes and returns focus to the trigger, the arrow toward the inline end opens a submenu and the arrow toward the start closes it.
- **Choosing:** an item or a link closes the menu; checkbox and radio rows keep it open, so several settings can change at once (`closeOnClick` changes either).
- **Shortcuts:** a row may show the shortcut that does the same thing. It is only shown, so the app must handle the key itself, and the row should carry `aria-keyshortcuts`. The playground's shortcuts work anywhere on its page.
- **Non-modal:** the page keeps scrolling and a click outside closes the menu (`modal` turns this off).

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Surface in | from 95% scale, 2 px blur and transparent, over 150 ms (`cubic-bezier(0.2, 0, 0, 1)`), from the trigger (`--transform-origin`) | the surface fades in on opacity alone (`motion.reduced-fade`, 150 ms, 09-motion.md §5); nothing travels, scales or blurs; the highlight and checks change at once; an open or close Base UI marks instant (`data-instant`: from the keyboard, or dismissed) stays instant |
| Surface out | down 0.25 rem with a 1 px blur, over 100 ms | the surface fades out on opacity alone (`motion.reduced-fade`, 150 ms); nothing travels, scales or blurs |
| Sliding highlight (`09-motion.md` §4.10, the standard it sets) | glides to the highlighted row over 240 ms (quartic out); the first highlight after opening fades in where it is over 120 ms; leaving the rows fades it out where it was, and the next row is reached from there; it holds its row while the pointer crosses a label, a separator or the padding; with nothing highlighted it rests on the chosen radio row (`restOnChecked`); a change of the surface's size moves it at once | not drawn; each row paints its own highlight |
| Check | fades in from 80% over 200 ms (`motion.icon`), out the same way | instant |
| Segmented indicator | travels to the new choice over 300 ms with at most 1 px of overshoot (`motion.toggle`) | not drawn; the chosen segment paints its own surface |
| Trigger chevron | turns 180° over 200 ms, strong ease-out (as on the split button) | instant |

The highlight follows Base UI's `data-highlighted` attribute rather than a callback, so the same component serves the Dropdown, the Select (which reports no highlight callback) and the split button's menu. It is Eulen's sliding highlight standard (`09-motion.md` §4.10, D31): its placement and motion are shared (`src/components/highlight/`) with every other set of options, such as the Date Picker's days and the Radio's rows. Motion is reduced by the device setting or Eulen's own (`<html data-reduce-motion>`, D10), live.

## Sound

| Moment | Cue |
|---|---|
| The menu opens | `select` (the trigger's `tap` is outranked) |
| The menu closes | `close`, subtle; a choice that closes it plays its own `select`, which outranks the close |
| An item or a link is chosen | `select` |
| A checkbox row turns on / off | `toggle` / `toggle`, back |
| A radio row or a segment is chosen | `select`, forward or back by where it moved from the current choice |
| A submenu opens / closes, by hover, click or keyboard | `select` / `close`, subtle (as the split button's menu opened by hover) |

## Accessibility contract

- **Roles:** `menu`, `menuitem`, `menuitemcheckbox`, `menuitemradio`, `group` (named by its label) and `separator`, from Base UI; the trigger is a `button` with `aria-haspopup="menu"` and `aria-expanded`.
- **Names:** every row's name is its visible label (WCAG 2.5.3); icons, checks, chevrons and shortcuts are `aria-hidden`; an icon-only trigger requires `label`, and an icon-only segment requires `aria-label` (give it `label` too, for typeahead).
- **Focus:** keyboard focus moves into the menu and returns to the trigger on Escape; it is always visible as the highlight; a segment shows a focus ring.
- **Targets:** rows and segments are at least 44 px tall; segments at least 44 px wide.
- **Direction:** logical placement, so the menu lines up with the trigger's end and submenus open to the left in Arabic; every label sets `dir="auto"`; the submenu chevron mirrors, the check does not.
- **Large text:** sizes are in rem; rows grow and labels wrap.

## Copy

Labels are verbs or settings in sentence case ("Move to trash", "Show the summary"); a destructive action says what happens to what. Whole-message keys in both languages (CLAUDE.md §5).

## Tests

`Dropdown.test.tsx` (Vitest): the trigger, roles and names, shortcuts announced through `aria-keyshortcuts`, disabled and destructive rows, closing on a choice, keyboard operation and focus return, checked rows keeping the menu open with the toggle's direction, radio choice with the cue's direction, segments skipped by the row highlight, submenus by keyboard, and no sliding highlight under reduced motion. `e2e/menus.spec.ts` (Playwright, Chromium, Firefox and WebKit): 44 px rows, the highlight gliding between rows and resting on the current choice, the page's shortcuts and the undoable trash, submenus opening right in English and left in Arabic with the path lit, the segmented indicator moving and the page beside it changing, reduced motion, and axe (WCAG 2.2 AA) with each menu open, in light and in dark with high contrast.

## Owner and version introduced

Introduced on 2026-11-30; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
