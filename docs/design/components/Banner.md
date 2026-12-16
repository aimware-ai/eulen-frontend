# Component spec: Banner (limits and connectivity)

status: approved by the founders on 2026-12-06 (D33). Built 2026-12-05, in `src/components/banner/`, live in the design playground at `/preview#banner`.
inputs: `12-design-system.md` §8 ("Limits and connectivity banners"); `06-color.md` (limits in warning, never red); `15-sound.md` §4; the stream's connection states (`src/features/conversation/turn.ts`) and the backend's refusals (`window_exhausted`, `cost_ceiling_reached`)
unknowns: which surfaces show one, and their words: the screens'

## Purpose and admission

**Used for:** a limit or a connection problem that affects a whole surface: a usage limit reached, a connection being retried or lost.
**Not for:** a field's error (its message), a turn's failure (the turn's notice, `Message.md`), an outcome that needs no place (a toast), something sending is blocked by (the Composer's reason).

## Anatomy

The tone's icon (a triangle for a warning, a circled mark for a failure, an "i" for information), the words, and at most one action; 0.875 rem corners, 0.75 × 1 rem padding, the tone's subtle fill; it wraps.

## API

`tone: "info" | "warning" | "failure" | null`, `children` (the words), `action?` (one control). Keep it mounted on its surface and pass `null` while there is nothing to say: then nothing is drawn.

## States

| Tone | Drawn | Role | Sound |
|---|---|---|---|
| `warning` | warning icon and fill | `status` (polite) | `warning` |
| `failure` | failure icon and fill | `alert` | `error` |

## Behavior

It appears when its tone stops being `null`, and enters in place; it does not shake. A warning that becomes a failure changes in place. A banner already showing when its surface opens is read, not heard.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Entering | `motion.enter`: from 0.75 rem above, fading in | a fade, `motion.reduced-fade` |

## Sound

`warning` or `error` when it appears on its surface (`info` is silent: it states a fact, nothing went wrong) and when its tone changes; never for a banner already showing when the surface opens (nothing sounds on load, `15-sound.md` §4). Found by `e2e/sound.spec.ts`: the playground's banners sounded on load.

## Accessibility contract

`status` (information, a warning) or `alert` (a failure) by tone; the icon is decorative (the words carry it); the action is the caller's control. Forced colors: a `CanvasText` edge and icon.

## RTL

Logical sides; the icon at the inline start. Neither icon mirrors.

## Copy keys

None of its own: the words and the action are the caller's.

## Tests

`Banner.test.tsx` (nothing drawn for `null`; silent on arrival; roles, action and cues on appearing; a warning becoming a failure). `e2e/chat.spec.ts` (roles in the playground, axe).

## Information (added 2026-12-06 with the Chat screen)

`info` states a fact about the surface that holds while it is shown and needs nothing: a copy of a shared conversation the student no longer has access to, as it was on a day (`20-chat.md` §9). The neutral fill (`--color-fill`) and the secondary ink, an "i" icon, `role="status"`, no sound. Never for a limit or a failure.
