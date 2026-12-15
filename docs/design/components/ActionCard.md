# Component spec: Action Card

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-02), in `src/components/action-card/`, live in the design playground at `/preview#action-card`.
inputs: founder instruction of 2026-12-02; `research/2026-12-03-card-announcement-action-card-study.md`; `components/Chip.md` (the modes, the selection, the colors, the press), `Dropdown.md`; 09-motion.md §2, §4.8, §5; 15-sound.md §4; CLAUDE.md §4–§6
unknowns: where action cards appear in the product (a new conversation's starting points, the Library's views; 03-ia-map.md)
grounding: WCAG 2.2 (1.1.1, 1.3.1, 1.4.1, 1.4.3, 1.4.11, 2.1.1, 2.2.2, 2.4.7, 2.5.3, 2.5.8, 4.1.2), WAI-ARIA button (toggle) and menu button patterns, HIG-PRINCIPLES

## Purpose and admission

**Used for:** a small, visual starting point that is one action (a new note, a new conversation); a filter shown as tiles; a link to a section; a menu of options opened where the tile stands (sort, view).
**Not for:** a card holding several pieces of content (use a `Card`), a filter in a dense row (use a `Chip`), a primary action in a form (use a `Button`).
**Primitive:** a native `button` or an `a`, rendered through Base UI's `useRender` (a router's link through `render`); the menu is the `Dropdown` (Base UI Menu).

## Members and modes

| Mode | When | Element | Reports |
|---|---|---|---|
| Action | `onClick` alone | `button` | — |
| Filter | `selected` | `button` | `aria-pressed` |
| Link | `href` or `render` | `a` | `aria-current="page"` while `selected` |
| Menu | `ActionCardMenu` | `button` (the menu's trigger) | `aria-haspopup="menu"`, `aria-expanded` |

`ActionCardMedia` fills the preview with a picture (`<img alt="">` by default) or a short video.

## API

`ActionCard`

| Prop | Type | Default | Intent |
|---|---|---|---|
| `children` | node | required | the label, on one or two lines; names the card |
| `preview` | node | — | an icon, an `ActionCardMedia` or a small drawing; hidden from assistive technology |
| `size` | `sm`, `md` | `md` | 96 × 104 or 120 × 128 px at the default text size |
| `selected` | boolean | — | a filter's state, or a link's current page |
| `onClick`, `href`, `render` | — | — | the mode (table above) |
| `disabled` | boolean | `false` | a button is natively disabled; a link loses its address and tab stop and keeps its role |

`ActionCardMenu`: `label` (the card's words), `aria-label` (when the label needs more, "Sort by: Newest first"), `preview`, `size`, `disabled`, `open` / `defaultOpen` / `onOpenChange`, `menuWidth` (the Dropdown's `width`), and `children`: the Dropdown's rows (`DropdownRadioGroup`, `DropdownItem`, …).

`ActionCardMedia`: `src`, `type` (`image` or `video`, guessed from the file), `poster`, `alt` (default `""`).

## Anatomy and measurements

| Size | Card | Preview tile | Icon | Label |
|---|---|---|---|---|
| `sm` | 6 rem wide (96 px), 104 px tall | 68 px tall | 20 px | `caption`, 600, up to two lines |
| `md` | 7.5 rem wide (120 px), 128 px tall | 92 px tall | 24 px | `caption`, 600, up to two lines |

4 px padding and gap; the card takes `--radius-card` (14 px), the tile `--radius-control` (10 px) so the two curves run parallel. Sizes are in rem, so the card grows with the text; heights follow the content (never fixed), so a two-line label makes the card taller, and a longer one ends in an ellipsis while the whole label stays its name.

## Color and states

The chip's colors at a card's scale (`Chip.md` §Color):

| State | Card | Label | Tile |
|---|---|---|---|
| Rest | `color.fill` | `color.text.secondary` | `color.background`, icon `color.text.secondary` |
| Hover (pointer) | fill + 8% text | `color.text.primary` | — |
| Pressed, or its menu open | fill + 14% text, scale 97% | `color.text.primary` | — |
| Selected | `color.text.primary` (ink) | `color.background` | unchanged |
| Focus-visible | 2 px `color.focus` ring at 2 px | — | — |
| Disabled | the button family's disabled colors, `not-allowed` | dimmed | icon dimmed |

**Forced colors:** every card keeps a `ButtonText` edge and the tile a `CanvasText` one; a selected card is `Highlight` with `HighlightText`; disabled is `GrayText`; focus is `Highlight`.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Color | background and label over 150 ms (`motion.chip`), `cubic-bezier(0.2, 0, 0, 1)` | instant |
| Press | scale to 0.97 over 150 ms, released as soon as the pointer lifts | none |
| Menu | the Dropdown's surface grows in over the card, from its start corner (`components/Dropdown.md` §Motion) | the Dropdown's reduced form |
| Video | plays once by itself, muted, and stops by 5 s; never loops | held still on its poster |

No hover growth and no pop on selection: calm physics (09-motion.md M5); the selection shows in color, state and words.

## Sound

As the chip's (15-sound.md §4): a filter turning on, `toggle`, subtle, forward; off, back. An action, `tap`, subtle. A link, `navigate`, subtle. A menu card is the Dropdown's trigger: the menu plays `select` when it opens and `close` when it closes; the card adds nothing. Disabled cards are silent.

## Accessibility contract

- **Roles:** `button` (with `aria-pressed` as a filter), `link` (with `aria-current="page"` when selected), or the menu button's `button` with `aria-haspopup="menu"`. A row of filters sits in a named group.
- **Names:** the label (WCAG 2.5.3); a menu card can add its choice ("Sort by: Newest first").
- **Keys:** Tab reaches every card; Enter and Space press a button, Enter follows a link; a menu card opens with Enter, Space or the arrow keys, and Escape closes it with focus back on the card.
- **Opening in place:** the menu opens over the card; the click that opens it does not choose a row under the pointer.
- **Preview:** hidden; a picture is `alt=""`, a video `aria-hidden`, muted and without sound to caption.
- **Meaning not by color alone:** selection is also `aria-pressed` or `aria-current`, and the whole card inverts (a shape-level change, not a hue).
- **Direction:** the label resolves its own direction; tiles flow in reading order.

## Tests

`ActionCard.test.tsx`: an action with its hidden preview and `tap`; a filter's state and its forward and back cues; a link's current page and `navigate`; disabled button and link; the menu opening from the card with the menu's own cue and the choice shown on the card; a disabled menu; a decorative picture; a video muted, not looping, autoplaying, stopped by 5 s; a video held still while motion is reduced. `e2e/cards.spec.ts`: 96 × 104 and 120 × 128 px with the 97% press; a filter narrowing a list; links and a disabled link; the menu over the card keeping its choice on the opening click and returning focus; the video muted, not looping and paused under reduced motion; 320 px wide; axe in both languages.

## Owner and version introduced

Introduced on 2026-12-03; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
