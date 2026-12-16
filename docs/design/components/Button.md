# Component spec: Button family

status: approved by the founders (D25): Button, IconButton, ButtonLink, ButtonGroup, SplitButton and Link Button, in `src/components/button/`, live in the design playground at `/preview`.
inputs: founder instruction of 2026-11-30; `research/2026-11-30-button-study.md` (Reference A's button family, studied hands-on and from its MIT source); 02-direction.md, 04-type.md, 06-color.md, 09-motion.md, 12-design-system.md, 15-sound.md; FRONTEND_TECH_STACK.md §2.1, §3.4; Base UI 1.9 Button, Menu and `useRender`; CLAUDE.md §4–§6
unknowns: none; the menu's radius and spacing are 05-layout.md's (§4)
grounding: WCAG 2.2 (1.4.3, 1.4.11, 2.4.7, 2.5.3, 2.5.8), HIG-PRINCIPLES

## Direction

The founders chose Reference A's button family as the target, to be matched as closely as possible in look, feel and behavior, with Eulen's specifications updated where they disagreed (D25). Eulen keeps its own identity where the instruction asked for no unnecessary change: its palette and focus color (06), its typefaces (04) and Lucide icons (FRONTEND_TECH_STACK §3.17). What comes from the reference is the drawing: the shape, proportions, borders, the flat fills with no shadow, the states, the press, the timings, the loading indicator and the animated content.

**The drawing style.** Flat, filled pills. No gradients, no inner highlights, no drop shadows on buttons: depth comes only from fill against ground and from the press. Corners are fully round (`999rem`) and, where the browser supports `corner-shape`, continuous (`superellipse(1.2)`), which softens the shoulder of the curve. Outline buttons have a 1 px hairline; every other variant has a transparent 1 px border so all variants have the same box.

## Members

| Component | Element | Use | Not for |
|---|---|---|---|
| `Button` | `<button>` (Base UI Button), `type="button"` by default | any single action: Save, Continue, Cancel; an action whose label or icon changes in place; short async work with the spinner | navigation (use `ButtonLink`) |
| `IconButton` | `<button>`, square, `label` required | a compact action with a well-known icon | an unfamiliar action (give it words) |
| `ButtonLink` | `<a>` (or the router's link through `render`) | navigation that should look like a button | actions |
| `ButtonGroup` + `ButtonGroupItem` | `<fieldset>` of outlined buttons | view switches, filters, toolbars; `selected` sets `aria-pressed` | unrelated actions |
| `SplitButton` + `SplitButtonAction` / `SplitButtonLink` + `SplitButtonMenu` + `SplitButtonMenuItem` | `<fieldset>`; a button (or link) and a Base UI Menu trigger | one default action with a few close alternatives (Export PDF; or Markdown, Word) | unrelated choices |
| `LinkButton` | `<a>` with `href` or `render`; `<button>` without | a quiet action in a sentence or a card | the primary action of a view |

## Anatomy and measurements

Sizes are in rem, so buttons grow with the reader's text size:

| Size | Height | Inline padding | Icon | Gap | Label, English | Label, Arabic |
|---|---|---|---|---|---|---|
| `xs` | 1.75 rem | 0.6875 rem | 0.8125 rem | 0.3125 rem | 0.8333 rem, +0.02em | 0.90625 rem |
| `sm` | 2 rem | 0.75 rem | 0.875 rem | 0.375 rem | 0.875 rem | 0.9375 rem |
| `md` (default) | 2.25 rem | 0.8125 rem | 1 rem | 0.5 rem | 0.9375 rem, −0.006em | 1 rem |
| `lg` | 3 rem | 1.5 rem | 1.125 rem | 0.625 rem | 1 rem, −0.011em | 1.0625 rem |

- Label weight 600 (SemiBold), line height 1. The labels are the control ladders of 04-type §2.4, from the 12 px floor (12 / 12.6 / 13.5 / 14.4 px in English, 13.05 / 13.5 / 14.4 / 15.3 px in Arabic at the default text size); Arabic is never tracked (CLAUDE.md §5).
- An icon beside the label takes 0.1875 rem off the padding on its side. Icon-only buttons are square.
- **Target:** every size answers to a 44 × 44 px hit area through an invisible extension (`::after`), so the drawn size stays the reference's while the target meets CLAUDE.md §4.2. Joined segments extend only vertically, so neighbors never overlap.
- `fullWidth` fills the container; `static` turns off the press scale (segments use it).
- `ButtonGroup` items share edges: only the outer corners are round, and neighbors overlap by one border. Items sit on the background; the selected item is filled.
- `SplitButton`: the arrow segment is 0.9 × the height wide. Filled segments are divided by an inset 1 px rule of the label color at 22%; outline segments share one border. The chevron turns 180° while the menu is open.
- **Menu:** the Dropdown's surface (`components/Dropdown.md`, `src/components/menu/`): 14rem wide (at most the viewport less 1.5 rem), 0.25 rem padding, 0.875 rem radius, the background with a hairline edge and `elevation.float` (06 §4, rule 7: one background). Rows: 44 px tall, 0.625 rem radius, 0.5 × 0.625 rem padding, 1 rem icon, 0.5 rem gap.
- `LinkButton`: 0.9375 / 0.875 / 0.8333 rem (1 / 0.9375 / 0.90625 rem in Arabic) for `md` / `sm` / `xs`, weight 400, underline 1 px at a 0.25 rem offset, on hover, always or never; 0.25 rem radius for the focus ring; its hit area reaches 44 px tall.

## Color

| Variant | Fill | Label | Border | Hover | Pressed |
|---|---|---|---|---|---|
| Primary | `color.text.primary` | `color.background` | — | fill + 12% white | fill + 15% black |
| Secondary | `color.fill` | `color.text.primary` | — | fill + 6% text | fill + 10% text |
| Outline | none | `color.text.primary` | `color.border.hairline` | `color.fill` | fill + 10% text |
| Ghost | none | `color.text.primary` | — | `color.fill` | fill + 10% text |
| Accent | `color.brand` (Royal Blue) | `color.brand.on` | — | light: + 15% black; dark: + 25% white | light: + 28% black; dark: + 10% white |
| Destructive | `color.status.failure.solid` | `color.status.failure.on-solid` | — | light: + 12% black; dark: + 15% white | light: + 22% black; dark: + 6% white |

Mixes are in OKLCH from the variant's own tokens, so they follow all four appearances. On the dark ground, Royal Blue and the failure solid are light fills under a dark label, so darkening them would pull the label under its floor; there, hover and press lighten instead (a deliberate departure from the reference, which darkens, because the contrast floor is a hard constraint).

**Disabled:** a fill halfway between `color.fill` and the background, the secondary text mixed 30% toward it; outline keeps its hairline, ghost stays clear. Disabled controls are exempt from contrast (WCAG 1.4.3) but stay legible. A loading button keeps its variant's colors.

**Contrast, label against fill (measured in the playground, 2026-11-30), default / hover / pressed:**

| Variant | Light | Dark | Light, more | Dark, more |
|---|---|---|---|---|
| Primary | 15.84 / 11.84 / 17.24 | 17.20 / 17.26 / 10.87 | 18.19 / 14.39 / 18.84 | 18.92 / 18.99 / 11.96 |
| Secondary | 14.16 / 12.41 / 11.37 | 14.94 / 12.96 / 11.67 | 15.63 / 13.48 / 12.24 | 16.84 / 14.94 / 13.65 |
| Outline, Ghost | 15.84 / 14.16 / 11.37 | 17.20 / 14.94 / 11.67 | 18.19 / 15.63 / 12.24 | 18.92 / 16.84 / 13.65 |
| Accent | 8.25 / 10.64 / 13.09 | 5.72 / 7.94 / 6.55 | 8.25 / 10.64 / 13.09 | 7.88 / 10.21 / 8.74 |
| Destructive | 5.76 / 7.46 / 9.16 | 7.37 / 8.57 / 7.86 | 9.04 / 10.90 / 12.74 | 11.84 / 12.87 / 12.23 |

Every value clears 4.5:1, and 7:1 with more contrast. **Focus:** a 2 px ring in `color.focus` (ink in light, Ivory in dark) with a 0.1875 rem offset; Link Button keeps a 2 px offset. `aria-invalid` turns the border and ring to the failure color. **Forced colors:** every button keeps a `ButtonText` border, disabled ones `GrayText`; the focus ring uses `Highlight`; Link Button uses `LinkText` and is always underlined; the menu's sliding highlight gives way to an outline.

## States

| State | Visual | Behavior |
|---|---|---|
| Default | fill, label, optional icons | — |
| Hover (pointer) | the hover color, over 300 ms | — |
| Focus-visible | the ring | keyboard only (`:focus-visible`) |
| Pressed | the pressed color, and the scale settles to 97% | released as soon as the pointer lifts |
| Expanded (menu open) | the hover color; the chevron turned | — |
| Loading | the spinner replaces the leading icon (and the trailing icon goes); `loadingLabel` replaces the label | `aria-busy`, focus kept, further presses ignored (Base UI `focusableWhenDisabled`); the name becomes the loading label |
| Selected (group item) | filled with `color.fill` | `aria-pressed="true"` |
| Disabled | the disabled colors, `not-allowed` cursor | native `disabled`; `focusableWhenDisabled` keeps it focusable with `aria-disabled` |
| Invalid | failure border | `aria-invalid` from the form |

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Color (hover, press, focus) | background, border and label color over 300 ms, ease-out | instant |
| Press | scale to 0.97 over 150 ms, ease-out; back the same way on release | color only |
| Content change | the previous content stays as an inert copy and fades out while the new content fades in. Text: slides 4 px (old up, new from below) with a 2 px cross-blur over 150 ms (quadratic in-out); 180 ms on the resize curve when the width also changes. Icons: scale from 0.25 with a 2 px cross-blur over 250 ms. The width eases to fit over 240 ms (quintic out), with the padding when an icon comes or goes; an icon that did not change travels with the edge. A change during a change continues from what is on screen. | instant swap |
| Spinner | the ring spinner (`src/components/spinner/`): a faint full ring with a rounded quarter arc, one turn every 800 ms, linear, at the icon's size | the ring held still |
| Chevron | turns 180° over 200 ms, strong ease-out | instant |
| Menu | in: from 95% scale, 2 px blur and transparent over 150 ms (`cubic-bezier(0.2, 0, 0, 1)`), from its trigger; out: down 0.25 rem with a 1 px blur over 100 ms | the surface fades in and out on opacity alone (`motion.reduced-fade`, 150 ms, 09-motion.md §5); nothing travels, scales or blurs; the highlight and checks change at once (`Dropdown.md` §Motion) |
| Menu highlight | slides between rows over 240 ms (quartic out); the first highlight fades in over 120 ms where it is; leaving the rows fades it out where it was | each row paints its own highlight |
| Link color | 150 ms, `cubic-bezier(0.2, 0, 0, 1)` | instant |

Content changes run on Motion (FRONTEND_TECH_STACK §2.1 rule 2); everything else is CSS transitions and keyframes. Each animation's first frame is drawn before the browser paints, so the new layout never flashes for a frame. Motion is reduced by the device setting or Eulen's own (`<html data-reduce-motion>`, D10), live, and per button with `reduceMotion`.

## Sound

Every press is heard, by its job (15-sound.md §4), in Eulen's `bubble` material:

| Member | Cue |
|---|---|
| `Button`, `IconButton`, `SplitButtonAction` | `tap`: normal for primary, accent and destructive; subtle for secondary, outline, ghost and any icon-only button |
| `ButtonLink`, `SplitButtonLink` | `navigate`, with the same emphasis rule |
| `LinkButton` | `navigate` (link) or `tap` (action), subtle |
| `ButtonGroupItem` with `selected` | `toggle`, subtle, going back when it turns off; it outranks the press |
| `SplitButtonMenu` | `select` when the menu opens, `close`, subtle, when it closes |
| `SplitButtonMenuItem` | `select`; it outranks the menu's close |

The cue carries how the press was made (mouse, touch, pen or keyboard), so touch sounds softer and keyboard shorter. A handler that calls `event.preventDefault()` plays its own cue instead of the press. A disabled or loading button plays nothing, because it does not respond.

## Accessibility contract

- Native elements: `<button>` and `<a>`, with Base UI's keyboard and focus behavior; groups are `<fieldset>`s named with `aria-label`.
- The accessible name is the visible label (WCAG 2.5.3), or the loading label while loading; icons and the spinner are `aria-hidden`; the outgoing copy during a content change is `aria-hidden` and `inert`, with its ids removed.
- `IconButton` and icon-only group items require a name in their types. A disabled `LinkButton` link keeps the link role, loses its address and its tab stop.
- The split button's arrow is named ("More export options"); the menu opens on hover after 80 ms, on click, Enter, Space or the arrow keys, and closes 120 ms after the pointer leaves, on Escape (focus returns to the arrow) or on a choice. It is non-modal, so the page keeps scrolling.
- Targets: 44 × 44 px for every button and segment, 44 px tall menu rows and link buttons.
- Directional icons (arrows, chevrons along the line) mirror in RTL with `.eulen-icon-directional`; everything else does not.

## Tests

`Button.test.tsx` and `ButtonGroup.test.tsx` (Vitest): elements, defaults, form submission, icons, loading (name, focus, ignored presses), disabled and focusable-disabled, names, reduced motion, the content-change copy, IconButton, ButtonLink and `render`, group pressed state, the split button by pointer and keyboard, Link Button as link, action and disabled link. `e2e/buttons.spec.ts` (Playwright, Chromium, Firefox and WebKit): drawn sizes, colors and radius; 44 px targets; the press and its reduced form; loading by keyboard; frame-by-frame width easing; the menu by hover and keyboard with its toast; group state; RTL mirroring; the cue each member asks for (`button.sound.test.tsx`); and axe (WCAG 2.2 AA) over the whole playground in English and Arabic. The Toast and appearance specs scan the playground in all four appearances.

## Owner and version introduced

Introduced on 2026-11-30; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
