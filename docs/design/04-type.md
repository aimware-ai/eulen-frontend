status: approved by the founders. The typefaces are a founder decision: **Inter** for English and **Rubik** for Arabic. The distribution of roles, the scale and the loading plan below follow from it by design judgment.
inputs: founder decisions on the typefaces, 02-direction.md, 12-design-system.md, FRONTEND_TECH_STACK.md §5.3 and §8.1, CLAUDE.md §5
unknowns: none for the type system; each new screen is checked at 200% and 300% text size in its `visual-qa` matrix
grounding: HIG-TYPOGRAPHY, HIG-LAYOUT, ASC-LARGER-TEXT, WCAG 1.4.4, 1.4.8, 1.4.10, 1.4.12

# Eulen — Type

## 1. Faces and their jobs

**English speaks and reads in Inter; Arabic speaks and reads in Rubik.** **Newsreader is the brand's typeface** (founder decision, 2026-12-16): the name beside the mark, and the line Eulen says under its character.

| Face | Licence | Job |
|---|---|---|
| **Inter** | OFL 1.1 | Everything in English: the interface (navigation, labels, buttons, forms, status, toasts, settings, page titles) and reading text (answers, documents, quoted passages, their headings, marketing headlines). |
| **Rubik** | OFL 1.1 | The same roles in Arabic: the interface and reading text. |
| System monospace | — | Code and formulas, in both languages, always left-to-right. |
| **Newsreader** (Medium, Latin) | OFL 1.1 | The brand's typeface, in two places and no others: the name "Eulen" beside the mark, in the workspace's rail and on the public pages (`16-brand.md` §2.1); and the heading under Eulen's character, on the new chat and on every empty, unavailable or failed view that shows it (`components/StateMessage.md`), in Medium at the heading's own size and never a synthesized bold. Newsreader has no Arabic letters, so in Arabic those headings keep Rubik; the name stays in Latin letters in both languages. Never page, thread or section titles, controls, or reading text, so it stays the brand's mark rather than a second interface face. One weight, one file, 23.6 KB, loaded with the mark and swapped in over a system serif. |

Why this pairing:

- **One face per script, for every role.** A student meets one voice in each language, from a button label to a long answer, and the two faces share an open, contemporary build, so the interface reads as one design in both directions (`02-direction.md` §6, item 2).
- **Inter is drawn for screens:** a tall x-height, open apertures and tabular figures, clear at small interface sizes and comfortable in long reading.
- **Rubik's Arabic** is a clean, low-contrast design with softly rounded terminals that stays legible from captions to headlines. Its Latin, drawn with it, carries Latin words inside Arabic text without a change of voice.
- **Two weights only, the same in both scripts:** Regular (400) and SemiBold (600). A weight that exists in one script but not the other breaks parity.
- **Code uses the system monospace**, with nothing to download.

## 2. Roles

Sizes are `rem`, the interface's one scale (`05-layout.md` §1): 1 rem is 90% of the reader's default text size, 14.4 px at the browsers' default of 16 px, so the reader's text-size setting scales everything. The tables give each size in `rem` and, in parentheses, the px it renders at that default. The Latin interface scale is Apple's Large (default) text styles, one point to a sixteenth of a `rem` (the 17 pt body is 1.0625 rem), so it renders at 90% of their size, except where that would fall under the readability floor (§2.4): `footnote` and `caption` sit on the floor's steps instead. Arabic sizes sit one step larger with more leading at every role (`FRONTEND_TECH_STACK.md` §5.3), tuned in `visual-qa` on real screens.

### 2.1 Interface

