status: proposed for founder review on 2026-11-22. The palette is the founders' (Ink Blue, Royal Blue, Amber Gold on White, Ivory, Stone); the founders delegated the choice of combination to design judgment. Roles, derived values and variants below are that choice.
inputs: founder instruction of 2026-11-22, 02-direction.md, 12-design-system.md, 09-motion.md, 16-brand.md, CLAUDE.md §4.4, §6
unknowns: an in-app appearance setting (not specified; the product follows the device); outdoor and dim-room checks on real phones (need production screens)
grounding: HIG-COLOR, ASC-CONTRAST, ASC-DIFFERENTIATE, WCAG 1.4.3, 1.4.6, 1.4.11

# Eulen — Color

## 1. Strategy

Every color has one job (`12-design-system.md` L6). The three founder colors are used exactly as given; every other value is derived on their hues in OKLCH and checked in four appearances.

| Color | Job | Never |
|---|---|---|
| **Ink Blue** `#142B4A` | Text, primary actions, icons, the focus ring. In dark mode it becomes the floating surface. | — |
| **Royal Blue** `#0035D0` | Evidence: citation markers, source chips, the rule beside a quoted passage, the PDF viewer's quoted-passage highlight. | Links in running text (those are Ink, underlined), buttons, decoration. |
| **Amber Gold** `#FEBC2E` | Eulen itself: the mascot, the app icon, and the working light (D8). | Text, status, buttons. As a mark on a light ground it always has Ink behind it (`16-brand.md`). |
| **Ivory** `#FAF9F7` | The page. | — |
| **White** `#FFFFFF` | Floating surfaces: composer, menus, sheets, toasts. | — |
| **Stone** `#E2DFDA` | Fills (selected rows, chips) and hairline rules. | Control borders (too faint, 1.26:1 on Ivory). |

Status colors (success, failure) are derived, separate from all three founder hues, and always backed by a glyph and words.

## 2. Tokens

Founder values are shown as plain hex; derived values also show their OKLCH source. All values are inside sRGB. `color.working` is Amber Gold `#FEBC2E` in every appearance (§5).

| Token | Light | Dark | Light, more contrast | Dark, more contrast |
|---|---|---|---|---|
| `color.surface.page` | `#FAF9F7` | `#0A1729` (oklch 0.205 0.04 256) | `#FFFFFF` | `#040B18` (oklch 0.15 0.03 256) |
| `color.surface.floating` | `#FFFFFF` | `#142B4A` | `#FFFFFF` | `#142B4A` |
| `color.surface.fill` | `#E2DFDA` | `#273B57` (oklch 0.35 0.055 256) | `#E2DFDA` | `#223651` (oklch 0.33 0.055 256) |
| `color.border.hairline` | `#E2DFDA` | `#304157` (oklch 0.37 0.045 256) | `#7E8792` (oklch 0.62 0.02 256) | `#6B7C92` (oklch 0.58 0.04 256) |
| `color.border.control` | `#667383` (oklch 0.55 0.03 256) | `#77889F` (oklch 0.62 0.04 256) | `#3B495B` (oklch 0.4 0.035 256) | `#ABB9CB` (oklch 0.78 0.03 256) |
| `color.text.primary` | `#142B4A` | `#FAF9F7` | `#142B4A` | `#FFFFFF` |
| `color.text.secondary` | `#4E5C6F` (oklch 0.47 0.035 256) | `#B4BFCE` (oklch 0.8 0.025 256) | `#324155` (oklch 0.37 0.04 256) | `#D9DEE6` (oklch 0.9 0.012 256) |
| `color.action.primary` | `#142B4A` | `#FAF9F7` | `#142B4A` | `#FFFFFF` |
| `color.action.on-primary` | `#FFFFFF` | `#142B4A` | `#FFFFFF` | `#142B4A` |
| `color.focus` | `#142B4A` | `#FAF9F7` | `#142B4A` | `#FFFFFF` |
| `color.evidence` | `#0035D0` | `#97B7F8` (oklch 0.78 0.1 264) | `#0035D0` | `#B8CEF9` (oklch 0.85 0.065 264) |
| `color.evidence.wash` | `#E7EFFE` (oklch 0.95 0.022 264) | `#21345C` (oklch 0.33 0.075 264) | `#E2ECFF` (oklch 0.94 0.028 264) | `#1B2C51` (oklch 0.3 0.07 264) |
| `color.brand` | `#FEBC2E` | `#FEBC2E` | `#FEBC2E` | `#FEBC2E` |
| `color.brand.on` | `#142B4A` | `#142B4A` | `#142B4A` | `#142B4A` |
| `color.status.success` | `#267543` (oklch 0.5 0.11 152) | `#72CF8E` (oklch 0.78 0.13 152) | `#135C30` (oklch 0.42 0.1 152) | `#99E6AD` (oklch 0.86 0.11 152) |
| `color.status.failure` | `#BA2B28` (oklch 0.52 0.18 27) | `#FA887D` (oklch 0.75 0.14 27) | `#971B1A` (oklch 0.44 0.16 27) | `#F8B8B0` (oklch 0.84 0.075 27) |
| `color.status.on` | `#FFFFFF` | `#0A1729` (oklch 0.205 0.04 256) | `#FFFFFF` | `#040B18` (oklch 0.15 0.03 256) |


