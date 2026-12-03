# Study: Reference A's Badge, Chip and Avatar

status: complete 2026-12-02
inputs: founder instruction of 2026-12-02, which names Reference A as inspiration for the aesthetics and interactions of three surface components without adopting its identity; Reference A's documentation pages for its Badge, Chip and Avatar, read in full, and each rendered example measured in Chromium (computed styles, element boxes, CSS custom properties, and the shimmer and hover motion sampled frame by frame), 2026-12-02; Eulen's button family, Switch and Toast
unknowns: Reference A states no license for these components (a copyright line only), so nothing was copied from its source: Eulen's components are written anew on Eulen's tokens, and only rendered behavior and measurements informed them. Its pages were viewed in their dark appearance only; light values were not measured, and Eulen's come from its own tokens in every appearance.

Evidence behind `components/Badge.md`, `Chip.md` and `Avatar.md`. Nothing was bought, installed or added as a dependency. Eulen's Avatar shows initials only for now (founder decision, 2026-12-02); the picture and presence measurements below are kept for when `eulen-backend` supports them (`components/Avatar.md` §Not yet supported).

## 1. What was measured

**Badge.** A static `span`: no hover, no press, never focusable.
- **Sizes:** 16, 20 and 24 px tall. Labels 11, 12 and 14 px at weight 500, line height 12, 16 and 20 px, tracked 0.02em at the small size and −0.006em at the large. Padding 4, 6 and 7 px including a 1 px border; gaps 3, 4 and 5 px; icons 10 and 12 px; a 6 px dot in the text color.
- **Shape:** a fully round pill (`999px`) with `corner-shape: superellipse(1.2)`, the buttons' corner. `min-width` equals the height, so one digit is a circle. Digits are tabular.
- **Variants:** eight. Neutral (a quiet solid fill), Primary (inverse solid), Outline (a 1 px border, no fill), Brand (a solid blue under a dark label), and four states (success, warning, info, destructive), each its color at 15% alpha with the full color as the text. Every variant has a 1 px border, transparent but for Outline.
- **Inside a button:** a small neutral badge in a small button, the count after the label.

