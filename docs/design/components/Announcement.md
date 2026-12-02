# Component spec: Announcement

status: built for founder review (founder instruction of 2026-12-02), in `src/components/announcement/`, live in the design playground at `/preview#announcement`. Not yet approved.
inputs: founder instruction of 2026-12-02; `research/2026-12-03-card-announcement-action-card-study.md`; `components/Card.md`, `Button.md`, `Toast.md`; 09-motion.md §3–§5; 15-sound.md §4; CLAUDE.md §4–§6
unknowns: which notices the product shows, and where the app remembers a dismissal (a per-account preference in `eulen-backend` or the device; to decide with the first real notice, 03-ia-map.md)
grounding: WCAG 2.2 (1.3.1, 1.4.3, 1.4.11, 2.1.1, 2.2.2, 2.3.3, 2.4.3, 2.5.8, 4.1.2, 4.1.3), WAI-ARIA region and status, HIG-PRINCIPLES

## Purpose and admission

**Used for:** a tip or a change worth knowing that stays until the student closes it, in a sidebar's footer or a page's corner.
**Not for:** feedback on something the student just did, or the outcome of work (use a `Toast`); a decision that blocks the page (a dialog); a limit or connectivity problem (the banners in 12-design-system.md §8).
**Primitive:** a `div` with the `region` role named by its title, holding a `Card`, the button family's `Button` or `ButtonLink` and `IconButton`.

## Anatomy

Media (optional, across the top, to the card's edges) · an icon in a disc (optional, decorative) · the title · a description (optional) · one action (optional, full width) · the close button (top inline-end corner; `ghost`, or `secondary` over media so it stays visible). Every part but the title is optional.

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `title` | node | required | names the region |
| `description` | node | — | one or two lines of supporting words |
| `icon` | node | — | in a 32 px disc (28 px at `sm`), hidden from assistive technology |
| `media`, `mediaRatio` | node, string | —, `16 / 9` | a picture or drawing across the top; decorative unless it says otherwise; a video must not play by itself |
| `action` | `{ label, onAction }` or `{ label, href, render?, onClick? }` | — | a button, or a link drawn as a button (a router's link through `render`) |
| `dismissible` | boolean | `true` | shows the close button |
| `dismissLabel` | string | "Close" ("إغلاق") | the close button's name |
| `open`, `onOpenChange` | boolean, `(open) => void` | — | controlled; `onOpenChange(false)` when the student closes it |
| `defaultOpen` | boolean | `true` | uncontrolled |
| `size` | `sm`, `md` | `md` | 12 or 16 px of padding: a narrow sidebar, or a page corner |
| `variant` | `filled`, `outline` | `filled` | `outline` where the surface around it is already filled |
| `floating` | boolean | `false` | for a page corner: the floating layers' shadow (`--elevation-float`) |

The width is the container's: it fills the sidebar or the corner box the page gives it. Remembering a dismissal is the app's job; the component stores nothing.

## Measurements

Card padding and gap from `Card.md` (`sm` 12 px and 8 px, `md` 16 px and 12 px); title `subhead` 600; description `footnote`, secondary; the close button is the `xs` IconButton (28 px drawn, 44 px target), 8 px from the corner; the text keeps 24 px clear of it when there is no media. The action is the `sm` button, full width: `outline` on a filled card, `secondary` on an outline card, so it never disappears into the fill.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Closing | the card leaves on `motion.exit` (200 ms, ease-in, 8 px down, scale 0.98, opacity 0, 2 px blur); 100 ms in, its space closes on `motion.resize` (240 ms, strong ease-out), so what is below glides up; then it unmounts | a 150 ms fade (`motion.reduced-fade`); the space goes with it at once |
| Opening (after closing, or when the page shows it) | from its closed drawing for one frame: its space opens on `motion.resize`, and 100 ms in, the card enters on `motion.enter` (320 ms, strong ease-out) | a 150 ms fade; the space at once |
| First render | none: an announcement that is there when the page loads is simply there | — |

The space is a grid row going from `1fr` to `0fr`, so no layout property of the card itself animates; the clip applies only while it moves, so a floating card's shadow is never cut at rest. Every transition can be reversed mid-way (closing then opening continues from where it is, M7). While it closes it is `inert`: out of the tab order and the accessibility tree.

## Sound

Closing it: `close`, subtle (not the button's tap). The action plays its button's cue. Appearing is silent.

## Accessibility contract

- **Role:** `region`, named by its title; a page that shows one while the student works passes `role="status"`, so it is announced politely.
- **Names:** the close button "Close" ("إغلاق"); the action by its label.
- **Keys:** Tab reaches the action, then the close button, in reading order; Enter or Space presses them.
- **Focus:** closing it from inside moves focus to the next control after it in reading order, or the one before when nothing follows, so the keyboard keeps its place; focus never falls to the page.
- **Icon and media:** decorative and hidden, unless the media says otherwise.
- **Forced colors:** the card keeps its edge (Card), the icon's disc gains one, the floating shadow is dropped.
- **Direction:** the close button sits at the inline end, the icon at the start; text resolves its own direction.

## Tests

`Announcement.test.tsx`: region and name; hidden icon; action as a button and as a link; the Arabic and custom close names; no close button when not dismissible; uncontrolled closing with `close` and no tap; `defaultOpen`; controlled closing and opening from its closed drawing; focus to the next control, or the one before; `role="status"`; floating and media. `e2e/cards.spec.ts`: closing marks it closed and inert, the content below moves up and focus stays on a control, the switch brings it back to where it was; the reduced form fades without travel or blur; the sidebar footer at the sidebar's width; the floating shadow; 320 px wide; axe in both languages.

## Owner and version introduced

Introduced on 2026-12-03 for founder review; owned by the frontend design system.
