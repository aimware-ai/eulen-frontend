# Component spec: Disclosure

status: approved by the founders on 2026-12-06 with the Chat brief (`20-chat.md`, D34). Built 2026-12-06, in `src/components/disclosure/`, on Base UI Collapsible, live in the design playground at `/preview#chat-foundations` and as an answer's thinking (`/preview#message`).
inputs: `20-chat.md` §5.4 (reasoning); WAI-ARIA disclosure pattern; `09-motion.md` §4.5 (the shimmer), §5
unknowns: none

## Purpose and admission

**Used for:** a secondary part shown and hidden in place: Eulen's thinking above its answer; an answer's sources (`Source.md`).
**Not for:** navigation (Tabs), a menu (Dropdown), content the student needs to see to act.

## Anatomy

A quiet trigger (footnote, SemiBold, secondary; 44 px tall; 0.625 rem corners on hover) with an optional icon, its words and a chevron; the panel below.

## API

`label` (or a function of whether it is open), `icon?`, `children`, `open?`, `defaultOpen?` (closed), `onOpenChange?`, `pending?`, `className?`, `triggerRef?` (for what closes it from elsewhere to give focus back to).

## States

Closed; open; pending (the words shimmer, `loop`, while what it holds still arrives).

## Behavior

The panel is mounted only while open. The words may say what pressing does next ("Show thinking", "Hide thinking").

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Opening, closing | the panel's height on `motion.resize`; the chevron turns on `motion.chevron` | instant |
| Pending | the shimmer (`src/styles/shimmer.css`) | the words held still |

## Sound

`toggle`, subtle, forward on opening and back on closing.

## Accessibility contract

A button with `aria-expanded` controlling its panel. Forced colors: `ButtonText`.

## RTL

Logical sides; the chevron does not mirror.

## Copy keys

None of its own.

## Tests

`Message.test.tsx` (closed by default, opens in place with the `toggle` cue, the streaming label). `e2e/workspace.spec.ts` (opens in a real browser and changes its words).
