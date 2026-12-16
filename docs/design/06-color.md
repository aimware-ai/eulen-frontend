status: approved by the founders on 2026-11-22. Founder decisions: one brand color and one background, chosen from their options; semantic colors for system states are used alongside them and are not limited by that choice; red for errors and destructive actions. The choices below (Royal Blue on Ivory, the semantic hues) and every derived value are design judgment. Amended 2026-11-22 at the founders' instruction: chart and diagram colors (§5, D17), values by design judgment. Amended 2026-11-23 by founder decision: `color.brand`'s dark values (D18); every chart and diagram reaches a client as pictures the server drew, and a specification's own colors are left out of what is drawn (§5, D19). Amended 2026-12-03 by founder decision (D30): not every interface relies on pictures the backend draws; interface charts, such as the Bar Chart, are drawn by the client with the §5 tokens, which for them follow the more-contrast and forced-colors appearances too, while charts and diagrams inside answers stay the server's pictures (§5.7).
inputs: founder instructions of 2026-11-22, 02-direction.md, 12-design-system.md, 09-motion.md, 16-brand.md, FRONTEND_TECH_STACK.md §3.17 (Lucide), CLAUDE.md §4.4, §6; for §5, `eulen-backend` `eulen/services/diagrams.py` (the chart and diagram renderer) and the founders' chart requirements of 2026-11-22
unknowns: an in-app appearance setting (not specified; the product follows the device); outdoor and dim-room checks on real phones (need production screens)
grounding: HIG-COLOR, ASC-CONTRAST, ASC-DIFFERENTIATE, WCAG 1.4.1, 1.4.3, 1.4.6, 1.4.11

# Eulen — Color

Color has two layers with different jobs:

- **Brand colors** give Eulen its identity: **one brand color, Royal Blue**, on **one background, Ivory**.
- **Semantic colors** tell the student what the system is doing: success, warning, failure, information and work in progress. They are functional, used wherever a state needs showing, and never carry the brand.

Everything else is a **neutral**, a shade of Ivory's own warm tone (hue 85, chroma no more than 0.01), so it reads as grey rather than as a color: text, the primary button, the focus ring, fills, hairlines and control borders. Charts add six series colors of their own, led by Royal Blue; diagrams use the neutrals alone (§5).

## 1. Brand

| Category | Choice | Job |
|---|---|---|
| **Brand color** | **Royal Blue** `#0035D0` | Eulen itself: the mascot, the app icon, evidence (citations, source chips, the rule and tint beside a quoted passage), work in progress (the working light, D8), and the first series of a chart Eulen draws (§5.1). |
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

Founder values are plain hex; derived values also show their OKLCH source. All values are inside sRGB. Royal Blue's dark-mode values are lighter blues, lifted further for more contrast (founder values, 2026-11-23); Ivory is the text color in dark mode.

| Token | Light | Dark | Light, more contrast | Dark, more contrast |
|---|---|---|---|---|
| `color.background` | `#FAF9F7` | `#171613` (oklch 0.2 0.006 85) | `#FAF9F7` | `#0A0907` (oklch 0.14 0.005 85) |
| `color.fill` | `#EFECE8` (oklch 0.945 0.006 85) | `#242320` (oklch 0.255 0.006 85) | `#EAE8E3` (oklch 0.93 0.006 85) | `#1A1815` (oklch 0.21 0.006 85) |
| `color.rail` | `#F4F2EE` | `#211F1C` | `#F4F2EE` | `#141310` |
| `color.rail.fill` | `#E8E4DE` | `#302E2A` | `#DEDBD4` | `#262420` |
| `color.border.hairline` | `#DEDCD8` (oklch 0.895 0.006 85) | `#302F2C` (oklch 0.305 0.006 85) | `#94928D` (oklch 0.66 0.008 85) | `#74716C` (oklch 0.55 0.008 85) |
| `color.border.control` | `#82807B` (oklch 0.6 0.008 85) | `#7C7A75` (oklch 0.58 0.008 85) | `#54524E` (oklch 0.44 0.008 85) | `#B3B1AB` (oklch 0.76 0.008 85) |
| `color.text.primary` | `#1F1E1B` (oklch 0.235 0.006 85) | `#FAF9F7` | `#110F0C` (oklch 0.17 0.006 85) | `#FAF9F7` |
| `color.text.secondary` | `#5D5A56` (oklch 0.47 0.008 85) | `#BAB7B2` (oklch 0.78 0.008 85) | `#423F3B` (oklch 0.37 0.008 85) | `#DCDAD6` (oklch 0.89 0.006 85) |
| `color.action.primary` | `#1F1E1B` (oklch 0.235 0.006 85) | `#FAF9F7` | `#110F0C` (oklch 0.17 0.006 85) | `#FAF9F7` |
| `color.action.on-primary` | `#FAF9F7` | `#171613` (oklch 0.2 0.006 85) | `#FAF9F7` | `#0A0907` (oklch 0.14 0.005 85) |
| `color.focus` | `#1F1E1B` (oklch 0.235 0.006 85) | `#FAF9F7` | `#110F0C` (oklch 0.17 0.006 85) | `#FAF9F7` |
| `color.brand` | `#0035D0` | `#4F90F5` | `#0035D0` | `#869EFC` |
| `color.brand.on` | `#FAF9F7` | `#171613` | `#FAF9F7` | `#0A0907` |
| `color.brand.wash` | `#E7EFFE` (oklch 0.95 0.022 264) | `#1E2D4C` (oklch 0.3 0.06 264) | `#E2ECFF` (oklch 0.94 0.028 264) | `#1C2A49` (oklch 0.29 0.06 264) |


