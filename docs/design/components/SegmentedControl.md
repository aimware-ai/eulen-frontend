# Component spec: Segmented control

status: built 2026-12-23, awaiting the founders' review; in `src/components/segmented-control/`, live in the design playground at `/preview#segmented-control`.
inputs: `22-plans-brief.md` §3 (the billing period "a segmented control"); `12-design-system.md` §8; `components/Tabs.md` (the look, sizes and indicator), `Radio.md` (the behavior), `Dropdown.md` (the segmented row); 04-type.md, 06-color.md, 09-motion.md, 15-sound.md §4; Base UI 1.9 RadioGroup and Radio; CLAUDE.md §4–§6
unknowns: none
grounding: WCAG 2.2 (1.3.1, 1.4.1, 1.4.3, 1.4.11, 2.1.1, 2.4.7, 2.5.8, 4.1.2), WAI-ARIA APG Radio Group

## Purpose and admission

**Used for:** one setting among two to five short choices, side by side, that changes what the page shows at once: the plans' billing period, a list's order.
**Not for:** switching between views that each have their own panel (`Tabs`), a choice submitted with a form or one that needs a description (`Radio`), more than five choices or long names (`Select`), settings that turn on and off (`Switch`, `ButtonGroup`), a choice inside a menu (the Dropdown's segmented row).
**Primitive:** Base UI RadioGroup and Radio.
**Why a component:** it looks like the segmented Tabs but is not one. Tabs say "this tab shows that panel"; the billing period has no panel of its own, it re-prices the same plans. As radios, a screen reader hears a named setting, its choices and which is chosen. First used by Plans (`src/features/billing/PlansScreen.tsx`).

## API

**SegmentedControl**

| Prop | Type | Default | Intent |
|---|---|---|---|
| `label` or `aria-label` | string | — | one is required: a visible label or, where the context names it, `aria-label` |
| `value` / `defaultValue` / `onValueChange` | string | — | controlled or not; `onValueChange(value, details)` for the student's choices only |
| `size` | `sm`, `md`, `lg` | `md` | 2, 2.25 and 3 rem, the Tabs' and the buttons' |
| `disabled`, `readOnly` | boolean | `false` | no segment can be chosen; or the choice is shown and cannot change |
| `className` | string | — | on the control |

**Segment:** `value`; `children`, its words and its name; `icon`, decorative, before the words and never in place of them; `disabled`.

## Anatomy and measurements

A capsule of `color.fill` with 0.25 rem inside its edge and 2 px between segments; the segments' heights, padding, type and icons are the Tabs' at each size (`Tabs.md` §Anatomy), one step larger in Arabic. Every segment is as wide as the widest, so the pill travels and never stretches. The pill is `color.background` with a 1 px `color.border.control` edge. Words too long for a narrow screen wrap and the capsule grows. Each segment answers in a band 44 px tall. A visible label is the field's (`Input.md`).

## Color and states

| State | Drawing |
|---|---|
| Rest / hover (fine pointer) | `color.text.secondary` / `color.text.primary` |
| Chosen | `color.text.primary` on the pill: told apart by shape as well as color |
| Focus-visible | a 2 px `color.focus` ring at 2 px around the segment |
| Disabled (the control or a segment) | secondary text mixed 45% toward the background; the pill's edge a hairline when the whole control is |
| Read only | the capsule's edge dashed |

**Forced colors:** the capsule keeps a `CanvasText` edge (dashed when read only); the pill is not drawn and the chosen segment is `Highlight` with `HighlightText`; disabled is `GrayText`; focus is `Highlight`.

## Behavior

- **Keys.** Tab reaches the chosen segment and the next Tab leaves. The arrow keys move and choose, in the reading direction: in Arabic, Left goes to the next. They pass over a segment that is unavailable, so its reason stands in visible words beside the control.
- **At once.** A choice takes effect as it is made, so it must be quick and safe to change; nothing needs confirming.
- **Controlled.** With `value`, the page holds the choice; a change it makes is silent.

## Motion

The pill travels on `motion.toggle` (300 ms, at most 1 px of overshoot) through `SegmentIndicator`, shared with the Dropdown's segmented row; its first placement, and a change of size (a font arriving, another language), land at once. Words change color on `motion.feedback`. Reduced form: both are immediate. The sliding highlight is not applied, for the Tabs' reason (`12-design-system.md` §7, item 9).

## Sound

`select`, forward or back by where the choice moved (15-sound.md §4); a page's own change, and a press that chooses nothing, are silent.

## Accessibility contract

`radiogroup` named by its label; each `radio` named by its words, with `aria-checked`; an icon is hidden; an unavailable segment has `aria-disabled`. Read only: each segment says "Read only", because each is the focus stop (`12-design-system.md` §7, item 8). Logical layout, so Arabic starts at the right; the pill is placed from the physical left because it moves to measured positions (`05-layout.md` §10). Sizes in rem.

## Copy

A segment is one or two words in sentence case, in the same form as its neighbors ("Yearly", "Monthly"). The control has no words of its own.

## Tests

`SegmentedControl.test.tsx`: roles, names and one tab stop; a press and the arrows, turned around in Arabic, with the cue's direction; the page's own value, silently; an unavailable segment passed over; read only; the icon hidden. `ReadOnly.test.tsx`: the note in both languages. `e2e/segmented-search.spec.ts` (Chromium, Firefox, WebKit): the pill lands on the choice in both directions, one width, the arrows in Arabic, the 44 px band at every size, reduced motion, forced colors, 320 px, axe in both languages. `e2e/app/plans.spec.ts` and `e2e/backend/plans.spec.ts`: the billing period.

## Owner and version introduced

Introduced on 2026-12-23; owned by the frontend design system.
