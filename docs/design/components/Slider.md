# Component spec: Slider

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-02), in `src/components/slider/`, on Base UI Slider and the shared field parts, live in the design playground at `/preview#slider`.
inputs: founder instruction of 2026-12-02; the instruction of 2026-12-02 for a capsule track (the Switch's drawing, after Morphin's Slider); the founder instruction of 2026-12-03 for a rounded-rectangle thumb, slightly wider than tall; `components/Switch.md`; `components/NumberField.md` (numbers in the interface's digits); `research/2026-12-02-switch-slider-date-picker-study.md` (§4, the capsule); FRONTEND_TECH_STACK.md §5.4; 09-motion.md; 15-sound.md; Base UI 1.9 Slider; CLAUDE.md §4–§6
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
| `size` | `sm`, `md`, `lg` | `md` | capsules 1, 1.25 and 1.5 rem tall (the Switch's heights) with thumbs as tall as the capsule less its 3 px ring on each side, and half as long again (12.6 × 8.4, 18 × 12 and 23.4 × 15.6 px at the default text size) |
| `orientation` | `horizontal`, `vertical` | `horizontal` | vertical runs from the bottom up, 10 rem long |
| `format` | `Intl.NumberFormatOptions` | — | a unit, a percentage or a currency, in the interface's digits |
| `getValueText` | `(value, index) => string` | — | the value in the page's own words ("Medium"), for the value line and for each thumb as it is read |
| `showValue` | boolean | with a label | the live value at the end of the label line |
| `getThumbLabel` | `(index) => string` | "{label}, minimum" / "maximum" | names each thumb of a range |
| `description`, `name`, `disabled`, `className` | — | — | a hint; the form name (a range submits one value per thumb) |

## Anatomy and measurements

The label (the shared field label) with the live value at the end of its line, in tabular digits and secondary text; a range is written as one span (`formatRange`: "40–120", "$200 – $750"). Under it, a 44 px band (taller only if larger text makes the capsule taller) holds the capsule: the Switch's track, drawn as long as the slider.

| Part | Drawing | sm | md | lg |
|---|---|---|---|---|
| Capsule (rail) | `color.fill` with a 1 px `color.border.control` edge, fully round; spans the slider's width, its ends aligned with the label line | 1 rem tall | 1.25 rem | 1.5 rem |
| Fill | ink (`color.text.primary`), fully round, as tall as the capsule and over its edge; from the capsule's start (a range: from the low thumb) to the 3 px ring past the thumb's end, so it closes around it | 1 rem | 1.25 rem | 1.5 rem |
| Thumb | a knob in `color.background` inside the fill: a rounded rectangle laid along the track, inset 3 px, the capsule's 1 px edge and a 2 px inset (as the Switch's thumb), hairlines, so in px at every text size; the ink around it is its ring. Flat, with a 1 px line of the fill's ink around it (below) | 12.6 × 8.4 px | 18 × 12 px | 23.4 × 15.6 px |
| Thumb corners | radius 0.35 of the thumb's height, with the system's continuous corners (`--corner-shape`) where the browser draws them | 2.94 px | 4.2 px | 5.46 px |

The thumb's height is the capsule's less 6 px, as the Switch's; its length is 1.5 times its height. At 1.5 the thumb reads plainly as wider than tall at every size yet stays a knob, not a bar: a smaller ratio is hard to tell from a square at the small size (9.2 × 8.4 px at 1.1), a larger one eats the travel and starts to read as a second fill. Corners of 0.35 of the height leave a straight run on all four sides, so it reads as a rounded rectangle and not as a pill, while keeping the ink ring at the thumb's end corners near its full width against the capsule's round end (a little under 3 px at its end corners, by geometry, and less where continuous corners are drawn; 3 px everywhere else). Upright (vertical), the thumb turns with the track: 8.4 × 12.6, 12 × 18 and 15.6 × 23.4 px.

The thumb's center travels from half its length and the 3 px ring inside one end to the same inside the other (the travel's inset: 9.3, 12 and 14.7 px at the default text size), so at either end the ring around it is as wide as across it and it never leaves the capsule. The capsule is in `rem`, so with larger text the thumb grows with it; the ring stays 3 px. Every thumb answers to 44 × 44 px, centered on it; a press anywhere on the 44 px band lands.