| Pairing | Floor | Light | Dark | Light, more | Dark, more |
|---|---|---|---|---|---|
| Primary text on the background | 4.5 (7 in more contrast) | 15.84 | 17.20 | 18.19 | 18.92 |
| Primary text on a fill | 4.5 (7 in more contrast) | 14.16 | 14.94 | 15.63 | 16.84 |
| Secondary text on the background | 4.5 (7 in more contrast) | 6.52 | 9.05 | 9.95 | 14.26 |
| Secondary text on a fill | 4.5 (7 in more contrast) | 5.82 | 7.86 | 8.55 | 12.69 |
| Royal Blue citation marker on the background | 4.5 (7 in more contrast) | 8.25 | 5.72 | 8.25 | 7.88 |
| Royal Blue citation marker on a fill | 4.5 (7 in more contrast) | 7.37 | 4.97 | 7.09 | 7.01 |
| Text on the quoted-passage tint | 4.5 (7 in more contrast) | 14.43 | 13.00 | 16.11 | 13.51 |
| Primary button label | 4.5 (7 in more contrast) | 15.84 | 17.20 | 18.19 | 18.92 |
| Control border on the background | 3 | 3.75 | 4.22 | 7.41 | 9.28 |
| Control border on a fill | 3 | 3.35 | 3.67 | 6.37 | 8.26 |
| Focus ring on the background | 3 | 15.84 | 17.20 | 18.19 | 18.92 |
| Focus ring on a fill | 3 | 14.16 | 14.94 | 15.63 | 16.84 |
| Royal Blue rule on its tint | 3 | 7.51 | 4.33 | 7.30 | 5.63 |
| Mascot and the working light on the background | 3 | 8.25 | 5.72 | 8.25 | 7.88 |

Lowest ratio relative to its floor: 1.00× (the citation marker on a fill in dark with more contrast, 7.01:1 against 7; every pairing passes). Royal Blue's dark values are 0.164 (dark) and 0.177 (dark, more contrast) from the information color, the nearest state, and 0.223 or more from every other (§6).

## 2. Semantic colors

Each state has its own hue, spaced around the color wheel away from Royal Blue (hue 264): failure 27, warning 75, success 150, information 220. Each comes with a Lucide icon and words, so no state depends on color (WCAG 1.4.1).

| State | Means | Icon (Lucide) | Light foreground | Typical uses |
|---|---|---|---|---|
| **Success** | It worked | `circle-check` | `#2B7440` | Saved, uploaded, completed, the success toast, a person online (`components/Avatar.md` §Presence) |
| **Warning** | Look before you go on | `triangle-alert` | `#895709` | Approaching or reaching a usage limit, unsaved changes, partial results, a source that could not be read, a person away |
| **Failure** | It did not work, or it cannot be undone | `circle-x` | `#BA2B28` | Errors, failed requests, the failure toast, invalid fields, destructive actions (delete), a person busy ("do not disturb") |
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

**Posture:** support both appearances. The document declares `color-scheme: light dark` in its markup and CSS, every token has a dark value, and nothing is left to the browser's automatic dark mode. A chart or diagram inside an answer is shown as the server's picture for the page's color scheme (§5.4); an interface chart the client draws takes the page's appearance through its tokens (§5.7).