| Pairing | Floor | Light | Dark | Light, more | Dark, more |
|---|---|---|---|---|---|
| Primary text on page | 4.5 (7 in more contrast) | 13.54 | 17.10 | 14.25 | 19.70 |
| Primary text on surface | 4.5 (7 in more contrast) | 14.25 | 13.54 | 14.25 | 14.25 |
| Primary text on fill | 4.5 (7 in more contrast) | 10.72 | 10.79 | 10.72 | 12.25 |
| Secondary text on page | 4.5 (7 in more contrast) | 6.47 | 9.67 | 10.38 | 14.58 |
| Secondary text on surface | 4.5 (7 in more contrast) | 6.81 | 7.65 | 10.38 | 10.54 |
| Secondary text on fill | 4.5 (7 in more contrast) | 5.12 | 6.10 | 7.81 | 9.06 |
| Evidence marker on page | 4.5 (7 in more contrast) | 8.25 | 8.95 | 8.68 | 12.41 |
| Evidence marker on surface | 4.5 (7 in more contrast) | 8.68 | 7.09 | 8.68 | 8.98 |
| Text on quoted-passage wash | 4.5 (7 in more contrast) | 12.33 | 11.67 | 11.99 | 13.76 |
| Primary button label | 4.5 (7 in more contrast) | 14.25 | 13.54 | 14.25 | 14.25 |
| Ink on amber | 4.5 (7 in more contrast) | 8.44 | 8.44 | 8.44 | 8.44 |
| Label on success fill | 4.5 (7 in more contrast) | 5.66 | 9.45 | 8.07 | 13.39 |
| Label on failure fill | 4.5 (7 in more contrast) | 6.06 | 7.61 | 8.44 | 11.70 |
| Success glyph on page | 3 | 5.38 | 9.45 | 8.07 | 13.39 |
| Success glyph on surface | 3 | 5.66 | 7.48 | 8.07 | 9.68 |
| Failure glyph on page | 3 | 5.76 | 7.61 | 8.44 | 11.70 |
| Failure glyph on surface | 3 | 6.06 | 6.03 | 8.44 | 8.46 |
| Control border on page | 3 | 4.59 | 4.97 | 9.17 | 9.88 |
| Control border on surface | 3 | 4.83 | 3.94 | 9.17 | 7.15 |
| Control border on fill | 3 | 3.64 | 3.14 | 6.90 | 6.14 |
| Focus ring on page | 3 | 13.54 | 17.10 | 14.25 | 19.70 |
| Focus ring on surface | 3 | 14.25 | 13.54 | 14.25 | 14.25 |
| Evidence rule on its wash | 3 | 7.51 | 6.11 | 7.30 | 8.67 |

Lowest ratio relative to its floor: 1.05× (every pairing passes).

The table above is generated from the computation that also feeds the review board; it covers 23 pairings in each of four appearances, 92 in all.

## 3. Why these combinations (founder palette, every permutation)

Contrast of each founder color on each founder ground. Text needs 4.5:1, graphics and control boundaries 3:1.

