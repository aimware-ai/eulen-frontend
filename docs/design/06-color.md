status: proposed for founder review on 2026-11-22. Founder decisions: one brand color and one background, chosen from their options; semantic colors for system states are used alongside them and are not limited by that choice; red for errors and destructive actions. The choices below (Royal Blue on Ivory, the semantic hues) and every derived value are design judgment.
inputs: founder instructions of 2026-11-22, 02-direction.md, 12-design-system.md, 09-motion.md, 16-brand.md, FRONTEND_TECH_STACK.md §3.17 (Lucide), CLAUDE.md §4.4, §6
unknowns: an in-app appearance setting (not specified; the product follows the device); outdoor and dim-room checks on real phones (need production screens)
grounding: HIG-COLOR, ASC-CONTRAST, ASC-DIFFERENTIATE, WCAG 1.4.1, 1.4.3, 1.4.6, 1.4.11

# Eulen — Color

Color has two layers with different jobs:

- **Brand colors** give Eulen its identity: **one brand color, Royal Blue**, on **one background, Ivory**.
- **Semantic colors** tell the student what the system is doing: success, warning, failure, information and work in progress. They are functional, used wherever a state needs showing, and never carry the brand.

Everything else is a **neutral**, a shade of Ivory's own warm tone (hue 85, chroma no more than 0.01), so it reads as grey rather than as a color: text, the primary button, the focus ring, fills, hairlines and control borders.

## 1. Brand

| Category | Choice | Job |
|---|---|---|
| **Brand color** | **Royal Blue** `#0035D0` | Eulen itself: the mascot, the app icon, evidence (citations, source chips, the rule and tint beside a quoted passage), and work in progress (the working light, D8). |
| **Background** | **Ivory** `#FAF9F7` | The page and everything that floats on it (composer, menus, sheets, toasts). A floating layer is set apart by a hairline edge and its shadow, never by a second background color. |

### 1.1 Why Royal Blue and Ivory

Each founder color on each founder background (text needs 4.5:1, graphics such as the mascot 3:1):

| Color | On White | On Ivory | On Stone | Verdict |
|---|---|---|---|---|
| Ink Blue `#142B4A` | 14.25 | 13.54 | 10.72 | **Not chosen.** So dark it reads as body text, so citations would lose their color. In dark mode it must turn a pale grey-blue that no longer looks like the brand. |
| **Royal Blue** `#0035D0` | 8.68 | **8.25** | 6.53 | **Chosen.** Strong on every background and unmistakably blue beside near-black text. A lighter tint of the same blue keeps the mascot and citations recognizable in dark mode. |
| Amber Gold `#FEBC2E` | 1.69 | 1.60 | 1.27 | **Not chosen as the brand color.** Fails on every background, so it could carry neither the mascot nor a citation. It serves instead as the warning solid (§2), where it always carries a dark label. |

| Background | Verdict |
|---|---|
| White `#FFFFFF` | Not chosen: crisp but clinical, and without the direction's paper warmth. |
| **Ivory** `#FAF9F7` | **Chosen:** the direction's warm paper tone, so subtle it still reads as white (1.05:1 against White). Royal Blue 8.25:1, body text 15.84:1. |
| Stone `#E2DFDA` | Not chosen: it darkens the whole product and lowers every ratio (Royal Blue 6.53:1). |

### 1.2 Brand and neutral tokens

Founder values are plain hex; derived values also show their OKLCH source. All values are inside sRGB. Royal Blue's dark-mode values are lighter tints of the same hue; Ivory is the text color in dark mode.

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
| Control border on the background | 3 | 3.75 | 4.22 | 7.41 | 9.28 |
| Control border on a fill | 3 | 3.35 | 3.67 | 6.37 | 8.26 |
| Focus ring on the background | 3 | 15.84 | 17.20 | 18.19 | 18.92 |
| Focus ring on a fill | 3 | 14.16 | 14.94 | 15.63 | 16.84 |
| Royal Blue rule on its tint | 3 | 7.51 | 6.31 | 7.30 | 8.96 |
| Mascot on the background | 3 | 8.25 | 8.34 | 8.25 | 12.54 |