The dark background is Ivory's dark counterpart, a near-neutral dark in the same warm tone (`#171613`), which keeps the direction's warm (not blue-black) dark mode. Ivory becomes the text, Royal Blue a lighter blue (`#4F90F5`, 5.72:1; `#869EFC`, 7.88:1, with more contrast), and each semantic color a lighter tint of its hue with a dark tint behind banners.

## 4. Rules

1. **Brand and semantic never swap jobs.** Royal Blue appears only where Eulen is (the mascot, the app icon, evidence, work in progress, the first series of a chart Eulen draws, the Accent button, for the one action that carries Eulen itself, with `color.brand.on` as its label (D25), and the Brand badge, for a label that stands for Eulen or its evidence, with the same label (`components/Badge.md`)), never as a status. Semantic colors appear only where a state is shown, never as decoration, brand or a chart's series (§5.6).
2. **Never color alone.** Every state shows its icon and words; evidence is a numbered marker or a rule as well as Royal Blue. Everything passes the grayscale test.
3. **The primary button is the text color** (near-black in light mode, Ivory in dark): plain and unmistakable, as the direction requires. **Destructive actions** use the failure solid with its label and a clear verb ("Delete").
4. **Limits are warnings, not failures.** Approaching or reaching a usage limit is shown in warning, never in red: it is not the student's mistake (`CLAUDE.md` §6, item 3, no alarm or guilt).
5. **Banners and inline alerts** use the subtle tint as their ground, the foreground for the icon and a rule at inline-start, and the primary text color for the message.
6. **Focus** on a control with no caret is a 2 px ring in `color.focus` with a 2 px offset in the background color, so it shows on the primary and destructive buttons too; buttons use a 0.1875 rem offset (D25, `components/Button.md`). A field typed into shows the focus trace and keeps its edge in `color.focus` (`08-interaction.md` §2.1).
7. **One background, and the rail's ground beside it:** floating layers use `color.background` with `color.border.hairline` and their shadow. Fills (`color.fill`) are shades for selected rows, chips and the student's own messages, not a second background. The workspace's rail alone stands on `color.rail`, a step from the page in Ivory's own tone, slightly darker in light and noticeably lighter in dark, so the navigation reads as one column beside the page in both; inside it, what would rest on `color.fill` rests on `color.rail.fill`, which keeps the same step from its ground. Text on either keeps its floor: secondary text is 5.6:1 or more on `color.rail.fill` in light and 6.9:1 in dark.
8. **Increased contrast** (`prefers-contrast: more`) switches to the "more contrast" columns: text floors rise to 7:1, hairlines become visible rules and borders darken.
9. **Forced colors:** components keep their borders, shapes and icons and use system colors; citation markers keep their numbered box in `LinkText`; the mark uses `CanvasText` (`16-brand.md`); a chart or diagram inside an answer is a picture, kept on a plate of its own ground, whose parts are told apart by shape and words as well as color (§5.3, §5.4); an interface chart the client draws takes system colors (§5.7).
10. **sRGB only**, and no raw color literals in components; everything goes through these tokens (`12-design-system.md` §6). The backend's chart and diagram renderer holds the one copy of §5's values outside `src/styles/` (`eulen-backend` `eulen/services/diagrams.py`), equal to them exactly; the client's chart tokens (`src/styles/tokens-color.css`, §5.7) name the semantic tokens they equal, so they hold no second copy.
11. **The pending shimmer only adds contrast.** Its band carries a label from its resting color toward the strongest ink on its ground (`color.text.primary`), never toward the ground, so the words never fall below their resting contrast, which already clears 4.5:1 (7:1 with more contrast). With more contrast the resting color is already close to the ink, so the band is quieter; in forced colors it is off (`09-motion.md` §4.5).

### 4.1 Progress, dropping files and popovers (2026-12-13)

Three components draw only in roles these rules already set; none adds a color.

