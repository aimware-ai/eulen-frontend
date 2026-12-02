# Component spec: Card

status: built for founder review (founder instruction of 2026-12-02), in `src/components/card/`, live in the design playground at `/preview#card`. Not yet approved.
inputs: founder instruction of 2026-12-02; `research/2026-12-03-card-announcement-action-card-study.md`; 02-direction.md §6 (hairlines and spacing, no shadows for grouping); 04-type.md §2.1; 09-motion.md; `components/Chip.md`, `Badge.md`, `Avatar.md`; CLAUDE.md §4–§6
unknowns: where cards appear in the product (03-ia-map.md); the final card radius and spacing scale (05-layout.md, not written; `--radius-card` and `--space-*` are provisional)
grounding: WCAG 2.2 (1.3.1, 1.4.3, 1.4.11, 2.1.1, 2.4.4, 2.4.7, 2.5.3, 2.5.8, 4.1.2), Inclusive Components "Cards" (the block link with a stretched hit area), HIG-PRINCIPLES

## Purpose and admission

**Used for:** grouped content that belongs together and is scanned as a unit: a Library item, a reading, a study session; a card that leads somewhere or starts something, as a whole.
**Not for:** grouping that spacing and a hairline rule already give (02-direction.md §6 item 3), a notice the student closes (use `Announcement`), a small tile that is one action (use `ActionCard`), a floating layer (menus, sheets and dialogs have their own surfaces).
**Primitive:** a `div` (or any element through `render`: `li`, `article`), its parts through Base UI's `useRender`.

## Parts

| Part | Element | Job |
|---|---|---|
| `Card` | `div` | the surface: `variant`, `size`, `render` |
| `CardMedia` | `div` | a picture, video or drawing filling its box: `bleed` runs it to the card's edges, `ratio` (default `16 / 9`) sizes it |
| `CardHeader` | `div` | a grid of the title and description, with `CardAction` at the inline end |
| `CardTitle` | `h3` | the title; `render={<h2 />}` fits it to the page's outline |
| `CardDescription` | `p` | supporting words, in the secondary color |
| `CardAction` | `div` | a control at the header's end (a menu button) or a badge |
| `CardContent` | `div` | the body text |
| `CardFooter` | `div` | a wrapping row of actions, kept at the card's end when cards in a row share a height |
| `CardLink` | `a` | the card's one link, placed in the title; `href`, `render` (a router's link), `disabled` |
| `CardButton` | `button` | the card's one button, placed in the title; `onClick`, `disabled` |

Every part is optional. Title and description set `dir="auto"`.

## A card that is a link or a button

The card's one link or button is its **title**: `CardLink` or `CardButton` inside `CardTitle`. Its `::after` stretches over the whole card (the card is its containing block), so a press anywhere on the card follows the link, while the controls in `CardAction`, `CardContent` and `CardFooter` sit above it (`z-index: 1`) and stay their own controls. Nothing interactive is ever nested inside the link or the button, the link's name is the title alone (not the card's whole text), and a native link keeps its context menu and middle click. Text inside a link card is not selectable by dragging; that is the pattern's accepted trade-off.

The card shows the primary action's states: hover fills it, a press deepens the fill, keyboard focus draws the 2 px focus ring around the card. A disabled `CardButton` is natively disabled; a disabled `CardLink` keeps its role and drops its address and its tab stop (as the Chip's). Its title takes the button family's disabled color; its description keeps full contrast, because it says why (`aria-describedby` points to it).

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `variant` | `outline`, `filled` | `outline` | a hairline on the background, or a quiet fill with no visible edge |
| `size` | `sm`, `md`, `lg` | `md` | 12, 16 and 24 px of padding; `sm` is the compact card |
| `render` | element | — | another root element (`<li />`, `<article />`) |

`CardMedia`: `bleed` (boolean), `ratio` (CSS aspect ratio). `CardLink`: `href`, `render`, `disabled`, anchor attributes. `CardButton`: `onClick`, `disabled`, button attributes (always `type="button"`).

## Anatomy and measurements

| Size | Padding | Gap between parts | Title (04-type.md) | Content | Description |
|---|---|---|---|---|---|
| `sm` | 12 px (`--space-3`) | 8 px | `subhead`, 600 | `footnote` | `footnote` |
| `md` | 16 px (`--space-4`) | 12 px | `headline`, 600 | `subhead` | `footnote` |
| `lg` | 24 px (`--space-6`) | 16 px | `title-3`, 600 | `callout` | `footnote` |

Arabic sizes come from the same roles (04-type.md §2.1). One radius, `--radius-card` (14 px), continuous where supported; inset media takes `--radius-control` (10 px); bleeding media takes the card's inner corners at the card's start or end. A 1 px border on both variants (transparent on `filled`).

## Color and states

| State | Outline | Filled |
|---|---|---|
| Rest | `color.background`, border `color.border.hairline` | `color.fill`, no visible border |
| Hover (a link or button card) | `color.fill` | fill + 8% text |
| Pressed | fill + 10% text | fill + 14% text |
| Focus-visible | 2 px `color.focus` ring at 2 px around the card | same |
| Disabled | title in the disabled color, description unchanged, `not-allowed` | same |

Text is `color.text.primary`; the description `color.text.secondary` (5.82:1 on the background, light). No shadow on either variant. An avatar group on a card rings itself in the card's current surface (`--avatar-ring`), and on a filled card avatars take a deeper shade (`Avatar.md`). **Forced colors:** every card keeps a `CanvasText` edge (`ButtonText` when it is a link or button), focus is `Highlight`, a disabled card's edge and title are `GrayText`, media keeps an edge.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| Hover and press color | background over 120 ms (`motion.feedback`), ease-out | instant |

No press scale: a card is a large surface, and only what changed moves (09-motion.md M3).

## Sound

By job (15-sound.md §4): a link card, `navigate`, subtle; a button card, `tap`, subtle; a static card is silent; the controls inside play their own cues. A handler that calls `event.preventDefault()` plays its own cue instead.

## Accessibility contract

- **Roles:** a static card has none of its own (use `render` for `article` or `li` where the page needs it); the title is a heading; a link card's title is a `link`, a button card's a `button`.
- **Names:** the title's words (WCAG 2.5.3).
- **Keys:** Tab reaches the card's link or button, then its header and footer controls in reading order; Enter (and Space on a button) activates it.
- **Targets:** the whole card is the primary target; the header and footer controls keep their own 44 px targets.
- **Direction:** logical properties throughout; the action sits at the inline end; bleeding media takes the start and end corners in either direction.

## Tests

`Card.test.tsx`: the defaults, variant, size and `render`; heading levels and `dir`; media ratio and bleed; a link card whose menu is a sibling, not a child, with its `navigate` cue; a prevented default; a disabled link; a router's link; a button card and its `tap`; a disabled button with its reason. `e2e/cards.spec.ts` (Chromium, Firefox, WebKit): flat variants with no shadow and 12, 16, 24 px padding; a row of compact cards at one height; bleeding and inset media; a press anywhere on a link card, its menu a separate button, hover fill and focus ring; a button card pressed at its far corner; a disabled card's reason; 320 px wide with no sideways scroll; axe in both languages.

## Owner and version introduced

Introduced on 2026-12-03 for founder review; owned by the frontend design system.