| Role | Weight | Latin size / leading, rem (px) | Arabic size / leading, rem (px) | Used for |
|---|---|---|---|---|
| `display` | 500 (Newsreader) / 600 (Rubik) | 2.0625 (29.7) / 2.375 (34.2) | 2.25 (32.4) / 3.25 (46.8) | Eulen's line under its large character: the new chat's welcome and a page's empty view (`components/StateMessage.md`); 1.5 times title-2, always one line, scaled to its column where it is narrower, never under body size |
| `large-title` | 600 | 2.125 (30.6) / 2.5625 (36.9) | 2.25 (32.4) / 3.25 (46.8) | One per view: the page title |
| `title-1` | 600 | 1.75 (25.2) / 2.125 (30.6) | 1.875 (27) / 2.75 (39.6) | Major sections |
| `title-2` | 600 | 1.375 (19.8) / 1.75 (25.2) | 1.5 (21.6) / 2.25 (32.4) | Section titles, dialog titles |
| `title-3` | 600 | 1.25 (18) / 1.5625 (22.5) | 1.3125 (18.9) / 2 (28.8) | Group titles |
| `headline` | 600 | 1.0625 (15.3) / 1.375 (19.8) | 1.125 (16.2) / 1.75 (25.2) | Emphasized labels, list item titles |
| `button.xs` / `.sm` / `.md` / `.lg` | 600 | 0.8333 (12) / 0.875 (12.6) / 0.9375 (13.5) / 1 (14.4), line height 1 | 0.90625 (13.05) / 0.9375 (13.5) / 1 (14.4) / 1.0625 (15.3), line height 1 | Button labels, by button size (D25, `components/Button.md`); Latin tracking +0.02em / 0 / −0.006em / −0.011em, Arabic none |
| `body` | 400 | 1.0625 (15.3) / 1.375 (19.8) | 1.125 (16.2) / 1.875 (27) | Interface text, the composer, tabs and segmented controls (selection shows by fill, not weight, so labels never change width) |
| `callout` | 400 | 1 (14.4) / 1.3125 (18.9) | 1.0625 (15.3) / 1.75 (25.2) | Secondary interface text |
| `subhead` | 400 | 0.9375 (13.5) / 1.25 (18) | 1 (14.4) / 1.625 (23.4) | Metadata, source chips |
| `footnote` | 400 | 0.875 (12.6) / 1.25 (18) | 0.9375 (13.5) / 1.5 (21.6) | Help text under fields |
| `caption` | 400 | 0.8333 (12) / 1.125 (16.2) | 0.90625 (13.05) / 1.375 (19.8) | Timestamps, counts |

### 2.2 Reading

| Role | Weight | English size / leading, rem (px) | Arabic size / leading, rem (px) | Used for |
|---|---|---|---|---|
| `reading-body` | 400 | 1.125 (16.2) / 1.75 (25.2) | 1.1875 (17.1) / 2.0625 (29.7) | Answers and documents |
| `reading-quote` | 400 | 1.0625 (15.3) / 1.65 (23.8) | 1.125 (16.2) / 2.1875 (31.5) | Quoted source passages, beside the evidence rule |
| `reading-heading-1` | 600 | 1.625 (23.4) / 2.125 (30.6) | 1.625 (23.4) / 2.5 (36) | Headings inside answers and documents |
| `reading-heading-2` | 600 | 1.375 (19.8) / 1.875 (27) | 1.375 (19.8) / 2.125 (30.6) | |
| `reading-heading-3` | 600 | 1.1875 (17.1) / 1.625 (23.4) | 1.25 (18) / 1.875 (27) | |

Reading text keeps a maximum line length of `40rem` (about 70 Latin characters at reading size; WCAG 1.4.8 advises at most 80). Quotes are never italic, in either language: Arabic has no italic, and a quote is marked by the evidence rule and wash instead (`06-color.md` §1).

### 2.3 Display and code

| Role | English | Arabic | Used for |
|---|---|---|---|
| `display` | Inter 600, `clamp(2.5rem, 1.75rem + 2.5vw, 3.5rem)` / 1.1, tracking −0.02em | Rubik 600, same size / 1.45, no tracking | Marketing headlines only |
| `code` | system monospace, 0.9375em | the same, `dir="ltr"` | Inline and block code, formulas |

The `clamp()` keeps a `rem` base so zoom still scales it; it is tested at 200% (WCAG 1.4.4).

### 2.4 The readability floor