- **Progress Bar** (`components/ProgressBar.md`): the ink is `color.text.primary` on a `color.fill` track (the chart track, §5.7), 14.16:1 or more in every appearance; the track takes a `color.border.control` edge with more contrast. Success fills it in `color.status.success` and failure holds it in `color.status.failure` (4.85:1 and 5.15:1 or more on a fill, §2), each with its drawn glyph and words (rule 2). It is not Royal Blue: Working is blue because it is Eulen's own work in progress (§2), and the Working row's "progress indicators" are indicators of that work (D8); a file arriving or leaving is not Eulen's work (rule 1), so the bar takes the neutral ink, the primary button's (rule 3). If the bar is ever used for Eulen's own long work, a brand tone is added then; none is built now.
- **Drop Zone** (`components/DropZone.md`): a dashed `color.border.control` edge (3.75:1 or more); `color.text.primary` while files are held over the window, doubled over the zone on a `color.fill` ground, its mark inverted as the primary button's label is (rule 3); a refusal in `color.status.warning`, since it is a limit, not a failure (rule 4). Not Royal Blue, for the same reason as the bar. The Composer's frame still takes `color.brand` while files are held over it (`components/Composer.md`). Decided 2026-12-13: the Composer's drag edge moves to ink (06-color.md rule 1), in its own change after this one, so both drop targets look alike.
- **Popover** (`components/Popover.md`): the menu surface's floating layer (rule 7) and nothing else.

## 5. Charts and diagrams

Inside answers, Eulen draws two kinds of figure on the server (`eulen-backend` `eulen/services/diagrams.py`): **charts**, bar, line and pie, and **diagrams**, Mermaid flowcharts and sequence, class and entity-relationship diagrams. A client never draws those: it shows the pictures the server drew (§5.4). **Interface charts** are a separate case (D30): a general component, such as the Bar Chart, that a page fills with its own values (a usage limit, study activity) is drawn by the client with the same tokens (§5.7). A chart's series need colors that tell them apart; everything else in a chart or a diagram is structure, and takes the neutrals.

### 5.1 Series

Six slots, assigned in this fixed order: the first series takes slot 1, the second slot 2, never by value or rank. **Royal Blue leads**, because a chart is Eulen's own drawing. The other five stay in the blue, violet and rose arc between Royal Blue and failure red, so no series reads as a state (§5.6). A slot keeps its hue family in both schemes, and neighbouring slots alternate dark and light, which keeps them apart for a reader with a color-vision deficiency.

| Token | Family | Light (and light, more contrast) | Dark (and dark, more contrast) |
|---|---|---|---|
| `color.chart.series.1` | Royal Blue | `#0035D0` (= `color.brand`) | `#4F90F5` (= `color.brand`, dark) |
| `color.chart.series.2` | Rose | `#D36495` (oklch 0.65 0.15 354) | `#C3518D` (oklch 0.6 0.16 350) |
| `color.chart.series.3` | Violet | `#521E8D` (oklch 0.38 0.17 299) | `#CD99FE` (oklch 0.77 0.15 307) |
| `color.chart.series.4` | Cornflower | `#6189F0` (oklch 0.65 0.16 266) | `#2663C9` (oklch 0.52 0.17 260) |
| `color.chart.series.5` | Plum | `#7E2F80` (oklch 0.45 0.15 327) | `#D56FCB` (oklch 0.69 0.17 331) |
| `color.chart.series.6` | Lilac | `#9E76BB` (oklch 0.63 0.11 310) | `#7C5792` (oklch 0.52 0.1 312) |

**One value per color scheme, in pictures.** A chart in an answer reaches the student as a picture, one for each color scheme (§5.4), and nothing in a picture follows `prefers-contrast`. So each value clears its floor against both backgrounds of its scheme, and the more-contrast appearances show it unchanged.

**Slot 1 is `color.brand`, one value and never a second blue beside it.** In dark with more contrast the brand lifts to `#869EFC` for text on the darker ground; a picture cannot follow that, so the chart keeps `#4F90F5`, which clears 3:1 there too.

| Series on the background | Floor | Light | Dark | Light, more | Dark, more |
|---|---|---|---|---|---|
| Slot 1 | 3 | 8.25 | 5.72 | 8.25 | 6.29 |
| Slot 2 | 3 | 3.31 | 4.21 | 3.31 | 4.63 |
| Slot 3 | 3 | 10.35 | 8.26 | 10.35 | 9.08 |
| Slot 4 | 3 | 3.15 | 3.20 | 3.15 | 3.52 |
| Slot 5 | 3 | 7.66 | 6.00 | 7.66 | 6.60 |
| Slot 6 | 3 | 3.46 | 3.13 | 3.46 | 3.45 |

A chart sits on `color.background`. Some slots fall below 3:1 on `color.fill` (light slots 2, 4 and 6; dark slots 4 and 6), so a chart is never placed on a fill.

### 5.2 Chart structure

