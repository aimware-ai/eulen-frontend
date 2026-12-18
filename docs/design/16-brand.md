status: the identity rules are founder decisions of 2026-11-22 (the mascot is the logo; the name's Arabic form; trademark cleared; one brand color and one background). The mark's treatment below follows from the color choice in 06-color.md. Approved by the founders on 2026-11-22. Amended 2026-11-23 by founder decision: the mark's dark colors (`06-color.md` D18).
inputs: founder instructions of 2026-11-22, `eulen-assets/Eulen-Character.svg` (copied unchanged to `brand/source/eulen-character.svg`), 06-color.md, 02-direction.md, eulen-backend/EULEN_VOICE.md, eulen-backend/EULEN_UX_BLUEPRINT.md §1.4
unknowns: raster icon sets (PNG sizes, maskable variants), produced from the SVG masters when the app is scaffolded
grounding: HIG-PRINCIPLES, HIG-COLOR, WCAG 1.4.11

# Eulen — Brand: name and mark

## 1. Name

- The product is **Eulen**, written in Latin script in English **and** in Arabic interfaces (founder decision, 2026-11-22). Inside Arabic text it is wrapped in `<bdi>` so it keeps its own direction.
- Where Arabic script is required and Latin cannot be used, the name is **أويلن**, pronounced "OY-len".
- The backend's Arabic copy never names the product today, so nothing there changes.
- Trademark rights are cleared and verified by the founders in the country of origin; no further search is part of this work.

## 2. The mark is the mascot

Eulen's identity is its mascot, the founders' character in `brand/source/eulen-character.svg`. The mark stands alone everywhere but its link home in the workspace's rail and on the public pages, where the name stands beside it (§2.1). Elsewhere, where a name is needed (the page title, an accessible name), it is plain text.

The mascot is the face of Eulen, which the backend's voice guide makes a character by design (first person, a stable personality). It is not a companion feature: it does not react to streaks, plead, sulk or celebrate, because Eulen is "not a companion/entertainment product" (`EULEN_UX_BLUEPRINT.md` §1.4).

**Geometry:** the source's 522 × 589 silhouette with two openings for eyes; the eyes are holes in the body. Since 2026-12-16 (founder instruction) the eyes are the character's: upright capsules, 42 × 100 units with fully round ends, drawn ×1.12 about the centres of the source's eyes (47 × 112 units, 9% of the mark's width), so the mark and the character (`17-character.md` §2) are one face. At 16 px tall they would be 1.3 × 3 px, so sizes of 28 px and below use the small version, as the character's inline size does: eyes scaled by 1.3 about their own centres and moved 6 units apart. The silhouette itself is never changed; the founders' source drawing (`brand/source/eulen-character.svg`) keeps its original round eyes as the record of where the eyes sit.

### 2.1 The name beside the mark

In the workspace's rail and on the public pages (sign-in, sign-up, the link's check), the word **Eulen** stands beside the mark (founder decision, 2026-12-16): set in **Newsreader** Medium, an editorial serif with a newspaper's calm, 1.5 rem, in `color.text.primary`, 0.5 rem after the mark. **Its capitals are centred on the mark's middle** (founder instruction, 2026-12-17): the band from the cap height to the baseline, not the line box, is centred on the mark's height, so the letters stand level with the body and neither the top of the capitals nor the baseline lines up with an edge of the mark. The name's box is trimmed to that band (`text-box: trim-both cap alphabetic`, `brand.css`), so it holds at every text size and in every engine; an engine that cannot trim lowers the letters by 0.1 em, the same amount measured for Newsreader. The mark's box centre is also its visual centre: the centroid of its ink lies within 0.1 px of it at the rail's size, the ears' light points balancing the broad base, so no further optical offset is applied. Measured in Chromium, Firefox and WebKit on 2026-12-17 at the rail's size (a 25.2 px mark, the name at 21.6 px): untrimmed, the tops of the letters sat 1.4 to 2.2 px below the ears' tips and the baseline 16.8 to 17.6 px down the mark, by engine; trimmed, the baseline is 19.8 px down in all three, and the capitals' band is centred on the mark's middle, as at 200% text (`e2e/app-shell.spec.ts`). It is in Latin letters in both languages and is never translated or transliterated there; in Arabic it sits on the mark's far side as the layout mirrors, read left to right. It is part of the link home, whose accessible name already says Eulen, so it is not read a second time. Newsreader is the brand's typeface: beyond the name it sets only the line Eulen says under its character, in English (`04-type.md` §1).

## 3. Treatment

The mark is drawn in Eulen's one color, on its one background (`06-color.md`):

