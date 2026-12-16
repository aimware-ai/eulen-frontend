# Component spec: Tooltip

status: approved by the founders on 2026-12-06 with the Chat brief (`20-chat.md`, D34). Built 2026-12-06, in `src/components/tooltip/`, on Base UI Tooltip, live in the design playground at `/preview#chat-foundations` and on the chat's icon buttons.
inputs: `20-chat.md` §11 (C11); WCAG 1.4.13 (dismissable, hoverable, persistent) and 4.1.2; `08-interaction.md` §2, §8; `05-layout.md` §4
unknowns: none

## Purpose and admission

**Used for:** the name of an icon-only control (Copy, Answer again, Edit, Stop, Send, More, the rail's button) and the whole of a cut title (a thread row, the thread header).
**Not for:** help text, a description, anything a control needs to be understood that is not already its name, or anything interactive.

## Anatomy

A small floating surface on the one elevation: Ivory, a hairline, 0.625 rem corners, 0.25 × 0.5 rem padding, the footnote size, at most 20 rem.

## API

`label`, `children` (one element that takes props and a ref), `side?` (`top`, `bottom`, `inline-start`, `inline-end`), `disabled?`.

## States

Closed; open after 600 ms of a fine pointer's hover, or at once on keyboard focus; closed on Escape, on leaving, or on a press.

## Behavior

It never opens on touch. The trigger keeps its own accessible name; the tooltip adds no description, so assistive technology hears the name once. It stays open while the pointer is over it.

## Motion

A fade on `motion.feedback`; nothing moves. Reduced: instant.

## Sound

Silent.

## Accessibility contract

Never the only copy of a name (WCAG 4.1.2); dismissable with Escape and hoverable (1.4.13). It keeps the interface's language and direction where it renders. Forced colors: a `CanvasText` edge.

## RTL

The inline sides follow the reading direction.

## Copy keys

None of its own.

## Tests

`Tooltip.test.tsx` (opens on keyboard focus, closes on Escape; no second description; language and direction; disabled). `e2e/workspace.spec.ts` (keyboard focus and Escape in a real browser).