Every structural role is a neutral of §1.2. Like the series, each takes one value per scheme, the one that clears the more-contrast floor:

| Token | Draws | Light (and light, more contrast) | Dark (and dark, more contrast) |
|---|---|---|---|
| `color.chart.title` | the title | `#1F1E1B` (= `color.text.primary`) | `#FAF9F7` (= `color.text.primary`) |
| `color.chart.label` | axis numbers, category labels, legend text | `#423F3B` (= `color.text.secondary`, light more contrast) | `#BAB7B2` (= `color.text.secondary`, dark) |
| `color.chart.axis` | the value axis and the zero line a bar grows from | `#82807B` (= `color.border.control`) | `#7C7A75` (= `color.border.control`) |
| `color.chart.gridline` | gridlines | `#DEDCD8` (= `color.border.hairline`) | `#302F2C` (= `color.border.hairline`) |
| `color.chart.surface` | the gap between slices, the ring around a marker, a texture's stripes | `#FAF9F7` (= `color.background`) | `#171613` (= `color.background`) |

The chart's own ground is **transparent**: the page shows through, so a chart has no box of its own in any appearance. Labels use the stronger secondary text because the ordinary one in light (6.52:1) is short of the 7:1 that more contrast asks for, and the image cannot switch.

| Pairing | Floor | Light | Dark | Light, more | Dark, more |
|---|---|---|---|---|---|
| Title on the background | 4.5 (7 in more contrast) | 15.84 | 17.20 | 15.84 | 18.92 |
| Labels on the background | 4.5 (7 in more contrast) | 9.95 | 9.05 | 9.95 | 9.96 |
| Axis on the background | 3 | 3.75 | 4.22 | 3.75 | 4.64 |

Gridlines are a recessive aid, not something a value is read from (the axis numbers carry it), and stay hairlines: 1.30 to 1.49:1.

### 5.3 Telling series apart

Measured as OKLab distance, with normal vision and with protanopia and deuteranopia simulated (Machado, Oliveira and Fernandes 2009, full severity):

| Check | Floor | Light | Dark |
|---|---|---|---|
| Neighbours (each slot and the next, slot 6 and slot 1), normal vision | 0.15 | 0.189 or more | 0.189 or more |
| Neighbours, protanopia and deuteranopia | 0.08 | 0.169 or more | 0.112 or more |
| Any two slots, normal vision | 0.10 | 0.105 or more | 0.106 or more |

Two slots that never touch can still be close for a reader with a color-vision deficiency (light slots 3 and 5, 0.053; dark slots 2 and 6, 0.043); the legend's order, a bar's place in its group and a line's marker tell them apart.

**Never color alone.** Every chart carries cues that need no color:

- **Gaps.** Neighbouring bars stand 2 px apart; slices are parted by a 2 px gap in `color.chart.surface`.
- **Markers.** Each line carries its slot's marker (circle, square, diamond, triangle, inverted triangle, plus) at up to 20 points along it and always at its last, ringed in `color.chart.surface`.
- **Legend.** A legend lists every series in order. A bar or slice's key is a swatch painted as it is; a line's key is its marker followed by a stretch of the line itself, long enough to show its dash whole.
- **More than six series.** The slots come round again, each round with a cue of its own: bars and slices gain stripes in `color.chart.surface` (45°, then 135°, then both), lines a dash (dashed, dotted, dash-dotted, drawn with square ends so every gap stays open). The schema's twenty series are then all distinct.
- **A pie's last slice.** Where the last slice drawn would wear the slot of the first slice drawn beside it (seven slices, thirteen, and so on; a slice of zero draws nothing and is nobody's neighbour), it takes slot 5 instead, with its round's stripes: 0.189 from slot 6 and 0.199 or more from slot 1 for normal vision, and 0.066 or more under protanopia and deuteranopia, where the gap and the stripes help. Where slot 5 is itself a neighbour, it takes the next slot that is neither.

**Forced colors.** A chart in an answer is a picture, which forced colors does not repaint, so it keeps its own colors on a plate of its own ground (§5.4), and the cues above still tell its series apart without color.

### 5.4 Diagrams

A diagram is structure, so it is drawn in the neutrals alone, with Mermaid's `base` theme:

