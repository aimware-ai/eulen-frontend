# Component spec: Chip

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-02), in `src/components/chip/`, live in the design playground at `/preview#chip`.
inputs: founder instruction of 2026-12-02; `research/2026-12-02-badge-chip-avatar-study.md`; `components/Button.md` (the drawing style, the press, the disabled colors); 09-motion.md §4.3 and §4.8; 15-sound.md §4; 06-color.md; CLAUDE.md §4–§6
unknowns: the Library's filters and tags (03-ia-map.md); the attachment chip and the source chip (12-design-system.md §8) reuse this drawing when they are built, with their own states
grounding: WCAG 2.2 (1.3.1, 1.4.1, 1.4.3, 1.4.11, 2.1.1, 2.4.3, 2.4.7, 2.5.3, 2.5.8, 4.1.2), WAI-ARIA button (toggle) pattern, HIG-PRINCIPLES

## Purpose and admission

**Used for:** a tag ("Biology"), a short status ("New", "Reading your file"), a filter the student turns on and off, a tag they remove, a link to a section.
**Not for:** a small count or status nobody presses (use a `Badge`), an action that changes something beyond a filter (use a `Button`), one choice of a few in a form (use `Radio`).
**Primitive:** a `span`, a native `button` or an `a`, rendered through Base UI's `useRender`, so a router's link can stand in (`render`).

## Members and modes