Lowest ratio relative to its floor: 1.01× (every pairing passes).

## 2. Semantic colors

Each state has its own hue, spaced around the color wheel away from Royal Blue (hue 264): failure 27, warning 75, success 150, information 220. Each comes with a Lucide icon and words, so no state depends on color (WCAG 1.4.1).

| State | Means | Icon (Lucide) | Light foreground | Typical uses |
|---|---|---|---|---|
| **Success** | It worked | `circle-check` | `#2B7440` | Saved, uploaded, completed, the success toast |
| **Warning** | Look before you go on | `triangle-alert` | `#895709` | Approaching or reaching a usage limit, unsaved changes, partial results, a source that could not be read |
| **Failure** | It did not work, or it cannot be undone | `circle-x` | `#BA2B28` | Errors, failed requests, the failure toast, invalid fields, destructive actions (delete) |
| **Information** | Worth knowing, nothing is wrong | `info` | `#046F87` | Neutral notices, plan and reset details, tips |
| **Working** | Eulen is working on it | `loader-circle`, the working light | Royal Blue (`color.brand`) | Long, genuine work (deep research, Council); progress indicators |
| **Pending** | Waiting a moment | `loader-circle` | `color.text.secondary` | Short waits under the working threshold (`12-design-system.md` §2) |

Working uses the brand color because it is Eulen's own work in progress, the same meaning Royal Blue already has. Pending is neutral because a short wait needs no emphasis.

Each of success, warning, failure and information has four tokens: a **foreground** for icons and text, a **subtle** tint for the ground of banners and inline alerts, a **solid** fill for badges and destructive buttons, and the **label** that sits on the solid. The warning solid is the founders' Amber Gold, with a dark label.

| Token | Light | Dark | Light, more contrast | Dark, more contrast |
|---|---|---|---|---|
| `color.status.success` | `#2B7440` (oklch 0.5 0.11 150) | `#76CF8A` (oklch 0.78 0.13 150) | `#115126` (oklch 0.385 0.095 150) | `#9CE6AB` (oklch 0.86 0.11 150) |
| `color.status.success.subtle` | `#E3F6E6` (oklch 0.955 0.03 150) | `#1A321F` (oklch 0.29 0.045 150) | `#E1F5E4` (oklch 0.95 0.03 150) | `#152D1A` (oklch 0.27 0.045 150) |
| `color.status.success.solid` | `#2B7440` (oklch 0.5 0.11 150) | `#76CF8A` (oklch 0.78 0.13 150) | `#115126` (oklch 0.385 0.095 150) | `#9CE6AB` (oklch 0.86 0.11 150) |
| `color.status.success.on-solid` | `#FAF9F7` (= background) | `#171613` (= background) | `#FAF9F7` (= background) | `#0A0907` (= background) |
| `color.status.warning` | `#895709` (oklch 0.5 0.105 70) | `#F1BF5B` (oklch 0.83 0.13 82) | `#6E4108` (oklch 0.42 0.09 65) | `#F9D280` (oklch 0.88 0.11 85) |
| `color.status.warning.subtle` | `#FEEFCB` (oklch 0.955 0.05 88) | `#3B2B0D` (oklch 0.3 0.05 80) | `#FDEDC9` (oklch 0.95 0.05 88) | `#362607` (oklch 0.28 0.05 80) |
| `color.status.warning.solid` | `#FEBC2E` | `#FEBC2E` | `#FEBC2E` | `#FEBC2E` |
| `color.status.warning.on-solid` | `#1F1E1B` (= text) | `#171613` (= background) | `#110F0C` (= text) | `#0A0907` (= background) |
| `color.status.failure` | `#BA2B28` (oklch 0.52 0.18 27) | `#F6857A` (oklch 0.74 0.14 27) | `#8A1616` (oklch 0.41 0.15 27) | `#FBB7AF` (oklch 0.84 0.08 27) |
| `color.status.failure.subtle` | `#FEEBE9` (oklch 0.955 0.021 27) | `#47211D` (oklch 0.3 0.06 27) | `#FDE9E7` (oklch 0.95 0.022 27) | `#421C18` (oklch 0.28 0.06 27) |
| `color.status.failure.solid` | `#BA2B28` (oklch 0.52 0.18 27) | `#F6857A` (oklch 0.74 0.14 27) | `#8A1616` (oklch 0.41 0.15 27) | `#FBB7AF` (oklch 0.84 0.08 27) |
| `color.status.failure.on-solid` | `#FAF9F7` (= background) | `#171613` (= background) | `#FAF9F7` (= background) | `#0A0907` (= background) |
| `color.status.info` | `#046F87` (oklch 0.5 0.09 220) | `#71C5DF` (oklch 0.78 0.09 220) | `#0C4B5C` (oklch 0.385 0.065 220) | `#9DDCF1` (oklch 0.86 0.07 220) |
| `color.status.info.subtle` | `#E1F4FA` (oklch 0.955 0.022 220) | `#113039` (oklch 0.29 0.04 220) | `#DFF2F9` (oklch 0.95 0.022 220) | `#0B2B34` (oklch 0.27 0.04 220) |
| `color.status.info.solid` | `#046F87` (oklch 0.5 0.09 220) | `#71C5DF` (oklch 0.78 0.09 220) | `#0C4B5C` (oklch 0.385 0.065 220) | `#9DDCF1` (oklch 0.86 0.07 220) |
| `color.status.info.on-solid` | `#FAF9F7` (= background) | `#171613` (= background) | `#FAF9F7` (= background) | `#0A0907` (= background) |


