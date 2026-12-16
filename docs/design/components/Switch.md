# Component spec: Switch

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-02), in `src/components/switch/`, on Base UI Switch and the Checkbox's choice frame, live in the design playground at `/preview#switch`.
inputs: founder instruction of 2026-12-02; `components/Checkbox.md` (the frame, label, hint, error and groups); `research/2026-12-02-switch-slider-date-picker-study.md`; 09-motion.md (`motion.toggle`, `motion.press`, `motion.icon`); 15-sound.md; Base UI 1.9 Switch; CLAUDE.md §4–§6
unknowns: the product's settings pages (03-ia-map.md)
grounding: WCAG 2.2 (1.3.1, 1.4.1, 1.4.3, 1.4.11, 2.1.1, 2.4.7, 2.5.8, 3.3.1, 4.1.2), WAI-ARIA switch pattern, HIG-PRINCIPLES

## Purpose and admission

**Used for:** a setting that takes effect the moment it changes, with no Save: sounds, reminders, which emails arrive.
**Not for:** a choice sent later with a form's other answers where a checkbox reads more naturally, one choice among several (use `Radio`), an action (use a button).
**Primitive:** Base UI Switch: a `role="switch"` element with a hidden checkbox input that carries the value in a form.

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `label` or `aria-label` | string | — | one is required; with a label the whole row is the target |
| `checked` / `defaultChecked` / `onCheckedChange` | boolean / boolean / `(checked, details)` | — | controlled or not |
| `size` | `sm`, `md`, `lg` | `md` | tracks 1.75 × 1, 2.25 × 1.25 and 2.75 × 1.5 rem |
| `labelPosition` | `end`, `start` | `end` | the label after the switch, or before it |
| `checkedIcon`, `uncheckedIcon` | node | — | an icon in the thumb for each state, repeating the state in a second way |
| `description`, `error` | — | — | a hint, and what is wrong and how to fix it; `error` marks it invalid |
| `name`, `value`, `required`, `disabled`, `readOnly`, `id`, `inputRef` | — | — | native; an off switch submits nothing |

`SwitchGroup` holds several switches under one `legend` (or `aria-label`), as a native `fieldset`, with one `description` and one `error`; `name`, `size` and `disabled` pass to its switches; `orientation` is `vertical` (default) or `horizontal`, wrapping.

## Anatomy and measurements

A pill track with a 1 px edge, and a round thumb inset 2 px: thumbs as tall as the track less its edge and inset on each side (6 px, hairlines that do not scale: 8.4, 12 and 15.6 px at the default text size) travel 0.75, 1 and 1.25 rem. A thumb icon is 0.4375, 0.625 or 0.75 rem. The label is the Checkbox's (the choice frame), set beside the track as a checkbox's label is. A switch without a label answers to 44 × 44 px; with a label, the row does.

## Color and states

Off: `color.fill` track, `color.border.control` edge, a secondary-text thumb. On: an ink track and edge with a background-colored thumb (the Checkbox's ink, not the brand). Hover darkens the edge; focus is the 2 px `color.focus` ring at 2 px. Invalid: the failure color on the edge while off. Disabled: muted colors, `aria-disabled`. Read only: a dashed edge and no change (`aria-readonly`), so it reads as shown, not offered. Forced colors: system colors (`ButtonText`, `Highlight`, `GrayText`).

## Behavior

A press anywhere on the row, Space or Enter toggles it, and the change applies at once (`onCheckedChange`). In a form it submits `value` (or `on`) under `name` while on. A group's error is the form's to report on submit, as a checkbox group's.

## Motion

The thumb travels on `motion.toggle` and lands with `--ease-toggle-land`, a bounce of 4.3% of the travel at each size (0.0325, 0.043 and 0.054 rem): inside the 1 px overshoot the token allows. While pressed, the thumb stretches 0.1875 to 0.3125 rem toward its travel. Colors change on `motion.control`; thumb icons fade and scale on `motion.icon`. In Arabic the thumb travels to the left. Reduced form (the system setting or Eulen's): everything changes at once, with no stretch.

## Sound

`toggle`, back when turning off (15-sound.md §4). A disabled or read-only switch is silent.

## Accessibility contract

- **Role:** `switch`, checked or not, named by its label and described by its hint and error (`aria-invalid` with an error); the group is a `fieldset` named by its legend.
- **Keys:** Tab reaches it; Space and Enter toggle it.
- **Meaning not by color alone:** the thumb's position says the state; icons can say it a second way.
- **Direction:** the track mirrors in Arabic; icons in the thumb do not.
- **Targets:** 44 px.
- **Read only:** `aria-readonly`, and "Read only" after the hint and error in its description (`12-design-system.md` §7, item 8).

## Tests

`Switch.test.tsx`: name and description; label press, Space and Enter with their sounds; thumb state and icons; controlled; `aria-label`; error; disabled and read only staying silent; form values; label position and size; groups (legend, description, size, name, disabled with error). `e2e/switch.spec.ts` (Chromium, Firefox, WebKit): drawn sizes and the 44 px area, the thumb's travel and the landing curve, reduced motion, Arabic travel, disabled and read only, the controlled card, the form's error and success. Axe (WCAG 2.2 AA) with the whole playground, in every appearance and both languages.

## Owner and version introduced

Introduced on 2026-12-02; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