| Mode | When | Element | Reports |
|---|---|---|---|
| Text | no `selected`, `onClick`, `href` or `onRemove` | `span` | — |
| Toggle (a filter) | `selected` | `button` | `aria-pressed` |
| Action | `onClick` alone | `button` | — |
| Link | `href` or `render` | `a` | `aria-current="page"` while `selected` |
| Removable tag | `onRemove` (with the tag's words as `children`) | `button` named "Remove {tag}" | — |

`ChipGroup` sets chips side by side under one name (`role="group"`, `aria-label`), wrapping with an 0.5 rem gap; `joined` sets them edge to edge as one unit ("New · 2 days ago").

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `variant` | `filled`, `outline` | `filled` | a quiet fill, or a hairline and no fill |
| `size` | `sm`, `md`, `lg` | `md` | 1.375, 1.625 and 2 rem tall |
| `selected` | boolean | — | a toggle's state, or a link's "current page" |
| `onClick`, `href`, `render` | — | — | the mode (table above) |
| `onRemove`, `removeLabel` | `() => void`, string | — | a removable tag; `removeLabel` replaces "Remove {tag}" |
| `disabled` | boolean | `false` | a button is natively disabled; a link loses its address and tab stop and keeps its role |
| `uppercase` | boolean | `false` | capitals for a short status, Latin script only |
| `shimmer` | boolean | `false` | the pending shimmer across the label, for something new or still in progress: two sweeps, then it rests; none on a selected or disabled chip |
| `leadingIcon`, `trailingIcon` | node | — | decorative icons |

The types allow each mode's props only with that mode (a removable tag cannot also be a link).

## Anatomy and measurements

| Size | Height | Padding (with border) | Gap | Icon | Label, English | Label, Arabic |
|---|---|---|---|---|---|---|
| `sm` | 1.375 rem | 0.625 rem | 0.25 rem | 0.75 rem | 0.8333 rem, +0.02em | 0.90625 rem |
| `md` | 1.625 rem | 0.75 rem | 0.3125 rem | 0.875 rem | 0.875 rem | 0.9375 rem |
| `lg` | 2 rem | 0.875 rem | 0.375 rem | 1 rem | 0.9375 rem, −0.006em | 1 rem |

The labels are the `xs`, `sm` and `md` steps of the control ladders (`04-type.md` §2.4), so the smallest is the 12 px floor (13.05 px in Arabic) at the default text size. Weight 600, line height 1, in rem. The button family's drawing: flat, fully round continuous corners, a 1 px border on every variant. A removable tag's cross sits at its end, with 0.25 rem less padding on that side. A chip that is pressed answers to a 44 px tall hit area through an invisible extension (`::after`), so the drawn size stays the reference's. Where chips stack in rows closer than that, neighbouring targets share the space between rows; each still clears WCAG 2.5.8's spacing.

## Color and states

| State | Filled | Outline | Selected |
|---|---|---|---|
| Rest | `color.fill`, label `color.text.secondary` | border `color.border.hairline`, label `color.text.secondary` | `color.text.primary`, label `color.background` |
| Hover (pointer) | fill + 8% text, label `color.text.primary` | `color.fill`, label `color.text.primary` | ink + 12% white |
| Pressed | fill + 14% text, label `color.text.primary`, scale 97% | fill + 10% text, scale 97% | ink + 15% black, scale 97% |
| Focus-visible | 2 px `color.focus` ring at 2 px | same | same |
| Disabled | the button family's disabled colors, `not-allowed` | hairline kept | same as filled |

The secondary label on a fill is 5.82:1 (light) to 12.69:1 (dark, more contrast); hover and press bring the label up to the text color, so it keeps its contrast on the deeper fill. **Forced colors:** every chip keeps an edge (`ButtonText` when it can be pressed); a selected chip is `Highlight` with `HighlightText`; disabled is `GrayText`; the shimmer is off and the label takes the system's text color.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Color | background, border and label over 150 ms (`motion.chip`), `cubic-bezier(0.2, 0, 0, 1)` | instant |
| Press | scale to 0.97 over 150 ms; released as soon as the pointer lifts | none |
| Shimmer | the shared pending shimmer (`09-motion.md` §4.5, `src/styles/shimmer.css`), brief: a 5em band carries the label from its resting color toward `color.text.primary` and back, crossing in its reading direction in 1.6 s on `ease.sweep`, then resting 0.8 s; twice (4.8 s), then the plain label, because a chip's label starts shimmering on its own (WCAG 2.2.2). The label's contrast only rises as the band passes. A selected chip (its label already the strongest ink on its ground) and a disabled chip draw none; a hovered or pressed chip's label is already at the highlight, so the band does not show | the plain label, still |

## Sound

By job (15-sound.md §4): a filter turning on, `toggle`, subtle, forward; off, back. An action chip, `tap`, subtle. A link, `navigate`, subtle. Removing a tag, `close`, subtle. A text chip and a disabled chip are silent. A handler that calls `event.preventDefault()` plays its own cue instead.

## Accessibility contract

- **Roles:** text, `button` (with `aria-pressed` as a toggle) or `link` (with `aria-current="page"` when selected); the group is `role="group"` with a name.
- **Names:** the visible label (WCAG 2.5.3); a removable tag is "Remove {tag}" ("إزالة {tag}"), which contains its visible words.
- **Keys:** Tab reaches every chip that can be pressed; Enter and Space press it (a link: Enter). Removing a tag moves focus to the next chip in its group, or the one before when it was the last, or the group itself when none is left, so the keyboard keeps its place; the playground's toast offers Undo (CLAUDE.md §4.3: prefer undo).
- **Meaning not by color alone:** selection is also `aria-pressed` and, for subjects, a check icon; the shimmer is decoration of a word that already says "new" or "reading", and it never lowers the label's contrast.
- **Direction:** the label resolves its own direction; the cross sits at inline-end; Arabic is never set in capitals or tracked.

## Tests

`Chip.test.tsx`: text by default; toggle with its state and cues; action; link with `aria-current` and its cue; disabled link and button; removal by its name, its cue and focus moving on (next, then previous); the Arabic and custom remove names; shimmer (none on a selected or disabled chip) and capitals; groups. `e2e/surfaces.spec.ts` (Chromium, Firefox, WebKit): drawn heights and the 44 px target; filters narrowing a list with the press at 97%; removal by keyboard, focus and undo from the toast; links and a disabled link; the shimmer's two 2.4 s loops, its travel in both reading directions and its reduced form; Arabic case and tracking; axe in both languages and, with the playground, in all four appearances.

## Owner and version introduced

Introduced on 2026-12-02; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