| Status | Check | Floor | Light | Dark | Light, more | Dark, more |
|---|---|---|---|---|---|---|
| Success | icon and text on the background | 4.5 (7 in more contrast) | 5.43 | 9.53 | 8.95 | 13.57 |
| Success | icon and text on a fill | 4.5 (7 in more contrast) | 4.85 | 8.28 | 7.69 | 12.08 |
| Success | icon and text on its tint | 4.5 (7 in more contrast) | 5.06 | 7.28 | 8.25 | 10.07 |
| Success | primary text on its tint | 4.5 (7 in more contrast) | 14.76 | 13.13 | 16.75 | 14.03 |
| Success | secondary text on its tint | 4.5 (7 in more contrast) | 6.07 | 6.91 | 9.16 | 10.58 |
| Success | label on its solid fill | 4.5 (7 in more contrast) | 5.43 | 9.53 | 8.95 | 13.57 |
| Success | solid fill against the background | 3 | 5.43 | 9.53 | 8.95 | 13.57 |
| Warning | icon and text on the background | 4.5 (7 in more contrast) | 5.82 | 10.64 | 8.24 | 13.80 |
| Warning | icon and text on a fill | 4.5 (7 in more contrast) | 5.20 | 9.24 | 7.08 | 12.28 |
| Warning | icon and text on its tint | 4.5 (7 in more contrast) | 5.37 | 8.03 | 7.49 | 10.13 |
| Warning | primary text on its tint | 4.5 (7 in more contrast) | 14.62 | 12.98 | 16.52 | 13.89 |
| Warning | secondary text on its tint | 4.5 (7 in more contrast) | 6.02 | 6.83 | 9.04 | 10.47 |
| Warning | label on its solid fill | 4.5 (7 in more contrast) | 9.88 | 10.72 | 11.34 | 11.80 |
| Failure | icon and text on the background | 4.5 (7 in more contrast) | 5.76 | 7.37 | 9.04 | 11.84 |
| Failure | icon and text on a fill | 4.5 (7 in more contrast) | 5.15 | 6.40 | 7.77 | 10.54 |
| Failure | icon and text on its tint | 4.5 (7 in more contrast) | 5.28 | 5.69 | 8.15 | 8.86 |
| Failure | primary text on its tint | 4.5 (7 in more contrast) | 14.51 | 13.28 | 16.39 | 14.15 |
| Failure | secondary text on its tint | 4.5 (7 in more contrast) | 5.97 | 6.99 | 8.97 | 10.66 |
| Failure | label on its solid fill | 4.5 (7 in more contrast) | 5.76 | 7.37 | 9.04 | 11.84 |
| Failure | solid fill against the background | 3 | 5.76 | 7.37 | 9.04 | 11.84 |
| Information | icon and text on the background | 4.5 (7 in more contrast) | 5.50 | 9.27 | 9.17 | 13.21 |
| Information | icon and text on a fill | 4.5 (7 in more contrast) | 4.91 | 8.05 | 7.88 | 11.76 |
| Information | icon and text on its tint | 4.5 (7 in more contrast) | 5.10 | 7.14 | 8.36 | 9.89 |
| Information | primary text on its tint | 4.5 (7 in more contrast) | 14.70 | 13.26 | 16.59 | 14.16 |
| Information | secondary text on its tint | 4.5 (7 in more contrast) | 6.05 | 6.98 | 9.08 | 10.67 |
| Information | label on its solid fill | 4.5 (7 in more contrast) | 5.50 | 9.27 | 9.17 | 13.21 |
| Information | solid fill against the background | 3 | 5.50 | 9.27 | 9.17 | 13.21 |