| Draws | Token |
|---|---|
| Nodes, actors, class and entity boxes, activation bars, loop labels | `color.fill` |
| Their outlines, cluster outlines, lifelines | `color.border.control` |
| Words in and beside them, messages, notes | `color.text.primary` |
| Edges, message lines, arrowheads, the disc behind a step number | `color.text.secondary` (in light, its more-contrast value `#423F3B`, as a chart's labels) |
| Clusters, notes, a sequence diagram's regions (`rect`, `box`), the ground behind an edge label, alternate entity rows, the step number | `color.background` (a region outlined in `color.border.control`) |

**Pictures, one per color scheme.** The server draws every diagram, and every chart, as two PNGs: one in the light palette and one in the dark, each on a transparent ground, at twice its size in CSS pixels. A client shows the one for its page's color scheme, which is the client's own appearance where it has a setting, never draws a diagram itself, and shows a diagram's source as code until its pictures arrive or when none can be drawn. **PNG, because the words are the server's**: set in Noto Sans and Noto Naskh Arabic and shaped by the diagram browser, so a diagram looks the same on every device, where an SVG would be set in whatever faces the device has, and Mermaid sizes every box around the text it measured. Nothing in a picture follows `prefers-contrast`, so the diagram neutrals clear the more-contrast floors in both appearances of their scheme: words on a node 14.16:1 or more, words on the page 15.84:1 or more, edges and the step number's disc 9.05:1 or more, outlines 3.75:1 or more on the background and 3.35:1 on a fill. One trace of the single dark picture remains: on the dark more-contrast page, the ground behind an edge label (dark `color.background`) shows as a faint patch, 1.10:1, while the words on it keep their contrast.

**Forced colors.** Forced colors does not repaint a picture, so a client keeps each picture on a plate of its own scheme's background (`forced-color-adjust: none`): its words and lines keep the contrast measured above whatever the system's colors are, where a transparent picture's ink could otherwise land on a forced ground of its own lightness. A diagram's parts are told apart by shape and words, never by color alone.

**Colors a specification writes itself are left out of what is drawn** (founder decision, 2026-11-23, closing O1). Mermaid lets a specification color its own parts; at render time only, every picture, preview and export is drawn without its `style`, `classDef`, `linkStyle` and `cssClass` statements, the `class` and `:::` assignments that apply a `classDef`, any `%%{ ... }%%` directive, and a front matter's `config`, and the theme repaints the colors a specification names without a statement (a sequence diagram's `rect` and `box`, markup inside a label). Every node, edge, label, title and member is kept. The stored specification is never changed, and validation never refuses one for carrying these, so a document holding them still saves.

### 5.5 Exports

An export (PDF, DOCX, PPTX) is a document to print or share, so its charts and diagrams are drawn in the **light** palette, whatever appearance the student was in: the light picture's drawing, a chart as vectors in a PDF and rasterised in DOCX and PPTX, a diagram as its light PNG. Both keep a transparent ground, so the document's own page shows through; every light value clears its floor on white too, since white is lighter than Ivory.

### 5.6 Distance from the semantic colors

Every series is at least **0.15** from every semantic foreground and solid of its scheme, at both contrast levels (the same distance neighbouring series keep from each other), and its hue at least **30°** from every state's. Measured: light 0.156 (slot 5 from the more-contrast failure `#8A1616`), dark 0.155 (slot 5 from failure `#F6857A`); every hue 32.7° or more from the nearest state's.

### 5.7 Interface charts drawn by the client (D30)

A chart that is part of the interface, not of an answer, is drawn by the client from values a page passes in (founder decision, 2026-12-03): a usage limit on a settings page, study time by day, week or month, and more. Nothing about it depends on what the backend sends. It uses the series and structure of §5.1 and §5.2, as tokens (`src/styles/tokens-color.css`) that name the semantic token each one equals, so unlike a picture they follow all four appearances:

