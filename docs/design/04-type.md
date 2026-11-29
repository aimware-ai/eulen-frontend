status: approved by the founders on 2026-11-22. The typefaces are a founder decision (IBM Plex Sans, IBM Plex Sans Arabic, Source Serif 4, adopted 2026-11-22); the distribution of roles, the scale and the loading plan below were delegated to design judgment.
inputs: founder instruction of 2026-11-22, 02-direction.md, 12-design-system.md, FRONTEND_TECH_STACK.md §5.3 and §8.1, CLAUDE.md §5
unknowns: metric-matched fallback values (computed from the shipped files when the token module is built); rendering at 200% and 300% text size and in WebKit and Firefox (need production screens)
grounding: HIG-TYPOGRAPHY, HIG-LAYOUT, ASC-LARGER-TEXT, WCAG 1.4.4, 1.4.8, 1.4.10, 1.4.12

# Eulen — Type

## 1. Faces and their jobs

**The interface speaks in Plex; content reads in each script's reading face.**

| Face | Licence | Job |
|---|---|---|
| **IBM Plex Sans** | OFL 1.1, reserved name "Plex" | Every interface string in English: navigation, labels, buttons, forms, status, toasts, settings, page titles. |
| **IBM Plex Sans Arabic** | OFL 1.1, reserved name "Plex" | The same interface roles in Arabic, **and** Arabic reading text (answers, documents, quotes, their headings). |
| **Source Serif 4** | OFL 1.1 (Google Fonts distribution; Adobe's upstream licence reserves "Source") | English reading text: answers, documents, quoted source passages and their headings; English marketing headlines. |
| System monospace | — | Code and formulas, in both languages, always left-to-right. |

Why this split:

- **Plex Sans and Plex Sans Arabic are designed as one family**, so the interface reads as one design in both directions (`02-direction.md` §6, item 2).
- **Source Serif 4 is a text face built for long reading**, which is where Eulen's answers live. Its serif carries the direction's "well-made study book".
- **Source Serif has no Arabic.** The Arabic reading role goes to Plex Sans Arabic at a reading size and leading. Adding an Arabic Naskh for that role (the direction's seed) does not fit the Arabic budget: the two Plex Sans Arabic weights already use 144.8 of 150 KB (§4).
- **Two weights only, the same in both scripts:** Regular (400) and SemiBold (600). IBM ships Plex Sans Arabic only as complete files, so a third Arabic weight would break the budget, and a weight that exists in one script but not the other breaks parity.
- **Code uses the system monospace**, with nothing to download. IBM Plex Mono is the drop-in if consistent code rendering across platforms is ever wanted.

## 2. Roles

Sizes are `rem` (16 px root), so the reader's text-size setting scales everything. The Latin interface scale is Apple's Large (default) text styles mapped to `rem`. Arabic sizes sit one step larger with more leading at every role (`FRONTEND_TECH_STACK.md` §5.3). These Arabic values are design judgment, rendered on the review board, and tuned in `visual-qa` on real screens.

### 2.1 Interface (Plex)

| Role | Weight | Latin size / leading | Arabic size / leading | Used for |
|---|---|---|---|---|
| `large-title` | 600 | 2.125 / 2.5625 | 2.25 / 3.25 | One per view: the page title |
| `title-1` | 600 | 1.75 / 2.125 | 1.875 / 2.75 | Major sections |
| `title-2` | 600 | 1.375 / 1.75 | 1.5 / 2.25 | Section titles, dialog titles |
| `title-3` | 600 | 1.25 / 1.5625 | 1.3125 / 2 | Group titles |
| `headline` | 600 | 1.0625 / 1.375 | 1.125 / 1.75 | Emphasized labels, list item titles |
| `button.xs` / `.sm` / `.md` / `.lg` | 600 | 0.6875 / 0.75 / 0.875 / 1, line height 1 | 0.75 / 0.8125 / 0.9375 / 1.0625, line height 1 | Button labels, by button size (D25, `components/Button.md`); Latin tracking +0.02em / 0 / −0.006em / −0.011em, Arabic none |
| `body` | 400 | 1.0625 / 1.375 | 1.125 / 1.875 | Interface text, the composer, tabs and segmented controls (selection shows by fill, not weight, so labels never change width) |
| `callout` | 400 | 1 / 1.3125 | 1.0625 / 1.75 | Secondary interface text |
| `subhead` | 400 | 0.9375 / 1.25 | 1 / 1.625 | Metadata, source chips |
| `footnote` | 400 | 0.8125 / 1.125 | 0.875 / 1.375 | Help text under fields |
| `caption` | 400 | 0.75 / 1 | 0.8125 / 1.25 | Timestamps, counts |

### 2.2 Reading (Source Serif 4 in English, Plex Sans Arabic in Arabic)

| Role | Weight | English size / leading | Arabic size / leading | Used for |
|---|---|---|---|---|
| `reading-body` | 400 | 1.125 / 1.75 | 1.1875 / 2.0625 | Answers and documents |
| `reading-quote` | 400 | 1.0625 / 1.65 | 1.125 / 2.1875 | Quoted source passages, beside the evidence rule |
| `reading-heading-1` | 600 | 1.625 / 2.125 | 1.625 / 2.5 | Headings inside answers and documents |
| `reading-heading-2` | 600 | 1.375 / 1.875 | 1.375 / 2.125 | |
| `reading-heading-3` | 600 | 1.1875 / 1.625 | 1.25 / 1.875 | |

Reading text keeps a maximum line length of `40rem` (about 66 Latin characters at reading size; WCAG 1.4.8 advises at most 80). Quotes are never italic, in either language: Arabic has no italic, and a quote is marked by the evidence rule and wash instead (`06-color.md` §1).

### 2.3 Display and code

| Role | English | Arabic | Used for |
|---|---|---|---|
| `display` | Source Serif 4 600, `clamp(2.5rem, 1.75rem + 2.5vw, 3.5rem)` / 1.1 | Plex Sans Arabic 600, same size / 1.45 | Marketing headlines only |
| `code` | system monospace, 0.9375em | the same, `dir="ltr"` | Inline and block code, formulas |

The `clamp()` keeps a `rem` base so zoom still scales it; it is tested at 200% (WCAG 1.4.4).

## 3. Mixed-direction text and font stacks

Each element picks its stack from its own language and direction (`FRONTEND_TECH_STACK.md` §5.2), so the face always matches the script being read:

| Where | Stack |
|---|---|
| Interface, English locale | `"IBM Plex Sans", "IBM Plex Sans Arabic", <fallback>` |
| Interface, Arabic locale | `"IBM Plex Sans Arabic", "IBM Plex Sans", <fallback>` (Plex Sans Arabic carries Plex's Latin, so Latin words in Arabic interface text need no second download) |
| Reading, a left-to-right message or document | `"Source Serif 4", "IBM Plex Sans Arabic", <fallback>` (Arabic words inside English answers render in Plex Sans Arabic) |
| Reading, a right-to-left message or document | `"IBM Plex Sans Arabic", <fallback>` (Latin terms inside Arabic answers stay in Plex, matching the Arabic around them) |

The brand name is written **Eulen**, in Latin script, in both languages, isolated with `<bdi>` inside Arabic text (`16-brand.md` §1).

## 4. Files, loading and budget

All fonts are self-hosted from Eulen's origin, so `default-src 'self'` covers them and no third party sees a font request (`FRONTEND_TECH_STACK.md` §8.2).

| Package (licence) | Files used | Size (WOFF2) |
|---|---|---|
| `@ibm/plex-sans` 2.0.0 (OFL-1.1), IBM's official package | split `Latin1` subsets, Regular and SemiBold; IBM's other split subsets (`Latin2`, `Latin3`, `Pi`) on demand through `unicode-range` | 20.8 + 22.2 KB |
| `@ibm/plex-sans-arabic` 1.1.0 (OFL-1.1), IBM's official package | complete Regular and SemiBold (IBM publishes no split Arabic files) | 70.2 + 74.6 KB |
| `@fontsource/source-serif-4` 5.3.1 (OFL-1.1) | `latin` 400 and 600; `latin-ext` and 400 italic on demand | 19.6 + 21.0 KB (italic 19.6 KB) |

**First paint, per locale** (budget 150 KB, `FRONTEND_TECH_STACK.md` §8.1), measured from the package listings on 2026-11-22:

| Locale | Files | Total |
|---|---|---|
| English | Plex Sans Latin1 400 and 600, Source Serif 4 latin 400 and 600 | **83.6 KB** |
| Arabic | Plex Sans Arabic 400 and 600 | **144.8 KB** (5.2 KB of headroom) |

Content in the other script loads its face on demand: an English answer in the Arabic interface fetches Source Serif 4 (40.6 KB), and Arabic text in the English interface fetches Plex Sans Arabic.

**Loading rules:**

- `font-display: swap` with metric-matched fallbacks (`size-adjust`, `ascent-override`, `descent-override`, `line-gap-override`) computed from the shipped files, so the swap does not move text. Checked by a zero layout-shift font swap in the lab run.
- Preload only the current locale's Regular file.
- `font-synthesis: none` everywhere: no faux bold, and no synthetic italic on Arabic.
- Versions are pinned when the project is scaffolded; `@ibm/plex-sans` 2.0.0 was published on 2026-11-18, so it has already cleared the three-day release-age rule (`FRONTEND_TECH_STACK.md` §2.2).

## 5. Licences

All three faces are SIL Open Font License 1.1. The licence allows commercial use and self-hosting. IBM reserves the name "Plex", and Adobe's upstream licence reserves "Source". Under the OFL, subsetting or converting a font counts as modifying it, and a modified font may not carry a reserved name. So:

- Eulen serves the published files **unmodified**: IBM's own packages for Plex (IBM's split subsets are made by the copyright holder), and Fontsource's files for Source Serif 4 (the Google Fonts distribution, whose licence reserves no name).
- Eulen never subsets, re-encodes or renames these files itself. If the Arabic budget ever needs relief, the option is a renamed subset ("Eulen Sans Arabic", without the word "Plex"), which is a separate decision.
- The copyright notices and the full OFL text ship with the app as third-party notices. The OFL FAQ does not address web applications directly; this follows its guidance for apps that bundle fonts (FAQ 1.20), the conservative reading.

## 6. Rules

| Rule | Basis |
|---|---|
| Sizes in `rem`, never `px`; viewport units only inside `clamp()` with a `rem` base | WCAG 1.4.4 |
| No `letter-spacing`, synthetic italics or case transforms on Arabic | `CLAUDE.md` §5 |
| Hierarchy by size and weight first, color second | `[I]` |
| Headings `text-wrap: balance`; reading text `text-wrap: pretty` as progressive enhancement | `[I]` |
| Columns of numbers use `font-variant-numeric: tabular-nums` | `[I]` |
| No fixed heights on text containers; wrap instead of truncating essential text | HIG-LAYOUT, HIG-TYPOGRAPHY |
| Layouts hold at 200% text and 320 px width without two-dimensional scrolling, and primary content is checked at 300% | WCAG 1.4.4, 1.4.10; ASC-LARGER-TEXT |

## 7. Text the backend renders

Server-rendered diagrams and PDF exports use Noto Sans and Noto Naskh Arabic on purpose, so a diagram's Arabic labels match the exported document around it (`eulen-backend` `eulen/services/diagrams.py`, `eulen/workspace/export/pdf_export.py`, `deploy/diagram-browser/Dockerfile`). Inside the product a diagram is a figure, not running text, so it keeps that face; exports are the student's own documents, not branded surfaces. No backend change is needed for type. A chart's and a diagram's colors are Eulen's (`06-color.md` §5); their faces stay Noto. Every chart and diagram reaches a client as a picture the server drew (`06-color.md` §5.4), so its words are set and shaped by the server in those faces, and never depend on the faces a student's device has.

## 8. Verification

- **Verified:** sizes and licences of every file above (package listings and licence texts, 2026-11-22); all six faces load and Arabic shapes correctly on the review board in Chromium; the interface and reading samples render in both directions there.
- **Not yet verified:** the metric-matched fallbacks (computed when the token module is built), 200% and 300% text size, and WebKit and Firefox rendering. These run in the `visual-qa` matrix on production screens.