Lowest ratio relative to its floor: 1.01× (every check passes). The warning solid (Amber Gold) is 1.60 / 10.72 / 1.60 / 11.80:1 against the background in the four appearances; it always carries its dark label and glyph, which hold the state.

## 3. Dark mode

**Posture:** support both appearances. The document declares `color-scheme: light dark` in its markup and CSS, every token has a dark value, and nothing is left to the browser's automatic dark mode.

The dark background is Ivory's dark counterpart, a near-neutral dark in the same warm tone (`#171613`), which keeps the direction's warm (not blue-black) dark mode. Ivory becomes the text, Royal Blue its lighter tint (`#8FB0F4`, 8.34:1), and each semantic color a lighter tint of its hue with a dark tint behind banners.

## 4. Rules

1. **Brand and semantic never swap jobs.** Royal Blue appears only where Eulen is (the mascot, the app icon, evidence, work in progress), never as a status. Semantic colors appear only where a state is shown, never as decoration or brand.
2. **Never color alone.** Every state shows its icon and words; evidence is a numbered marker or a rule as well as Royal Blue. Everything passes the grayscale test.
3. **The primary button is the text color** (near-black in light mode, Ivory in dark): plain and unmistakable, as the direction requires. **Destructive actions** use the failure solid with its label and a clear verb ("Delete").
4. **Limits are warnings, not failures.** Approaching or reaching a usage limit is shown in warning, never in red: it is not the student's mistake (`CLAUDE.md` §6, item 3, no alarm or guilt).
5. **Banners and inline alerts** use the subtle tint as their ground, the foreground for the icon and a rule at inline-start, and the primary text color for the message.
6. **Focus** is a 2 px ring in `color.focus` with a 2 px offset in the background color, so it shows on the primary and destructive buttons too.
7. **One background:** floating layers use `color.background` with `color.border.hairline` and their shadow. Fills (`color.fill`) are shades for selected rows, chips and the student's own messages, not a second background.
8. **Increased contrast** (`prefers-contrast: more`) switches to the "more contrast" columns: text floors rise to 7:1, hairlines become visible rules and borders darken.
9. **Forced colors:** components keep their borders, shapes and icons and use system colors; citation markers keep their numbered box in `LinkText`; the mark uses `CanvasText` (`16-brand.md`).
10. **sRGB only**, and no raw color literals in components; everything goes through these tokens (`12-design-system.md` §6).

## 5. Verification

- **Verified:** every pairing in the tables above, computed from the token values (WCAG 2 relative luminance): 56 brand and neutral checks and 108 semantic checks across four appearances, all passing; every founder color on every founder background (§1.1); the hue spacing between Royal Blue and each state (OKLab distance 0.196 or more) and between states (0.116 or more); the Lucide icon names, in lucide-static 1.77.0. The brand, the semantic examples and the mark were rendered on the review board in Chromium on 2026-11-22.
- **Not yet verified:** light appearance and forced colors on rendered product screens, WebKit and Firefox rendering, and the outdoor and dim-room check. These run in the `visual-qa` matrix when production screens exist.