| Token | Draws | Equals | Light | Dark | Light, more | Dark, more |
|---|---|---|---|---|---|---|
| `color.chart.series.1` | bars | `color.brand` | `#0035D0` | `#4F90F5` | `#0035D0` | `#869EFC` |
| `color.chart.track` | the pale track behind a bar, the whole scale | `color.fill` | `#EFECE8` | `#242320` | `#EAE8E3` | `#1A1815` |
| `color.chart.track.edge` | a track's edge | none, or `color.border.control` with more contrast | — | — | `#54524E` | `#B3B1AB` |
| `color.chart.label` | names and axis numbers | `color.text.secondary` | `#5D5A56` | `#BAB7B2` | `#423F3B` | `#DCDAD6` |
| `color.chart.series.2` … `.6` | a second to sixth series: the parts of a usage meter (`components/UsageMeter.md`) | §5.1's values, one per scheme | §5.1 | §5.1 | §5.1 (light) | §5.1 (dark) |
| `color.chart.surface` | the 2 px gap between neighbouring marks, a texture's stripes, the ring around a mark | `color.background` | `#FAF9F7` | `#171613` | `#FAF9F7` | `#0A0907` |
| `color.chart.axis` | a reference line a value is read against (an allowance's even use), a pace hatch | `color.border.control` | `#82807B` | `#7C7A75` | `#54524E` | `#B3B1AB` |

| Pairing | Floor | Light | Dark | Light, more | Dark, more |
|---|---|---|---|---|---|
| Bar on its track | 3 | 7.37 | 4.97 | 7.09 | 7.01 |
| Bar on the background | 3 | 8.25 | 5.72 | 8.25 | 7.88 |
| Track's edge on the background | 3 | — | — | 7.41 | 9.28 |
| Labels on the background | 4.5 (7 in more contrast) | 6.52 | 9.05 | 9.95 | 14.26 |
| Series 2 to 6 on the background | 3 | 3.15 or more | 3.13 or more | 3.15 or more | 3.45 or more |
| Axis on the background | 3 | 3.75 | 4.22 | 7.41 | 9.28 |

- **More contrast.** The bars take the brand's more-contrast value, and each track gains a control edge. The track itself (1.12 to 1.16:1 against the background) is a recessive aid, like a gridline: the scale is read from the axis, and every value is in words.
- **Forced colors.** Tracks are `Canvas` with a `CanvasText` edge, bars `CanvasText`, a bar pointed at or focused `Highlight`; marks and words use system colors. No plate is needed: the chart is drawn in the page's own colors.
- **Unchanged:** a chart sits on the background, never on a fill (§5.1); a series never takes a state color, and a state shown on a chart (a usage limit reached) carries its icon and words (§4 rules 1, 2 and 4); slots 2 to 6 joined as tokens on 2026-12-03 with the first interface chart that needs them, the Usage Meter, together with the surface and axis roles of §5.2; like a picture's series they keep one value per color scheme, and an interface chart with more than one series, like the Usage Meter, sits on an outline card on the background, never on a filled one.
- **Split Bar** (`components/SplitBar.md`): each part's fill is a tint of its series mixed in OKLab with `color.chart.surface` (28% at rest, 44% highlighted, 14% while another part is), so its words take `color.text.primary` at 6.51:1 or more in every appearance and 7.47:1 or more with more contrast; each part ends in 0.1875 rem of its series at full strength, which carries its boundary at 3:1 or more (§5.1), and 2 px of `color.chart.surface`. Past six parts the slots come round with stripes of the surface (§5.3).

### 5.8 Answers: code, citations and quotations

Model output's renderer (`src/features/answer`, `components/Answer.md`) draws in the roles above; it adds no color of its own.

- **Code.** The palette has no hue for code: Royal Blue is Eulen and its evidence, the state colors are states and the chart series are charts (§4 rule 1), and none of those is what a keyword is. So code is drawn in the neutrals, with its structure in weight: comments recede in `color.text.secondary`, keywords are SemiBold, everything else is `color.text.primary`, on a `color.fill` surface with a hairline edge. The roles are tokens (`color.code.surface`, `.text`, `.keyword`, `.string`, `.constant`, `.comment`), each equal to its neutral, so a palette for code, if the founders choose one, changes the tokens and nothing else. Lead decision, 2026-12-05.
- **Citations.** A citation marker is evidence: `color.brand`, SemiBold, with its bracket and number (§4 rule 2). The quotation it opens sits beside a 0.1875 rem `color.brand` rule.
- **Quotations an answer makes itself.** A neutral `color.border.control` rule and `color.text.secondary`: only a verified citation is evidence.
- **Diagrams** are §5.4's pictures, each on a plate of its own scheme's background, which in forced colors keeps its value (`forced-color-adjust: none`).

| Pairing | Floor | Light | Dark | Light, more | Dark, more |
|---|---|---|---|---|---|
| Code text on its surface | 4.5 (7 in more contrast) | 14.16 | 14.94 | 15.63 | 16.84 |
| A comment on the code surface | 4.5 (7 in more contrast) | 5.82 | 7.86 | 8.55 | 12.69 |
| A citation marker on the background | 4.5 (7 in more contrast) | 8.25 | 5.72 | 8.25 | 7.88 |
| A quotation's text on the background | 4.5 (7 in more contrast) | 6.52 | 9.05 | 9.95 | 14.26 |
| A quotation's rule on the background | 3 | 3.75 | 4.22 | 7.41 | 9.28 |

- **Forced colors.** A marker is `LinkText`; code takes the system colors with a `CanvasText` edge.

### 5.9 Marks on a student's own page (D36)

The reader (`35-reader.md`) and the source panel draw marks over pages that are not Eulen's: a student's PDF drawn by PDF.js, or a page the backend rendered. That paper is light in every appearance (a page is shown as the file draws it, on a plate, as answers' pictures are, D19), so a mark's colour follows the paper, not the interface:

| Token | Value, every appearance | On white | Used for |
|---|---|---|---|
| `color.evidence-on-paper` | `#0035d0` (Royal Blue's light value) | 8.7:1 | the cited passage's tint (22%) and its 2 px edge; a link's hover; the text selection's tint (28%); the passage's area over a page picture (16% and a 2 px edge) |
| `color.find-on-paper` | `#895709` (warning's light value) | 6.1:1 | Find's matches (22%) and the current one (45%, a 1 px outline) |

They are not overridden by the dark or increased-contrast blocks. In forced colours every mark is a `Highlight` outline instead (dashed for matches other than the current one), and the paper keeps its own ground.

### 5.10 Eulen's character

The character (`17-character.md` §3) is Royal Blue given volume: its body is `color.brand`, and its light, shade and underside are that blue lightened and deepened, never another hue, in each of the four appearances (`--color-character-*` in `src/styles/tokens-color.css`). Its eyes are Ivory and its pupils a deep ink-blue in every appearance. It is Eulen itself, so it is one of the brand color's places (`02-direction.md` §6, item 1).

## 6. Verification

- **Verified:** every pairing in the tables above, computed from the token values (WCAG 2 relative luminance): 56 brand and neutral checks and 108 semantic checks across four appearances, all passing; every founder color on every founder background (§1.1); the Lucide icon names, in lucide-static 1.77.0. The brand, the semantic examples and the mark were rendered on the review board in Chromium on 2026-11-22.
- **Hue spacing, measured per appearance:** Royal Blue is 0.196 or more from each state in light (0.201 with more contrast), 0.164 in dark and 0.177 in dark with more contrast, information being the nearest each time; the states are 0.116 or more from each other in light and 0.097 or more in the other appearances. Every state also carries its icon and words (rule 2).
- **Verified, charts and diagrams (§5):** every series and chart role against both backgrounds of its scheme, every neighbour and pair distance, every distance and hue gap from the semantic colors, every diagram pairing against both backgrounds of its scheme, and Royal Blue's distance from every state in all four appearances, by `eulen-backend` `tests/eulen/services/test_diagram_colors.py` on every change. In a real browser, by `tests/eulen/services/test_diagrams.py`, which CI runs against the production diagram-browser image: every chart kind and Mermaid family is drawn as two pictures, each painting only its own scheme's colors; every color each Mermaid family paints is its picture's neutrals, and so is every color of a specification that colors itself, form by form and all together, with every word it wrote still shown; the drawing page fetches nothing a specification names; the production image holds both Noto faces; an export's pictures are light on a transparent ground. Every chart type and diagram family was drawn in both schemes and inspected on 2026-11-23.
- **Verified, interface charts (§5.7):** every pairing in the §5.7 tables, computed from the token values (WCAG 2 relative luminance) on 2026-12-03; the bar and track colors in light, dark and dark with more contrast, read from the rendered Bar Chart by `e2e/tabs-bar-chart.spec.ts` in Chromium, Firefox and WebKit, with axe scans of the chart in both languages; forced colors emulated in Chromium.
- **Verified, answers (§5.8):** every pairing in the §5.8 table, computed from the token values (WCAG 2 relative luminance) on 2026-12-05; the answer specimens scanned by axe in both languages in Chromium, Firefox and WebKit (`e2e/answer.spec.ts`), and in every appearance with the whole playground (`e2e/appearance.spec.ts`).
- **Not yet verified:** light appearance and forced colors on rendered product screens, WebKit and Firefox rendering of product screens, and the outdoor and dim-room check. These run in the `visual-qa` matrix when production screens exist. Forced colors were emulated in Chromium, not seen in a real Windows contrast theme; WebKit has no forced colors mode. The plate a picture sits on in forced colors is the client's, verified when product screens exist.
