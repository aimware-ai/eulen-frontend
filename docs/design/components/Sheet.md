# Component spec: Sheet

status: approved by the founders on 2026-12-06 with the Chat brief (`20-chat.md`, D34). Built 2026-12-06, in `src/components/sheet/`, on Base UI Drawer, live in the design playground at `/preview#chat-foundations`.
inputs: `20-chat.md` §4.1, §5.1 and §11 (C3); `Modal.md` (the dialog's backdrop and close button); `05-layout.md` §4, §6; `08-interaction.md` §4, §8 (drag and swipe as shortcuts, WCAG 2.5.7); `09-motion.md` §4.1, §5
unknowns: none

## Purpose and admission

**Used for:** a full-height surface from the inline start or end: the rail and a source in narrow space.
**Not for:** a focused task (Modal, including its bottom sheet), a menu (Dropdown), a toast.

## Anatomy

The scrim (the Modal's), a surface of 20 rem by default (at most 85% of the width) at full height with 1.25 rem corners on the side that faces the page, a hairline at that side, the one elevation; a 3.5 rem header with the title (headline) or a hidden title, and the close button (`sm` ghost, 44 px target); a scrolling body.

## API

`open`, `onOpenChange`, `onOpenChangeComplete?` (once opening or closing has finished, the page behind released: the marketing site's menu reaches a place on the page only then), `side: "start" | "end"`, `title`, `hideTitle?`, `closeLabel?`, `initialFocus?`, `finalFocus?`, `width?`, `children`.

## States

Closed; opening; open; following a swipe; closing.

## Behavior

Modal (Base UI Drawer): focus moves in, stays inside and returns to `finalFocus` or what opened it; the page behind is inert. It closes on Escape, the close button, a press on the scrim, or a swipe toward its own edge (physical: the start edge is the left in English and the right in Arabic), a shortcut beside the visible close.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Opening | enters from its edge on `motion.enter`; the scrim fades | a fade, `motion.reduced-fade` |
| Closing | leaves on `motion.exit`, `ease-in` | a fade |
| A swipe | follows the finger (`--drawer-swipe-movement-x`), the scrim lightening with it | — |

## Sound

`open`, subtle, each time it opens (it is opened by the screen's state, which Base UI does not report); `close`, subtle, when the student closes it. A close the app makes (a choice inside it) plays the choice's sound.

## Accessibility contract

A `dialog` named by its title, shown or hidden. The close button is named "Close" or `closeLabel`. Forced colors: a `CanvasText` edge.

## RTL

`start` is the right in Arabic; the corners and the hairline follow.

## Copy keys

`modal.close` (shared).

## Tests

`Sheet.test.tsx` (named dialog, focus in, `open` cue; Escape, `close` cue, focus returned; close named in Arabic; a hidden title still names it). `e2e/workspace.spec.ts` (from the right in Arabic; Escape returns focus).