**Chip.** A `span` until it gets `selected`, `onClick` or `href`.
- **Sizes:** 22, 26 and 32 px tall. Labels 11, 12 and 14 px at weight 560, tracked 0.02em, 0 and −0.006em. Padding 10, 12 and 14 px including the border; gaps 4, 5 and 6 px; icons 12, 14 and 16 px.
- **Color:** the label in the muted text color. Filled has a quiet fill; Outline has a border of the text color at 15%. Selected is the inverse pair (the primary button's fill and label).
- **States:** hover deepens the fill by 8% of the text color, press by 14% (Outline: 10% of the text color on hover). Color and scale move over 150 ms on `cubic-bezier(0.2, 0, 0, 1)`; a press settles to 97%. Focus is a 2 px ring at a 2 px offset; disabled is 50% opacity.
- **Modes:** a toggle is a `button` with `aria-pressed`; a link marks the current page with `aria-current="page"`; a disabled link drops its `href` and gets `aria-disabled`.
- **Removable tag:** the whole chip is one button, named "Remove {tag}", with a cross at its end.
- **Shimmer:** the label is filled from two background layers: a glint band (`transparent` to the glint to `transparent`, ±12 px around the middle) over the label color, sized 250% wide and clipped to the text. Its position runs from 100% to 0% in 2.0 s, linear, repeating without pause (sampled every frame for 6 s). The glint is the label color at 35% mixed with white: on its dark page, a band toward the page's far end.
- **Group:** `role="group"`. Two chips side by side with no gap read as one ("New · 2d ago"); a filter row uses an 8 px gap.

**Avatar.** A `span` with `role="img"`, named by the person (and their status).
- **Sizes:** 24, 32, 40, 48, 64 and 96 px. Initials 11, 12, 14, 16, 20 and 32 px at weight 500, capitals, on a quiet fill.
- **Shapes:** round (`999px`) or square (`28%`), both with `corner-shape: superellipse(1.2)`.
- **Picture:** fades in over 200 ms (`cubic-bezier(0.4, 0, 0.2, 1)`), over the initials. With no name and no fallback, a person icon at 55% of the size shows, and the avatar is `aria-hidden`.
- **Status:** a dot 13 px wide at 48 px (11 at 40, 9 at 32), in a 2 px ring of the page color. On a circle it sits on the edge at 45°, its center at 83.5% of the size; on a square it overhangs the corner by its ring. The four colors are green, red, amber and grey; the shapes are all the same solid dot.
- **Group:** each avatar after the first overlaps the one before by 28% of its size, ringed 2 px in the page color, later avatars on top. The rest are a "+N" avatar named "and N more". Under a mouse, a wave: the pointed avatar rises 4 px and scales to 1.05, and each step away keeps 45% of the rise (−4, −1.8, −0.81, −0.365 px). It returns over 320 ms on `cubic-bezier(0.34, 3.85, 0.64, 1)`, a strong overshoot. No z-index change.
- **On a card:** the ring takes the card's surface color.

## 2. Where Eulen differs, and why

| Reference A | Eulen | Reason |
|---|---|---|
| labels at weight 500 or 560 | 600 (SemiBold) | Eulen ships two weights, 400 and 600 (04-type.md §4), and its buttons already set 600 where the reference uses 560 (D25) |
| status badges at 15% alpha | each state's approved subtle tint as the ground, its foreground as the text | the tints are measured: text clears 4.5:1 in every appearance and 7:1 with more contrast (06-color.md §2); an alpha tint changes with whatever is beneath it |
| a Brand badge in any blue | Royal Blue under `color.brand.on`, only for a label that stands for Eulen or its evidence | Royal Blue means Eulen and nothing else (06-color.md §4, rule 1) |
| a chip label that stays muted on hover and press | the label comes up to the text color on hover and press | the muted label on a fill deepened by 14% would fall under 4.5:1 in light mode; the stronger label also says "this responds" |
| disabled chips at 50% opacity | the button family's disabled colors | one disabled look across Eulen's controls (`components/Button.md` §Color) |
| a glint toward white | the shared pending shimmer: a soft band from the label's resting color toward the strongest ink on its ground, in the reading direction, two sweeps and then rest (09-motion.md §4.5; revised 2026-12-03 from a glint 65% of the way to the chip's ground) | a glint toward the ground dropped the words to 1.7–2.4:1 as it passed; toward the ink, they only gain contrast, and the same rule reads the same on a fill and an outline, in every appearance |
| interactive chips 22 to 32 px tall | the same drawing, with a hit area that reaches 44 px tall | the target floor (CLAUDE.md §4.2) |
| capitals with `text-transform` | capitals in Latin script only | Arabic has no case (CLAUDE.md §5) |
| a removable tag left to the page for focus | after a removal, focus moves to the next chip in the group (or the one before) | a keyboard or screen-reader user keeps their place |
| initials as the first two capitals | graphemes; Arabic skips the article "ال" and keeps the two letters apart with a zero-width non-joiner | "نورة الخليل" reads "ن خ", not "ن ا", and two Arabic letters never join into a word nobody wrote |
| a springy overshoot as the group settles | a critically damped return on `--ease-out-strong` | overshoot is reserved for outcome badges (09-motion.md, M5) |
| the hover wave on every pointer | a mouse only; touch and pen never lift; nothing moves when motion is reduced | hover does not exist on touch, and the wave is decoration of a reveal |
| initials colored per person | every initials avatar on the same neutral fill | colors carry brand or state in Eulen and nothing else (06-color.md §4, rule 1); a hue per person would be decoration |
| pictures and presence | initials only, for now | `eulen-backend` holds no profile pictures or presence, and the UI shows only what it reports (CLAUDE.md §1.1); both are a later, separate piece of work |

## 3. What Eulen adds

Two motion tokens (`--motion-chip`, `--motion-avatar-lift`) and the four states' foreground and subtle tokens that 06-color.md already approves, brought into `src/styles/tokens-color.css`. A badge `count` with a `max` (99 by default), formatted in the interface's digits (Arabic-Indic in Arabic) and read by a `label` such as "3 unread". The shared `.eulen-visually-hidden` rule now lives once, in `src/styles/visually-hidden.css`, for the Toast, the fields and the Badge.
