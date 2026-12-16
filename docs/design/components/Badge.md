# Component spec: Badge

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-02), in `src/components/badge/`, live in the design playground at `/preview#badge`.
inputs: founder instruction of 2026-12-02; `research/2026-12-02-badge-chip-avatar-study.md`; `components/Button.md` (the drawing style); 04-type.md; 06-color.md §2 and §4; CLAUDE.md §4–§6
unknowns: where the product shows counts (03-ia-map.md); a badge on an icon's corner (not built: no screen needs one yet)
grounding: WCAG 2.2 (1.3.1, 1.4.1, 1.4.3, 1.4.11), HIG-PRINCIPLES

## Purpose and admission

**Used for:** a static count, status or label beside a title, a tab or an icon, or inside a button: an unread count, "Draft", "Saved", the plan a page belongs to ("Plus").
**Not for:** something the student presses, toggles or follows (use a `Chip`), presence (use the `Avatar`'s status), a message that needs a next step (use a banner or a toast).
**Primitive:** a `span`. Reads as inline text; never focusable.

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `variant` | `neutral`, `primary`, `outline`, `brand`, `success`, `warning`, `info`, `destructive` | `neutral` | below |
| `size` | `sm`, `md`, `lg` | `md` | 1, 1.25 and 1.5 rem tall |
| `children` | node | — | the words or number |
| `count` / `max` | number / number | — / 99 | a count in the interface's digits, shown as "{max}+" beyond `max` (in place of `children`) |
| `dot` | boolean | `false` | a dot before the content, in the text color; keep a word beside it |
| `leadingIcon`, `trailingIcon` | node | — | decorative icons, hidden from assistive technology |
| `label` | string | — | what a screen reader hears instead of the visible content ("3 unread" for "3") |

Every other `span` attribute passes through.

## Anatomy and measurements

Sizes are in rem, so badges grow with the reader's text size:

| Size | Height | Padding (with border) | Gap | Icon | Label, English | Label, Arabic |
|---|---|---|---|---|---|---|
| `sm` | 1 rem | 0.25 rem | 0.1875 rem | 0.625 rem | 0.8333 rem, +0.02em | 0.90625 rem |
| `md` | 1.25 rem | 0.375 rem | 0.25 rem | 0.75 rem | 0.875 rem | 0.9375 rem |
| `lg` | 1.5 rem | 0.4375 rem | 0.3125 rem | 0.875 rem | 0.9375 rem, −0.006em | 1 rem |

The labels are the `xs`, `sm` and `md` steps of the control ladders (`04-type.md` §2.4), so the smallest is the 12 px floor (13.05 px in Arabic) at the default text size. Weight 600, line height 1, tabular digits, so a count that changes keeps its width. The dot is 0.375 rem. The minimum width is the height, so one character (a count under ten) is a circle. The drawing is the button family's: a flat fill, fully round continuous corners (`999rem`, `corner-shape: superellipse(1.2)`), and a 1 px border on every variant, transparent but for Outline, so all variants share one box.

## Color

| Variant | Ground | Text | Border |
|---|---|---|---|
| Neutral | `color.fill` | `color.text.primary` | — |
| Primary | `color.text.primary` | `color.background` | — |
| Outline | none | `color.text.primary` | `color.border.hairline` |
| Brand | `color.brand` | `color.brand.on` | — |
| Success, Warning, Information, Failure | `color.status.*.subtle` | `color.status.*` | — |

Every text pairing is a measured one from 06-color.md: primary text on a fill, the primary button's pair, Royal Blue's label, and each state's "icon and text on its tint" (lowest 5.06:1 in light, 7.49:1 with more contrast). **Brand** is for a label that stands for Eulen or its evidence ("3 sources", "New from Eulen"), never for a state (06-color.md §4, rule 1). A plan's name ("Plus") is Primary, not Brand. A limit is Warning, never Failure (06-color.md §4, rule 4).

**Inside a button** the badge is part of the label, so the count joins the button's name ("Inbox 9"). On a fill (a secondary button, a selected group item) a neutral badge takes a deeper shade, the fill mixed 12% toward the text, so it still reads as a pill.

**Forced colors:** the pill keeps a `CanvasText` edge and the dot its shape.

## States

A badge has no interactive state. What it shows changes with what it describes: a count rises or falls (one digit is a circle, more is a pill, past `max` it reads "99+"), a status moves from Reconnecting to Synced. Each change is an instant swap: a badge sits beside text the student is reading, and its neighbor already moved.

## Sound

None. A count that changes sounds only when its number animates (15-sound.md §4), and a badge's does not.

## Accessibility contract

- **Text:** read in place. With `label`, the visible content is `aria-hidden` and the label is read instead, from visually hidden text (a `span` cannot carry `aria-label`).
- **Meaning not by color alone:** every state has its word; the dot and icons repeat it. A badge that is only a dot is named with `label`.
- **Direction:** the content resolves its own direction (`dir="auto"`); "99+" places the plus after the number in reading order, so it falls on the left in Arabic.
- **Digits:** counts use the interface's digits (`Intl`), Arabic-Indic in Arabic.

## Tests

`Badge.test.tsx`: element and defaults, circle for one character, counts in both digit systems and the cap, the label, hidden decorations, direction. `e2e/surfaces.spec.ts` (Chromium, Firefox, WebKit): drawn heights and the circle, tabular digits, state colors, the live count to 99+ and its spoken label, Arabic digits, the deeper shade on a fill; axe (WCAG 2.2 AA) over the whole playground in both languages, and with the rest of the playground in all four appearances (`appearance.spec.ts`).

## Owner and version introduced

Introduced on 2026-12-02; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