**Where a range's thumbs meet.** The thumbs may come within a step of each other, closer than a thumb's length, so the one moved last lies over the other (Base UI raises it). A 1 px line of the fill's ink around each thumb (`box-shadow`, in the fill's color in every state, hover included) parts them; on the fill it sits in, it cannot be seen.

## Color and states

| State | Drawing |
|---|---|
| Rest | as above |
| Hover (pointer over the band) | the edge darkens to `color.text.secondary` and the ink lifts 12% toward white, as the Switch's hover |
| Dragging | the hover drawing, and the thumb that moves settles to `motion.press-scale-choice` (only that one: Base UI marks every thumb of a range while one is dragged, and focuses the one that moves) |
| Pressed thumb | the thumb settles before it moves |
| Focus (keyboard) | a 2 px `color.focus` ring around the focused thumb, following its rounded rectangle the ring and 2 px out (3 px and 2 px; 2 px outside the capsule), so it reads over the fill, the rail and the page |
| Disabled | the Switch's disabled drawing: a muted rail with a hairline edge, a muted fill, the knob kept; no pointer or keyboard |
| Read only | none, by decision (D27, 12-design-system.md §9): the Slider is the one form control without a read-only state. Base UI 1.9's Slider has none either |

Contrast (WCAG 1.4.11, in light, dark and both increased-contrast appearances, pinned by `e2e/slider.spec.ts`): the capsule's edge at least 3:1 against the page, the fill at least 3:1 against the page and the rail, the knob at least 3:1 against the fill. Forced colors, as the Switch: `Canvas` rail with a `ButtonText` edge, `Highlight` fill, `HighlightText` knob, `Highlight` focus ring; disabled in `GrayText` with a `Canvas` knob.

## Behavior

Arrows step (left and right follow the reading direction, so in Arabic left raises the value); Page Up and Page Down, and Shift with an arrow, take a large step; Home and End go to the ends. A press on the track moves the nearest thumb there; dragging follows the pointer. A range's thumbs cannot pass each other.

## Motion

No value roll: a slider dragged across its range would animate dozens of times a second. The fill and thumb follow the pointer at once, with no transition on their position. The held thumb presses to `motion.press-scale-choice` on `motion.press`; the edge and the ink change on `motion.feedback`. Reduced form: no press scale, colors at once.

## Sound

Each change of value plays `count`, subtle, back when it falls. A drag ticks as it crosses steps, never faster than the sound layer's 50 ms (15-sound.md §5).

## Accessibility contract

- **Role:** `slider` (a native range input per thumb), named by the label or the thumb's name, described by the hint; `aria-valuetext` is the value as shown (formatted, or in the page's words), `aria-orientation` vertical when it is.
- **Value line:** hidden from assistive technology, since each thumb already says its value; a live region would speak on every step of a drag.
- **Direction:** the fill runs from the right in Arabic.
- **Targets:** 44 px per thumb (WCAG 2.5.8); every drag has a keyboard and a track-press equivalent (2.5.7).

## Tests

`Slider.test.tsx`: name, description, value and range; the hidden value line; Arabic percent; a range's names and span; Arabic thumb names; keys with their sounds; controlled; values in words, alone and as a range; `aria-label`; vertical; disabled; forms. `e2e/slider.spec.ts` (Chromium, Firefox, WebKit): keys, a press on the track and the 44 × 44 px thumb, the capsule's height and the thumb's size, corner radius and place inside it at both ends for every size, only the moving thumb settling (and not with reduced motion), the 3:1 contrast of rail edge, fill and thumb in all four appearances, a range's thumbs kept apart and parted by the fill's line, the Arabic fill and keys, vertical (the upright thumb and its place at both ends), units, percentages and words, the controlled text size and reset, disabled. Axe (WCAG 2.2 AA) with the whole playground, in every appearance and both languages.

## Owner and version introduced

Introduced on 2026-12-02; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
