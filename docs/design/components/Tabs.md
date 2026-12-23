# Component spec: Tabs

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-03), in `src/components/tabs/`, live in the design playground at `/preview#tabs`.
inputs: founder instruction of 2026-12-03; `research/2026-12-03-bar-chart-tabs-study.md`; 09-motion.md (`motion.toggle`); 15-sound.md §4; `components/Button.md`, `Dropdown.md` (the segmented row), `Switch.md`, `Slider.md`; WAI-ARIA Authoring Practices, Tabs pattern; CLAUDE.md §4–§6
unknowns: where tabs appear in the product (03-ia-map.md, not written); whether a period or view choice should also live in the address (a router decision, made per screen)
grounding: WCAG 2.2 (1.3.1, 1.4.3, 1.4.11, 2.1.1, 2.4.3, 2.4.7, 2.5.8, 4.1.2), WAI-ARIA APG Tabs, HIG-RTL (fetched 2026-12-03: flip controls that move through items in order; keep real-world icons as they are)

## Purpose and admission

**Used for:** views of the same content switched in place, on one page: a course's notes, flashcards and sources; a chart's week, month and year; the sections of a settings page.
**Not for:** going to another page (links; a router's navigation), sections that open in place one under another (an accordion, not yet built), actions in a toolbar (`ButtonGroup`), one setting among a few (`SegmentedControl` or `Radio`, or the Dropdown's segmented row inside a menu).
**Primitive:** Base UI Tabs (`@base-ui/react/tabs`): the tablist, tab and tabpanel roles linked to each other, a roving tab stop, arrow keys that follow the reading direction, Home and End, and an indicator it measures.

## Parts

| Part | Element | Job |
|---|---|---|
| `Tabs` | `div` | groups the tabs with their panels; `variant`, `size`, `orientation`, `value` / `defaultValue` / `onValueChange` |
| `TabsList` | `div` (`tablist`) inside a bar | the row or column of tabs, its indicator, and its scroll buttons when it overflows; named by `aria-label` |
| `TabsTab` | `button` (`tab`) | one tab: `value`, `icon`, `disabled` |
| `TabsSeparator` | `span` | a hairline between groups of tabs; hidden from assistive technology |
| `TabsPanel` | `div` (`tabpanel`) | the view a tab shows, named by its tab; a focus stop by default, as the tabs pattern asks; a page whose panel holds its own focus stops passes `tabIndex={-1}` (the Bar Chart does) |

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `variant` | `segmented`, `line` | `segmented` | tabs on a pale capsule with the active one raised on a pill; or tabs over a hairline with a line under the active one |
| `size` | `sm`, `md`, `lg` | `md` | 2, 2.25 and 3 rem tall, the buttons' heights |
| `orientation` | `horizontal`, `vertical` | `horizontal` | vertical stacks the tabs beside their panel; the up and down arrows move |
| `value`, `defaultValue` | `string` | the first enabled tab | the open tab, held by the page or by the tabs |
| `onValueChange` | `(value, details)` | — | every change; `details.reason` is `none` for the student's own |
| `TabsList` `activateOnFocus` | `boolean` | `true` | see Behavior |
| `TabsTab` `icon` | element | — | a decorative icon before the label; a directional one takes `className="eulen-tab-icon-directional"` and mirrors in Arabic |