| Color on ground | White | Ivory | Stone | Ink Blue | Royal Blue | Amber Gold |
|---|---|---|---|---|---|---|
| Ink Blue | 14.25 | 13.54 | 10.72 | — | 1.64 | 8.44 |
| Royal Blue | 8.68 | 8.25 | 6.53 | 1.64 | — | 5.14 |
| Amber Gold | 1.69 | 1.60 | 1.27 | 8.44 | 5.14 | — |
| White | — | 1.05 | 1.33 | 14.25 | 8.68 | 1.69 |
| Ivory | 1.05 | — | 1.26 | 13.54 | 8.25 | 1.60 |

What follows from it:

- **Ink on the three grounds** is AAA everywhere, so Ink carries text and the primary action.
- **Royal Blue on the three grounds** is AA or better (6.53–8.68), so it can mark evidence inside running text. Its saturation separates it from Ink even though both are blue (Ink reads as near-black).
- **Amber fails on every light ground** (1.27–1.69). It works only with Ink: Ink on Amber and Amber on Ink are both 8.44. Hence its rule above.
- **Royal with Amber** passes (5.14) but the two compete for attention, so they never touch.
- **Ink and Royal** never sit on each other (1.64).
- **Ivory as page, White as floating surface** gives a quiet two-level hierarchy (1.05) that needs a hairline or shadow at the edge, which floating layers have anyway (`02-direction.md` §6, item 3).
- **Stone as page** was tried and rejected: it darkens the whole product and leaves secondary text only 5.12:1.

## 4. Dark mode

**Posture:** support both appearances. The document declares `color-scheme: light dark` in its markup and CSS, every token has a dark value, and nothing is left to the browser's automatic dark mode.

**Ink navy, not warm dark.** The direction's seed was a warm, brown-black dark mode. With the founders' palette, dark mode is built on Ink Blue instead: the page is a deeper navy (`#0A1729`), floating surfaces are Ink Blue itself, and text is Ivory. Ink Blue keeps a role in both appearances, and Amber reads as light against it. A warm dark ground was compared on the board and dropped: Ink Blue had no place in it, and Royal Blue sat uneasily on brown-black.

## 5. Rules

1. **Evidence is Royal Blue and a shape.** Citation markers are numbered boxes; quoted passages have a rule at inline-start. Evidence passes the grayscale test without its color.
2. **Status is never color alone.** Success has a check, failure a cross, and both have words.
3. **Amber's meaning is Eulen itself.** It is the mascot's color and the working light's color. The working light is supplementary: the run's progress text and status badge carry the state, so its contrast is not relied on (WCAG 1.4.11 applies to the badge and text, which pass).
4. **Focus** is a 2 px ring in `color.focus` with a 2 px offset in the surface color, so it shows on the Ink primary button too.
5. **Increased contrast** (`prefers-contrast: more`) switches to the "more contrast" columns: text floors rise to 7:1, hairlines become visible rules, and control borders darken. The founder colors themselves already exceed 7:1 where they carry text, so they do not change.
6. **Forced colors:** components keep their borders and shapes and use system colors; evidence markers keep their numbered box in `LinkText`; the mark uses `CanvasText` with `Canvas` eyes (`16-brand.md`).
7. **sRGB only.** No wide-gamut variants: the founder colors are sRGB values, and the derived ones were kept inside sRGB so their OKLCH sources and hex values agree.
8. **No raw color literals** in components; everything goes through these tokens (`12-design-system.md` §6).

## 6. Changes to the direction (recorded in `02-direction.md`)

- "One chromatic accent meaning evidence" becomes **two chromatic colors, each with one meaning**: Royal Blue for evidence, Amber Gold for Eulen itself.
- "A warm (not blue-black) dark mode" becomes **an Ink navy dark mode**, for the reason in §4.

## 7. Verification

- **Verified:** the 92 pairings above, computed from the token values (WCAG 2 relative luminance); every founder-color permutation in §3; the palette rendered on the review board in Chromium in dark appearance on 2026-11-22.
- **Not yet verified:** light appearance and forced colors on rendered product screens, WebKit and Firefox rendering, and the outdoor and dim-room check. These run in the `visual-qa` matrix when production screens exist.
