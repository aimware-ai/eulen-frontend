# Component spec: Slider

status: built for founder review (founder instruction of 2026-12-02), in `src/components/slider/`, on Base UI Slider and the shared field parts, live in the design playground at `/preview#slider`. Not yet approved.
inputs: founder instruction of 2026-12-02; `components/NumberField.md` (numbers in the interface's digits); `research/2026-12-02-switch-slider-date-picker-study.md`; FRONTEND_TECH_STACK.md §5.4; 09-motion.md; 15-sound.md; Base UI 1.9 Slider; CLAUDE.md §4–§6
unknowns: the product's settings that suit a slider (03-ia-map.md)
grounding: WCAG 2.2 (1.3.1, 1.4.1, 1.4.3, 1.4.11, 2.1.1, 2.4.7, 2.5.7, 2.5.8, 4.1.2), WAI-ARIA slider and multi-thumb slider patterns, HIG-PRINCIPLES

## Purpose and admission

**Used for:** a value, or a range, where the feel matters more than the exact number: text size, a session's length, a span of pages.
**Not for:** an exact number the student knows (use `NumberField`), a few named choices (use radios), a value with no sensible ends.
**Primitive:** Base UI Slider: one native range input per thumb (so every assistive technology knows it), the slider keys, dragging and a press on the track. Base UI writes each thumb's place in inline styles; Eulen's CSS draws the rest.

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `label` or `aria-label` | string | — | one is required |
| `value` / `defaultValue` | `number` or `number[]` | — | an array is a range, one value per thumb, lowest first |
| `onValueChange` / `onValueCommitted` | `(value, details)` | — | every change, or once a drag, track press or key press ends |
| `min`, `max`, `step`, `largeStep` | number | 0, 100, 1, ten steps | the range and its steps |
| `minStepsBetweenValues` | number | 0 | the least gap between a range's thumbs |
| `size` | `sm`, `md`, `lg` | `md` | tracks 4, 6 and 8 px with 16, 20 and 24 px thumbs |
| `orientation` | `horizontal`, `vertical` | `horizontal` | vertical runs from the bottom up, 10 rem long |
| `format` | `Intl.NumberFormatOptions` | — | a unit, a percentage or a currency, in the interface's digits |
| `getValueText` | `(value, index) => string` | — | the value in the page's own words ("Medium"), for the value line and for each thumb as it is read |
| `showValue` | boolean | with a label | the live value at the end of the label line |
| `getThumbLabel` | `(index) => string` | "{label}, minimum" / "maximum" | names each thumb of a range |
| `description`, `name`, `disabled`, `className` | — | — | a hint; the form name (a range submits one value per thumb) |

## Anatomy and measurements

The label (the shared field label) with the live value at the end of its line, in tabular digits and secondary text; a range is written as one span (`formatRange`: "40–120", "$200 – $750"). Under it, a 44 px band holds the track, inset half a thumb at each end so the thumbs stay inside the slider's box. The rail is a quiet mix of the control edge and the background; the fill and the thumbs carry the value in ink, each thumb ringed 2 px in the background color so it reads over the fill. Every thumb answers to 44 × 44 px.

## Color and states

Hover and drag keep the ink; focus is the 2 px `color.focus` ring around the thumb whose input is focused. Disabled: muted rail, fill and thumbs, and no pointer or keyboard. Forced colors: a `CanvasText` outline around the rail, `Highlight` fill and thumbs, `GrayText` when disabled.

## Behavior

Arrows step (left and right follow the reading direction, so in Arabic left raises the value); Page Up and Page Down, and Shift with an arrow, take a large step; Home and End go to the ends. A press on the track moves the nearest thumb there; dragging follows the pointer. A range's thumbs cannot pass each other.

## Motion

No value roll: a slider dragged across its range would animate dozens of times a second. The thumb presses to `motion.press-scale-choice`; colors change on `motion.feedback`. Reduced form: no press scale.

## Sound

Each change of value plays `count`, subtle, back when it falls. A drag ticks as it crosses steps, never faster than the sound layer's 50 ms (15-sound.md §5).

## Accessibility contract

- **Role:** `slider` (a native range input per thumb), named by the label or the thumb's name, described by the hint; `aria-valuetext` is the value as shown (formatted, or in the page's words), `aria-orientation` vertical when it is.
- **Value line:** hidden from assistive technology, since each thumb already says its value; a live region would speak on every step of a drag.
- **Direction:** the fill runs from the right in Arabic.
- **Targets:** 44 px per thumb (WCAG 2.5.8); every drag has a keyboard and a track-press equivalent (2.5.7).

## Tests

`Slider.test.tsx`: name, description, value and range; the hidden value line; Arabic percent; a range's names and span; Arabic thumb names; keys with their sounds; controlled; values in words, alone and as a range; `aria-label`; vertical; disabled; forms. `e2e/slider.spec.ts` (Chromium, Firefox, WebKit): keys, a press on the track and the 44 px thumb, a range's thumbs kept apart, the Arabic fill and keys, vertical, units, percentages and words, the controlled text size and reset, disabled. Axe (WCAG 2.2 AA) with the whole playground, in every appearance and both languages.

## Owner and version introduced

Introduced on 2026-12-02 for founder review; owned by the frontend design system.
