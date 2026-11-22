status: proposed for founder review on 2026-11-22. The founders asked for one primary color and one background, chosen from their options (Ink Blue, Royal Blue, Amber Gold; White, Ivory, Stone). The choice below, Royal Blue on Ivory, and every derived value are design judgment.
inputs: founder instructions of 2026-11-22, 02-direction.md, 12-design-system.md, 09-motion.md, 16-brand.md, CLAUDE.md §4.4, §6
unknowns: an in-app appearance setting (not specified; the product follows the device); outdoor and dim-room checks on real phones (need production screens)
grounding: HIG-COLOR, ASC-CONTRAST, ASC-DIFFERENTIATE, WCAG 1.4.3, 1.4.6, 1.4.11

# Eulen — Color

## 1. One color, one background

| Category | Choice | Job |
|---|---|---|
| **Color** | **Royal Blue** `#0035D0` | Eulen's one color: the mascot, the app icon, citations and source chips, the rule and tint beside a quoted passage, and the working light (D8). |
| **Background** | **Ivory** `#FAF9F7` | The one background, for the page and for everything that floats on it (composer, menus, sheets, toasts). A floating layer is set apart by a hairline edge and its shadow, never by a second background color. |

Everything else is a **neutral**: a shade of Ivory's own warm tone (hue 85, chroma no more than 0.01), so it reads as grey, not as another color. Text, the primary button, the focus ring, fills, hairlines and control borders are all neutrals.

**One functional exception:** a red for failure and destructive actions only, always with a cross and words. It is not part of the identity. People recognize errors by it, and `CLAUDE.md` §4.4 needs failures to be unmistakable. Success has no color of its own: it uses the text color with a check and words.

## 2. Why Royal Blue and Ivory

Each founder color on each founder background (text needs 4.5:1, graphics such as the mascot 3:1):

| Color | On White | On Ivory | On Stone | Verdict |
|---|---|---|---|---|
| Ink Blue `#142B4A` | 14.25 | 13.54 | 10.72 | **Not chosen.** So dark it reads as body text, so citations would lose their color. In dark mode it must turn a pale grey-blue that no longer looks like the brand. |
| **Royal Blue** `#0035D0` | 8.68 | **8.25** | 6.53 | **Chosen.** Strong on every background and unmistakably blue beside near-black text. A lighter tint of the same blue keeps the mascot and citations recognizable in dark mode. |
| Amber Gold `#FEBC2E` | 1.69 | 1.60 | 1.27 | **Not chosen.** Fails on every background, so it could carry neither the mascot nor a citation. |

| Background | Verdict |
|---|---|
| White `#FFFFFF` | Not chosen: crisp but clinical, and without the direction's paper warmth. |
| **Ivory** `#FAF9F7` | **Chosen:** the direction's warm paper tone, so subtle it still reads as white (1.05:1 against White). Royal Blue 8.25:1, body text 15.84:1. |
| Stone `#E2DFDA` | Not chosen: it darkens the whole product and lowers every ratio (Royal Blue 6.53:1). |

## 3. Tokens

Founder values are plain hex; derived values also show their OKLCH source. All values are inside sRGB. Royal Blue's dark-mode values are lighter tints of the same hue; Ivory is the text color in dark mode. `color.status.success` takes the `color.text.primary` values.

| Token | Light | Dark | Light, more contrast | Dark, more contrast |
|---|---|---|---|---|
| `color.background` | `#FAF9F7` | `#171613` (oklch 0.2 0.006 85) | `#FAF9F7` | `#0A0907` (oklch 0.14 0.005 85) |
| `color.fill` | `#EFECE8` (oklch 0.945 0.006 85) | `#242320` (oklch 0.255 0.006 85) | `#EAE8E3` (oklch 0.93 0.006 85) | `#1A1815` (oklch 0.21 0.006 85) |
| `color.border.hairline` | `#DEDCD8` (oklch 0.895 0.006 85) | `#302F2C` (oklch 0.305 0.006 85) | `#94928D` (oklch 0.66 0.008 85) | `#74716C` (oklch 0.55 0.008 85) |
| `color.border.control` | `#82807B` (oklch 0.6 0.008 85) | `#7C7A75` (oklch 0.58 0.008 85) | `#54524E` (oklch 0.44 0.008 85) | `#B3B1AB` (oklch 0.76 0.008 85) |
| `color.text.primary` | `#1F1E1B` (oklch 0.235 0.006 85) | `#FAF9F7` | `#110F0C` (oklch 0.17 0.006 85) | `#FAF9F7` |
| `color.text.secondary` | `#5D5A56` (oklch 0.47 0.008 85) | `#BAB7B2` (oklch 0.78 0.008 85) | `#423F3B` (oklch 0.37 0.008 85) | `#DCDAD6` (oklch 0.89 0.006 85) |
| `color.action.primary` | `#1F1E1B` (oklch 0.235 0.006 85) | `#FAF9F7` | `#110F0C` (oklch 0.17 0.006 85) | `#FAF9F7` |
| `color.action.on-primary` | `#FAF9F7` | `#171613` (oklch 0.2 0.006 85) | `#FAF9F7` | `#0A0907` (oklch 0.14 0.005 85) |
| `color.focus` | `#1F1E1B` (oklch 0.235 0.006 85) | `#FAF9F7` | `#110F0C` (oklch 0.17 0.006 85) | `#FAF9F7` |
| `color.brand` | `#0035D0` | `#8FB0F4` (oklch 0.76 0.105 264) | `#0035D0` | `#B8CEF9` (oklch 0.85 0.065 264) |
| `color.brand.wash` | `#E7EFFE` (oklch 0.95 0.022 264) | `#1E2D4C` (oklch 0.3 0.06 264) | `#E2ECFF` (oklch 0.94 0.028 264) | `#1C2A49` (oklch 0.29 0.06 264) |
| `color.status.failure` | `#BA2B28` (oklch 0.52 0.18 27) | `#F6857A` (oklch 0.74 0.14 27) | `#971B1A` (oklch 0.44 0.16 27) | `#FBB7AF` (oklch 0.84 0.08 27) |
| `color.status.on` | `#FAF9F7` | `#171613` (oklch 0.2 0.006 85) | `#FAF9F7` | `#0A0907` (oklch 0.14 0.005 85) |


