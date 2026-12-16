# Study: Reference A's button family

status: complete 2026-11-30
inputs: founder instruction of 2026-11-30; Reference A's documentation and live demos (button, button group, split button, link button), studied hands-on in Chrome; its MIT source for those components, its motion tokens and its theme; the `loading` spinner library (MIT) it uses
unknowns: Reference A shows only its dark theme on its site, so its light theme was read from its published theme values rather than seen

Evidence behind `components/Button.md`. Reference A is the same public React component library whose toast was studied on 2026-11-21 (`2026-11-21-toast-motion-sound-study.md`); its button family is in the free tier, under the MIT License. Following the founders' rule, nothing was bought and nothing became a dependency: Eulen's components are written anew on Base UI, Motion and Eulen's tokens, from these measurements. Its live site was used to see the behavior; its source, to read exact values.

## 1. What the family is

- **Button**: six variants (primary, secondary, outline, ghost, accent, destructive), four sizes, leading and trailing icons, a loading state, animated content. Built on the Base UI Button.
- **IconButton**: a square Button with a required label. **ButtonLink**: a Button-styled anchor, with `render` for a router link.
- **ButtonGroup**: outlined Buttons joined into one pill; `selected` sets `aria-pressed` and a filled surface.
- **SplitButton**: a default action and an arrow opening a Base UI Menu, on hover (80 ms in, 120 ms out) or click.
- **Link Button**: a text action, link or button, two variants, three sizes, three underline modes.

## 2. Measurements

| Item | Value |
|---|---|
| Heights | 28, 32, 36, 48 px (xs, sm, md, lg) |
| Inline padding | 11, 12, 13, 24 px; 3 px less beside an icon |
| Icons | 13, 14, 16, 18 px |
| Gaps | 5, 6, 8, 10 px |
| Labels | 11 px (+0.02em), 12 px, 14 px (−0.006em), 16 px (−0.011em); weight 560 (Inter, rendering as 600) |
| Shape | radius 999 px; `corner-shape: superellipse(1.2)`; 1 px border, transparent except on outline |
| Drawing | flat fills; no gradients, highlights or shadows |
| Colors | primary = the text color; secondary and the hover of outline and ghost = a neutral fill; accent = the brand blue; destructive = the error red. Hover mixes 12% white into primary and 12% black into destructive; pressed mixes 15% and 22% black; secondary mixes 6% and 10% of the text color |
| Focus | 2 px ring, 3 px offset, in the brand blue |
| Disabled | a muted fill; label mixed 30% toward it |
| Transitions | background, border and color over 300 ms ease-out; scale over 150 ms |
| Press | scale 0.97 while active (off for joined segments) |
| Content change | text 150 ms, 4 px travel, 2 px blur; text that also resizes, 180 ms on the resize curve; icons 250 ms from scale 0.25 with a 2 px blur; width 240 ms on a strong ease-out; an inert copy of the old content fades out on top |
| Spinner | the `loading` library's Atom: a ring and three orbits tilted 60° apart, a third of a turn out of step, one turn per second |
| Split arrow | 0.9 × height wide; a 22% inset rule of the label color between filled segments; chevron turns 180° over 200 ms |
| Menu | 14rem; 4 px padding; 14 px radius; in from 95% scale and 2 px blur over 150 ms, out 4 px down over 100 ms; rows 36 px tall, 10 px radius; a highlight that slides between rows over 240 ms |
| Link Button | weight 500; underline 1 px at 4 px; color over 150 ms; disabled at 50% opacity |
| Sound | "tap" on a press (normal weight for filled variants, subtle otherwise), "navigate" on a link, "toggle" in a group |

## 3. Where Eulen differs, and why

| Reference A | Eulen | Reason |
|---|---|---|
| Inter; Hugeicons | Inter (English) and Rubik (Arabic) at 600; Lucide | Eulen's approved typefaces and icon set (04, FRONTEND_TECH_STACK §3.17); the instruction asked for no unnecessary identity change |
| its palette, blue focus ring | Eulen's tokens; ink (light) or Ivory (dark) focus ring | the palette and focus color are Eulen's (06) |
| GSAP | Motion for content changes, CSS for the rest | one animation engine (FRONTEND_TECH_STACK §2.1 rule 2) |
| 28–36 px targets | the same drawing, with a 44 × 44 px hit area | CLAUDE.md §4.2, a hard floor (§4.4) |
| 36 px menu rows | 44 px rows | the same target floor |
| dark accent and destructive darken on press | they lighten | darkening a light fill under a dark label falls below 4.5:1 |
| link and menu weight 500 | 400 | Eulen loads Regular (400) and SemiBold (600) only (04 §1) |
| a button's "tap" in the woody `select` detent of the default material | `tap` in Eulen's `bubble` material | one material for every cue (15 §3) |
| px sizes | rem sizes, a sixteenth of a rem for each of the reference's pixels, so they render at 90% of its size at the default text size (`05-layout.md` §1.1) | buttons grow with the reader's text size |
| a group surface of the card color | the one background | one background (06 §4, rule 7) |
| the Atom spinner | Eulen's ring spinner, shared with the Toast | one loading indicator in Eulen's identity (09 §4.5) |