No interface text is set smaller than **0.8333 rem (12 px) in English and 0.90625 rem (13.05 px) in Arabic** at the default text size: the `caption` role, the smallest step of every control (`xs` buttons, `sm` badges and chips, field messages and counts, the calendar's weekday names, menu group labels and shortcuts). Apple's smallest text styles at their own size are Caption 2 at 11 pt and Caption 1 at 12 pt, and 11 pt is its minimum for iOS (HIG-TYPOGRAPHY, change log of December 16, 2025); drawn at the one scale's 90%, they would render at 9.9 and 10.8 px, under what reads comfortably at arm's length. The floor therefore keeps Caption 1's 12 px as rendered, and Arabic, whose letters sit smaller on the same size, about a pixel above it.

A control's sizes never collapse onto the floor: each ladder starts at it and steps up, so its sizes stay distinct. In English `xs`, `sm`, `md` and `lg` are 0.8333 (12), 0.875 (12.6), 0.9375 (13.5) and 1 (14.4) rem (px); in Arabic 0.90625 (13.05), 0.9375 (13.5), 1 (14.4) and 1.0625 (15.3). Each component spec gives where its sizes sit on these ladders.

## 3. Mixed-direction text and font stacks

Each element picks its stack from its own language and direction (`FRONTEND_TECH_STACK.md` §5.2), so the face always matches the script being read:

| Where | Stack |
|---|---|
| English locale, and left-to-right messages and documents | `"Inter", "Rubik", system-ui, sans-serif` (Arabic words inside English text render in Rubik) |
| Arabic locale, and right-to-left messages and documents | `"Rubik", "Inter", system-ui, sans-serif` (Latin words inside Arabic text stay in Rubik's own Latin, matching the Arabic around them) |

**Sizes and leading follow the text's language too.** The role tokens (`src/styles/tokens.css`) take Latin values on the page and on any element whose `lang` is English, and Arabic values on any element whose `lang` is Arabic. Arabic inside the English interface therefore reads at Arabic sizes, and English inside the Arabic interface at Latin ones: an announcement in the account's language, or the backend's message in a toast. An element with a stated `lang` takes that language's family unless a component sets its own face. A component that sizes text on the element carrying the `lang` needs nothing more. One whose text sits inside such an element applies its role again there (`announcement-slot.css`).

**Model output states no language, so its blocks follow their direction instead** (built 2026-12-05, `components/Answer.md`). Each block of an answer resolves its own direction (`dir="auto"`); inside an answer (`[data-reading-text]`), a block that resolves right to left takes the Arabic stack and the Arabic reading and interface sizes, and one that resolves left to right the Latin ones, through `:dir()`. The reading roles of §2.2 and the code roles of §2.3 are tokens (`--type-reading-*`, `--font-code`, `--type-code-size`, `--reading-measure`). The build keeps `:dir()` as it is written: below Chromium 120 the CSS minifier rewrites it as a list of languages, which cannot see a direction `dir="auto"` resolved, so the build targets browsers that read it (`vite.config.ts`, `cssTarget`; `FRONTEND_TECH_STACK.md` §8). The selector is forgiving (`:where()`), so a browser without `:dir()` loses only this choice of stack, never the page's tokens.

The brand name is written **Eulen**, in Latin script, in both languages, isolated with `<bdi>` inside Arabic text (`16-brand.md` §1).

## 4. Files, loading and budget

All fonts are self-hosted from Eulen's origin, so `default-src 'self'` covers them and no third party sees a font request (`FRONTEND_TECH_STACK.md` §8.2).

| Package (licence) | Files used | Size (WOFF2) |
|---|---|---|
| `@fontsource/inter` 5.3.0 (OFL-1.1) | Regular and SemiBold; the `latin` subset at first paint, the others (`latin-ext`, Cyrillic, Greek, Vietnamese) on demand through `unicode-range` | `latin` 23.7 + 24.5 KB |
| `@fontsource/rubik` 5.3.0 (OFL-1.1) | Regular and SemiBold; the `arabic` and `latin` subsets, the others on demand through `unicode-range` | `arabic` 17.4 + 17.5 KB; `latin` 18.9 + 19.1 KB |

**First paint, per locale** (budget 150 KB, `FRONTEND_TECH_STACK.md` §8.1), measured from the published files:

| Locale | Files | Total |
|---|---|---|
| English | Inter `latin` 400 and 600 | **48.1 KB** |
| Arabic | Rubik `arabic` 400 and 600, and Rubik `latin` 400 and 600 for Latin words such as "Eulen" | **72.9 KB** |

Text in the other script loads its face's subset on demand: Arabic words in the English interface fetch Rubik `arabic` (34.9 KB for both weights).

**Loading rules:**

- `src/styles/fonts.css` imports Fontsource's stylesheets for the two weights of each face. Every subset is its own `@font-face` behind a `unicode-range`, so a page downloads only the subsets its text uses.
- `font-display: swap`, with metric-matched fallbacks (`size-adjust`, `ascent-override`, `descent-override`, `line-gap-override`): a local Arial for Regular and Arial Bold for SemiBold, each given its own weight's metrics from the shipped files by `build-tools/font-fallbacks.ts` into `src/styles/font-fallbacks.css`, which a test holds to the installed fonts. Each face covers exactly the characters the web font draws in both weights, so once the fonts load every character is drawn as it would be without fallbacks. Arabic falls through to the system's interface font, which measured closer to Rubik's Arabic than a resized Arial. Measured on 2026-12-04 in Chromium on Windows, on the sign-in screen: the swap moved English text by 4 px in total, against 26 px before; Arabic, about 5 px as before.
- No font preload (revised 2026-12-04; this rule said to preload the current locale's Regular file). Measured on the production build with Lighthouse's mobile profile on Linux Chromium, six runs each on the sign-in page: the preload gave no LCP gain, and together with the metric-matched fallbacks it doubled Total Blocking Time (median 152 ms, against about 80 ms without it and 77 ms before either was built; the budget is 200 ms). The fallbacks, which keep text still on the swap, are kept.
- `font-synthesis: none` everywhere: no faux bold, and no synthetic italic on Arabic.

## 5. Licences

Both faces are SIL Open Font License 1.1, which allows commercial use and self-hosting; neither reserves a font name. Eulen serves the published files unmodified, from Fontsource's packages of the original fonts. The full OFL texts ship with the app as third-party notices (`third-party/inter-LICENSE.txt`, `third-party/rubik-LICENSE.txt`), following the OFL FAQ's guidance for apps that bundle fonts (FAQ 1.20).

## 6. Rules

| Rule | Basis |
|---|---|
| Sizes in `rem`, never `px`; viewport units only inside `clamp()` with a `rem` base. The one exception is typed text on a touch screen, which never renders under 16 px (`05-layout.md` §1) | WCAG 1.4.4 |
| No `letter-spacing`, synthetic italics or case transforms on Arabic | `CLAUDE.md` §5 |
| Hierarchy by size and weight first, color second | `[I]` |
| Headings `text-wrap: balance`; reading text `text-wrap: pretty` as progressive enhancement | `[I]` |
| Columns of numbers use `font-variant-numeric: tabular-nums` (Inter's and Rubik's tabular figures) | `[I]` |
| No fixed heights on text containers; wrap instead of truncating essential text | HIG-LAYOUT, HIG-TYPOGRAPHY |
| Layouts hold at 200% text and 320 px width without two-dimensional scrolling, and primary content is checked at 300% | WCAG 1.4.4, 1.4.10; ASC-LARGER-TEXT |

## 7. Text the backend renders

Server-rendered diagrams and PDF exports use Noto Sans and Noto Naskh Arabic on purpose, so a diagram's Arabic labels match the exported document around it (`eulen-backend` `eulen/services/diagrams.py`, `eulen/workspace/export/pdf_export.py`, `deploy/diagram-browser/Dockerfile`). Inside the product a diagram is a figure, not running text, so it keeps that face; exports are the student's own documents, not branded surfaces. A chart's and a diagram's colors are Eulen's (`06-color.md` §5); their faces stay Noto. Every chart and diagram inside an answer reaches a client as a picture the server drew (`06-color.md` §5.4), so its words never depend on the faces a student's device has. An interface chart the client draws (D30; `components/BarChart.md`) is interface text instead: Inter and Rubik in the interface roles, its numbers in tabular figures. Every email Eulen sends, account and notification alike, names Inter and Rubik in its font stacks and downloads nothing (`components/AuthEmail.md`).

## 8. Verification

- **Verified:** the file sizes above, from the published packages; Inter and Rubik load and render in the design playground in English and Arabic, in Chromium, Firefox and WebKit (`e2e/buttons.spec.ts`).
- **On production screens:** 200% and 300% text size, in the `visual-qa` matrix (`e2e/app/a11y.spec.ts` holds the spine's screens to it).
