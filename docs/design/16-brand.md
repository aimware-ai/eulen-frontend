status: the identity rules are founder decisions of 2026-11-22 (the mascot is the logo, no wordmark; the name's Arabic form; trademark cleared). The four mark concepts below are proposed for founder selection; concept 1 is recommended.
inputs: founder instruction of 2026-11-22, `eulen-assets/Eulen-Character.svg` (copied unchanged to `brand/source/eulen-character.svg`), 06-color.md, 02-direction.md, eulen-backend/EULEN_VOICE.md, eulen-backend/EULEN_UX_BLUEPRINT.md §1.4
unknowns: which concept the founders choose; raster icon sets (PNG sizes, maskable variants), produced from the chosen SVG when the app is scaffolded
grounding: HIG-PRINCIPLES, HIG-COLOR, WCAG 1.4.11

# Eulen — Brand: name and mark

## 1. Name

- The product is **Eulen**, written in Latin script in English **and** in Arabic interfaces (founder decision, 2026-11-22). Inside Arabic text it is wrapped in `<bdi>` so it keeps its own direction.
- Where Arabic script is required and Latin cannot be used, the name is **أويلن**, pronounced "OY-len".
- The backend's Arabic copy never names the product today, so nothing there changes.
- Trademark rights are cleared and verified by the founders in the country of origin; no further search is part of this work.

## 2. The mark is the mascot

Eulen's identity is its mascot, the founders' character in `brand/source/eulen-character.svg`. **There is no wordmark and no text logo.** Where a name is needed (the page title, an accessible name), it is plain text, never a styled lockup.

The mascot is the face of Eulen, which the backend's voice guide makes a character by design (first person, a stable personality). It is not a companion feature: it does not react to streaks, plead, sulk or celebrate, because Eulen is "not a companion/entertainment product" (`EULEN_UX_BLUEPRINT.md` §1.4).

**Geometry, measured from the source:** a 522 × 589 silhouette with two eye-shaped openings (the eyes are holes in the body, so a one-color knockout is built in). Each eye is 13.1% of the mark's width. At 16 px tall the eyes would be 1.9 × 2.7 px with a 1.6 px gap, so sizes of 24 px and below use the small version: eyes scaled by 1.3 about their own centres and moved 6 units apart. The silhouette itself is never changed.

## 3. Concepts (founder choice)

All four use the source silhouette unchanged. Rendered on the review board with sizes from 16 to 48 px.

| # | Concept | Light grounds | Dark grounds | Assessment |
|---|---|---|---|---|
| 1 | **Ink & Amber** (recommended) | Ink body, Amber eyes | Amber body, Ink eyes | Amber appears in both appearances and always sits on Ink, so it never fails contrast: Ink on Ivory 13.54:1, Amber on the dark page 10.66:1, Amber eyes on Ink 8.44:1. |
| 2 | Ink silhouette | Ink body, open eyes | as concept 1 | The quietest. Amber disappears from light mode, so the brand color is seen only in dark mode and the app icon. |
| 3 | Amber tile | the app icon everywhere | the app icon everywhere | One lockup, but a box around a soft shape, and heavier in the interface. |
| 4 | Source colors | orange body, black eyes | the same | For reference. Orange is not in the adopted palette; it sits 10° of hue from the failure red (one meaning per color); coral on a pale ground is the look-alike the direction refuses; 3.02:1 on Ivory clears the 3:1 floor by a hair. |

**Recommendation: concept 1.** It keeps the character's own colors (Amber body, Ink eyes) wherever the ground is dark, including the app icon, and inverts them on light grounds so Amber is still present without failing contrast.

## 4. Usage (concept 1; adjusted to the chosen concept)

| Context | Treatment |
|---|---|
| Light ground (Ivory, White, Stone) | Ink body, Amber eyes |
| Dark ground (dark page, Ink Blue) | Amber body, Ink eyes |
| App icon | Ink Blue tile, Amber body, Ink eyes; the mark is 62% of the tile's height, optically centred. Full-bleed and maskable variants come from the same SVG. |
| Browser tab | The small version: Ink & Amber on light browser chrome, Amber & Ink on dark (the SVG favicon follows the reader's appearance). |
| One color (print, emboss, single-ink) | The knockout: body in one color, eyes open |
| Forced colors | Body `CanvasText`, eyes `Canvas` |

**Minimum size:** 16 px tall. The small version is used at 28 px and below, the standard version above. **Clear space:** one eye's height on every side.

**Never:** add a wordmark or lettering; recolor outside the palette; put the Amber body directly on a light ground; add outlines, shadows, gradients or textures; distort, rotate or crop the mark; place it on a busy photograph; **mirror it in right-to-left layouts** (it is a logo, `CLAUDE.md` §5; its gaze stays to the right in both languages); animate it (any future animation is a `09-motion.md` expressive-budget decision).

**Accessibility:** as a home link or logo, the mark has the accessible name "Eulen"; anywhere it repeats a visible name or decorates, it is hidden from assistive technology. It is a graphic, so it needs 3:1 against its ground (WCAG 1.4.11), which every treatment above meets.

## 5. Files

| File | What it is |
|---|---|
| `brand/source/eulen-character.svg` | The founders' source, unchanged (from `eulen-assets`; the `.ai`, PNG and WebP originals stay there) |
| `brand/concepts/ink-amber.svg`, `ink-amber-small.svg` | Concept 1, standard and small; each follows light and dark appearance and forced colors |
| `brand/concepts/ink-silhouette.svg`, `ink-silhouette-small.svg` | Concept 2, standard and small |
| `brand/concepts/app-icon.svg` | The app icon, which is also concept 3 |
| `brand/concepts/source-orange.svg` | Concept 4, the source colors |
| `brand/concepts/one-color.svg` | The knockout in `currentColor` |

Once a concept is chosen, its files become the masters in `brand/`, the other concepts are deleted, and the raster sets are produced from the master when the app is scaffolded.

## 6. Verification

- **Verified:** contrast of every treatment (computed, `06-color.md`); every concept, size and check rendered on the review board in Chromium on 2026-11-22, including 16 px legibility, grayscale and forced-color simulations.
- **Not yet verified:** the favicon in real browser chrome across Chromium, WebKit and Firefox, and the app icon under platform masks. Both need the raster sets.