| Pairing | Floor | Light | Dark | Light, more | Dark, more |
|---|---|---|---|---|---|
| Primary text on the background | 4.5 (7 in more contrast) | 15.84 | 17.20 | 18.19 | 18.92 |
| Primary text on a fill | 4.5 (7 in more contrast) | 14.16 | 14.94 | 15.63 | 16.84 |
| Secondary text on the background | 4.5 (7 in more contrast) | 6.52 | 9.05 | 9.95 | 14.26 |
| Secondary text on a fill | 4.5 (7 in more contrast) | 5.82 | 7.86 | 8.55 | 12.69 |
| Royal Blue citation marker on the background | 4.5 (7 in more contrast) | 8.25 | 8.34 | 8.25 | 12.54 |
| Royal Blue citation marker on a fill | 4.5 (7 in more contrast) | 7.37 | 7.25 | 7.09 | 11.16 |
| Text on the quoted-passage tint | 4.5 (7 in more contrast) | 14.43 | 13.00 | 16.11 | 13.51 |
| Primary button label | 4.5 (7 in more contrast) | 15.84 | 17.20 | 18.19 | 18.92 |
| Failure text on the background | 4.5 (7 in more contrast) | 5.76 | 7.37 | 8.02 | 11.84 |
| Label on a failure fill | 4.5 (7 in more contrast) | 5.76 | 7.37 | 8.02 | 11.84 |
| Control border on the background | 3 | 3.75 | 4.22 | 7.41 | 9.28 |
| Control border on a fill | 3 | 3.35 | 3.67 | 6.37 | 8.26 |
| Focus ring on the background | 3 | 15.84 | 17.20 | 18.19 | 18.92 |
| Focus ring on a fill | 3 | 14.16 | 14.94 | 15.63 | 16.84 |
| Royal Blue rule on its tint | 3 | 7.51 | 6.31 | 7.30 | 8.96 |
| Mascot on the background | 3 | 8.25 | 8.34 | 8.25 | 12.54 |

Lowest ratio relative to its floor: 1.01× (every pairing passes).

The tables are generated from the computation that also feeds the review board: 16 pairings in each of four appearances, 64 in all, plus the mascot checks in `16-brand.md`.

## 4. Dark mode

**Posture:** support both appearances. The document declares `color-scheme: light dark` in its markup and CSS, every token has a dark value, and nothing is left to the browser's automatic dark mode.

The dark background is Ivory's dark counterpart, a near-neutral dark in the same warm tone (`#171613`), which keeps the direction's warm, not blue-black, dark mode. Ivory becomes the text, and Royal Blue becomes its lighter tint (`#8FB0F4`, 8.34:1).

## 5. Rules

1. **Royal Blue appears only where Eulen is:** the mascot, the app icon, evidence (citations, source chips, quoted passages, source panels) and the working light. Not on buttons, links in running text (those are text-colored and underlined), icons or decoration.
2. **Evidence is Royal Blue and a shape.** Citation markers are numbered boxes; quoted passages have a rule at inline-start. Evidence passes the grayscale test without its color.
3. **The primary button is the text color** (near-black in light mode, Ivory in dark): plain and unmistakable, as the direction requires.
4. **Status is never color alone.** Success is a check and words in the text color; failure is a cross and words in the failure red.
5. **Focus** is a 2 px ring in `color.focus` with a 2 px offset in the background color, so it shows on the primary button too.
6. **One background:** floating layers use `color.background` with `color.border.hairline` and their shadow. Fills (`color.fill`) are shades for selected rows, chips and the student's own messages, not a second background.
7. **Increased contrast** (`prefers-contrast: more`) switches to the "more contrast" columns: text floors rise to 7:1, hairlines become visible rules and borders darken. Royal Blue already exceeds 7:1 on Ivory, so it does not change.
8. **Forced colors:** components keep their borders and shapes and use system colors; citation markers keep their numbered box in `LinkText`; the mark uses `CanvasText` (`16-brand.md`).
9. **sRGB only.** No wide-gamut variants: Royal Blue is an sRGB value, and the derived values were kept inside sRGB so their OKLCH sources and hex values agree.
10. **No raw color literals** in components; everything goes through these tokens (`12-design-system.md` §6).

## 6. Verification

- **Verified:** the 64 pairings above, computed from the token values (WCAG 2 relative luminance); every founder color on every founder background (§2); the palette, the product sample and the mark rendered on the review board in Chromium in dark appearance on 2026-11-22.
- **Not yet verified:** light appearance and forced colors on rendered product screens, WebKit and Firefox rendering, and the outdoor and dim-room check. These run in the `visual-qa` matrix when production screens exist.