A disabled tab that needs a reason takes `aria-describedby` pointing to visible words beside the tabs (the playground's Disabled example); Base UI keeps a disabled tab reachable by the arrow keys, so the reason is read with it.

## Behavior

- **Activation.** Automatic by default: an arrow key moves focus and opens that tab at once, which is right when panels are already on the page (WAI-ARIA APG, "deciding when to make selection automatically follow focus"). Where opening a tab starts slow work (loading a chart's new period), the list sets `activateOnFocus={false}`: the arrows move, Enter or Space opens. The Bar Chart's period tabs work this way.
- **Keys.** Left and Right follow the reading direction (in Arabic, Left goes to the next tab); Up and Down when vertical; Home and End; Tab leaves the list for the panel. The list loops.
- **Overflow.** A horizontal row longer than its space scrolls, with no scrollbar drawn; a vertical list grows with its tabs and never scrolls. At an edge that hides tabs, the bar fades into its ground and shows a scroll button (`IconButton`, ghost, `xs`) that moves the list by three quarters of its width; its chevron points toward its edge, so it mirrors in Arabic. The buttons are for the pointer and touch (`tabindex="-1"`): the keyboard reaches every tab with the arrows, and a focused tab scrolls into view. The active tab is kept fully in view, clear of the buttons: when the list first draws, when it changes size, when its labels change (another language), and when the choice moves (smoothly, or at once with reduced motion). The list scrolls itself; the page never moves.
- **Controlled.** With `value`, the page holds the choice, so a control elsewhere can open a tab; such a change is silent.

## Anatomy and measurements

| Size | Tab height | Bar height | Padding | Label (Latin / Arabic) | Icon |
|---|---|---|---|---|---|
| `sm` | 1.5 rem | 2 rem | 0.625 rem | 0.875 / 0.9375 rem | 0.875 rem |
| `md` | 1.75 rem | 2.25 rem | 0.75 rem | 0.9375 / 1 rem | 1 rem |
| `lg` | 2.5 rem | 3 rem | 1 rem | 1 / 1.0625 rem | 1.125 rem |

Sizes are in rem, so tabs grow with the reader's text. Labels are SemiBold, as the buttons', so the active tab does not change width. The bar keeps 0.25 rem between its edge and the tabs, 2 px between tabs. **Segmented:** the bar is a capsule of `color.fill` (`--radius-pill`, continuous corners); the indicator is a pill of `color.background` with a 1 px `color.border.control` edge (3.35:1 against the fill in light, more in the other appearances, so the active tab is told apart by shape as well as by its darker label). Vertical, the bar takes `--radius-card` and the tabs `--radius-menu-item`. **Line:** the bar is a 1 px `color.border.hairline` rule under the tabs (at the inline start when vertical); the indicator is a 2 px line of `color.text.primary` over it. **Targets:** each tab answers to a band at least 44 px tall (the list reaches past the drawn bar, so the scroll never clips the hit area), and is at least as wide as it is tall. Stacked tabs cannot share a band, so a vertical tab is a 44 px row, as a menu's rows are.

## Color and states

| State | Label | Indicator |
|---|---|---|
| Rest | `color.text.secondary` | — |
| Hover (fine pointer only) | `color.text.primary` | — |
| Active | `color.text.primary` | under it |
| Focus-visible | — | a 2 px `color.focus` ring at 2 px around the tab |
| Disabled | secondary text mixed 45% toward the background, `not-allowed` | — |

**Forced colors:** the segmented bar keeps a `CanvasText` edge; the active tab is `Highlight` with `HighlightText`; the line indicator is `Highlight`; a disabled tab is `GrayText`; focus is `Highlight`; the fades are hidden.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| The indicator travels to the new tab, and resizes | `motion.toggle`: 300 ms, `--ease-toggle` (at most 1 px of overshoot), on `translate`, width and height; Base UI measures the tab and keeps the indicator hidden until measured, so it never slides in from a corner | instant |
| A label's color | `motion.feedback`, 120 ms | instant |
| The row scrolls to the active tab, or by a scroll button | the browser's smooth scroll | instant |

The indicator follows Base UI's measured position (`--active-tab-left`, `-top`, `-width`, `-height`), which is physical, so it lands correctly in either direction and when a tab changes size. The panel does not animate: only what changed moves (09-motion.md M3).

## Sound

By job (15-sound.md §4): the student's choice of a tab plays `select` with the direction of the move (toward the end of the list is forward); a scroll button plays `navigate`, subtle, with its direction; Base UI's own fallbacks (the open tab removed or disabled) and a page's own change of `value` are silent.

## Accessibility contract

- **Roles and names:** `tablist` named by `aria-label`; each `tab` named by its label (an icon is hidden); each `tabpanel` named by its tab and linked with `aria-controls`.
- **State:** `aria-selected` on the open tab; `aria-disabled` on a disabled one, which stays reachable; `aria-orientation="vertical"` when vertical.
- **Keys:** as in Behavior. The separator is skipped by the keys and by screen readers.
- **Direction:** logical properties throughout; the arrows follow the document's direction; directional icons and the scroll chevrons mirror, other icons do not (HIG-RTL).
- **Large text:** heights in rem; labels never wrap; a list that no longer fits scrolls.

## Tests

`Tabs.test.tsx`: roles, names and the panel's link; a press and `select` with its direction; automatic activation with the arrows, Home, End and Tab to the panel; the arrows turned around in Arabic; manual activation with Enter; a disabled tab with its reason; a page that holds the choice, silently; the separator skipped; the icon hidden. `e2e/tabs-bar-chart.spec.ts` (Chromium, Firefox, WebKit): the indicator lands on the chosen tab in both variants and both directions on `motion.toggle`; the arrows, Home and End in Arabic; a 44 px band at every size; overflow keeps the active tab clear of the scroll buttons, which scroll and mirror, in both languages; directional icons mirror; reduced motion; 320 px with no sideways scroll; axe in both languages and all four appearances.

## Owner and version introduced

Introduced on 2026-12-03; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