| Context | Treatment | Contrast |
|---|---|---|
| Light | Royal Blue `#0035D0`, eyes open so the background shows through | 8.25:1 on Ivory |
| Dark | The lighter Royal Blue `#4F90F5`, eyes open | 5.72:1 on the dark background |
| Dark, more contrast | Lighter still, `#869EFC`, eyes open | 7.88:1 on the dark more-contrast background |
| App icon | An Ivory mascot on a Royal Blue tile, its open eyes showing the tile; the mark is 62% of the tile's height, optically centred. Full-bleed and maskable variants come from the same SVG. | 8.25:1 |
| Browser tab | The small version, following the reader's appearance (Royal Blue on light browser chrome, the lighter blue on dark) | as above |
| One color (print, emboss, single ink) | The same open-eyed shape in any single color | — |
| Forced colors | `CanvasText` | system |
| Email | The app icon, 48 px, at the top of every email Eulen sends (account and notification emails), embedded in the message rather than loaded from a server (`components/AuthEmail.md`) | 8.25:1 |

The source's orange is not used: it is not one of the founders' colors, it sits next to the failure red, and coral on a pale ground is the Claude look-alike the direction refuses (`02-direction.md` §7, item 4).

**Minimum size:** 16 px tall. The small version is used at 28 px and below, the standard version above. **Clear space:** one eye's height on every side.

**Never:** add lettering other than the name as §2.1 sets it; use any color but Royal Blue (or the one-color and forced-color forms); add outlines, shadows, gradients or textures; distort, rotate or crop the mark; place it on a busy photograph; **mirror it in right-to-left layouts** (it is a logo, `CLAUDE.md` §5; its gaze stays to the right in both languages); animate it. These rules are the mark's, wherever it stands as the logo (the rail, the tab, the icons, emails).

**The character.** The same silhouette, flat, with eyes that look and with motion, is Eulen's character (`17-character.md`): it appears where there is nothing to read yet or beside what Eulen is doing, never as the logo. Its eyes and motion are its own (`17-character.md` §2–§5); it is never mirrored either, and keeps the mark's rules on color, shape and demographic neutrality.

**Accessibility:** as a home link or logo, the mark has the accessible name "Eulen"; anywhere it repeats a visible name or decorates, it is hidden from assistive technology. It is a graphic, so it needs 3:1 against its ground (WCAG 1.4.11), which every treatment above meets.

## 4. Files

| File | What it is |
|---|---|
| `brand/source/eulen-character.svg` | The founders' source, unchanged (from `eulen-assets`; the `.ai`, PNG and WebP originals stay there) |
| `brand/eulen-mark.svg` | The mark; follows light and dark appearance, more contrast where the context reports it, and forced colors |
| `brand/eulen-mark-small.svg` | The small version, for 28 px and below and the browser tab |
| `brand/eulen-app-icon.svg` | The app icon |
| `brand/eulen-mark-one-color.svg` | The open-eyed shape in `currentColor`, for single-color use inline |
| `public/favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-*.png`, `manifest.webmanifest` | The browser and app icons (§6), made from the masters by `build-tools/icons.ts` (`pnpm icons`) |

## 5. Verification

- **Verified:** contrast of every treatment (computed, `06-color.md`); the mark, its sizes from 16 to 48 px, the app icon, the browser tab, grayscale and forced-color simulations rendered on the review board in Chromium on 2026-11-22; the mark and the small version re-rendered in light, dark and dark with more contrast with the new dark colors in Chromium on 2026-11-23.
- **Verified on 2026-12-14** (§6): the icon files rendered in Chromium on light and dark grounds, the tab icon in both color schemes, the maskable icons under a circular mask; every linked icon served, by type, in Chromium, Firefox and WebKit (`e2e/app-shell.spec.ts`).
- **Not yet verified:** the tab in the browsers' own chrome (Playwright draws no tab strip), and the app icon under iOS's and Android's own masks on a device.

## 6. The favicon and the app's icons

**Decided by the founders on 2026-12-14** (`12-design-system.md` D37), as recommended; it closes the deferral recorded on 2026-12-02. Made by `build-tools/icons.ts` (`pnpm icons`) into `public/`, linked from `index.html`:

| File | What it shows | Where it is used |
|---|---|---|
| `favicon.svg` | the small mark on a clear ground: Royal Blue `#0035D0` on light chrome, `#4F90F5` on dark (`#869EFC` with more contrast), by its own `prefers-color-scheme` rules; it is `brand/eulen-mark-small.svg` itself | the tab, in every browser that takes an SVG icon |
| `favicon.ico` (16, 32, 48 px) | the app icon, an Ivory mascot on a rounded Royal Blue tile, the small mark at 16 and 32 px | browsers without SVG icons, and those that ask for `/favicon.ico` on their own; linked with `sizes="32x32"` so the others keep the SVG |
| `apple-touch-icon.png` (180 px) | the app icon, full-bleed: iOS rounds the corners itself and fills transparency with black | the home screen on iOS and iPadOS |
| `icon-192.png`, `icon-512.png` | the app icon on its rounded tile | `manifest.webmanifest`, `purpose: any` |
| `icon-maskable-192.png`, `icon-maskable-512.png` | the app icon, full-bleed, the mark at half the tile's height so it stays inside the circle every mask leaves | `manifest.webmanifest`, `purpose: maskable` |

The manifest names the app and lists its icons, and nothing else: how an installed app opens (`display`, colors) is not decided here. Every file that cannot follow the appearance is the app icon, because a mark alone in Royal Blue fails 3:1 on dark chrome (§3, Accessibility).
