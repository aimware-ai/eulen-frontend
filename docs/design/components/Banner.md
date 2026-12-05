# Component spec: Banner (limits and connectivity)

status: built 2026-12-05 for founder review, in `src/components/banner/`, live in the design playground at `/preview#banner`.
inputs: `12-design-system.md` §8 ("Limits and connectivity banners"); `06-color.md` (limits in warning, never red); `15-sound.md` §4; the stream's connection states (`src/features/conversation/turn.ts`) and the backend's refusals (`window_exhausted`, `cost_ceiling_reached`)
unknowns: which surfaces show one, and their words: the screens'

## Purpose and admission

**Used for:** a limit or a connection problem that affects a whole surface: a usage limit reached, a connection being retried or lost.
**Not for:** a field's error (its message), a turn's failure (the turn's notice, `Message.md`), an outcome that needs no place (a toast), something sending is blocked by (the Composer's reason).

## Anatomy

The tone's icon (a triangle for a warning, a circled mark for a failure), the words, and at most one action; 14 px corners, 12 × 16 px padding, the tone's subtle fill; it wraps.

## API

`tone: "warning" | "failure"`, `children` (the words), `action?` (one control).

## States

| Tone | Drawn | Role | Sound |
|---|---|---|---|
| `warning` | warning icon and fill | `status` (polite) | `warning` |
| `failure` | failure icon and fill | `alert` | `error` |

## Behavior

Shown and removed by the caller. It enters in place; it does not shake. A warning that becomes a failure changes in place.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Entering | `motion.enter`: from 12 px above, fading in | a fade, `motion.reduced-fade` |

## Sound

`warning` or `error` when it appears and when its tone changes; the sound module drops a repeat.

## Accessibility contract

`status` or `alert` by tone; the icon is decorative (the words carry it); the action is the caller's control. Forced colors: a `CanvasText` edge and icon.

## RTL

Logical sides; the icon at the inline start. Neither icon mirrors.

## Copy keys

None of its own: the words and the action are the caller's.

## Tests

`Banner.test.tsx` (roles, action, cues, a warning becoming a failure). `e2e/chat.spec.ts` (roles in the playground, axe).
