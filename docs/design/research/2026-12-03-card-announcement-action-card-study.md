# Study: Morphin's Card, Announcement and Action Card

status: complete 2026-12-03
inputs: founder instruction of 2026-12-02, which names Morphin (morphin.dev) as inspiration for three surfaces without adopting its identity; Morphin's documentation pages for its Card, Announcement and Action Card (read 2026-12-03); Morphin's own source for the three, and for its Action Card Menu, installed with its CLI (`npx morphinui@latest add card announcement action-card action-card-menu`) into a temporary project outside the repository, read, and deleted afterwards; Eulen's Chip, Badge, Avatar, Button, Dropdown and Toast
unknowns: Morphin's license is not stated on the pages read, so nothing was copied from its source; Eulen's three components are written anew on Base UI, Motion and Eulen's tokens, and only documented or observed behavior informed them

Evidence behind `components/Card.md`, `Announcement.md` and `ActionCard.md`. Nothing was bought and nothing became a dependency.

## 1. What was observed

- **Card:** a surface for grouped content made of optional parts (header with title, description and an action at its end; content; footer; media that is inset or bleeds to the edges), in `filled` and `outline` and four sizes (12, 16, 24 and 32 px of padding, with a radius that grows with them). A whole card becomes one link or button by rendering its root as an `a` or a `button`, and Morphin's own guidance then forbids any other control inside it. Press feedback scales the card to 99%. Built with Base UI's `useRender` and Tailwind classes.
- **Announcement:** a compact notice built on its Card: media across the top, an icon in a disc, a title, a description, one full-width secondary action (a button, a link or a router link) and a close button in the corner, which takes a fill of its own over media. Controlled (`open`, `onOpenChange`) or not (`defaultOpen`); remembering a dismissal is the app's job. A titled card is a `region` named by its title. Closing collapses the card's height, padding and opacity with GSAP (300 ms, scale 0.97, 6 px down); reopening grows it back (350 ms); with reduced motion it appears and disappears at once. Focus after closing is not handled.
- **Action Card:** a 116 × 128 px tile on a muted surface, a background-colored preview tile (icon, picture, video) above a one-line truncated label. A link with `href` or `render`, otherwise a button; `active` sets `aria-current="page"` on a link and `aria-pressed` on a button, and draws a ring. A spring (GSAP) grows it under the mouse, sinks it on press and pops it when it becomes active. Videos are muted, loop forever, and pause under reduced motion. The Action Card Menu morphs the card into a Dropdown in its place: the surface grows out of the card with a clip-path, the card's title and icon fly into the menu's header, the rows rise in.

## 2. Taken, and how Eulen writes it

| From Morphin | In Eulen |
|---|---|
| Composable, optional parts; `render` to change an element | `Card`, `CardHeader`, `CardTitle` (an `h3` unless rendered otherwise), `CardDescription`, `CardAction`, `CardContent`, `CardFooter`, `CardMedia`, on Base UI's `useRender` |
| Inset or bleeding media, the card's corners rounding it | `CardMedia` with `bleed` and `ratio`; a bleeding picture takes the card's own corners at its start or end, so the card never clips its content (and never cuts a focus ring) |
| A footer that keeps to the end in a row of cards | the footer's `margin-block-start: auto` |
| The Announcement's anatomy and its controlled API | the same parts; `action` as one object (a button that runs `onAction`, or a link with `href` and an optional router `render`), as the Toast's action is written |
| The close button taking a fill over media | `ghost` on the card, `secondary` over media |
| Closing that gives the space back, opening that grows from nothing | the same idea, on Eulen's motion tokens (§3) |
| A tile with a preview above a label; link, button, current page, pressed | `ActionCard`, with the Chip's modes and selection semantics: `selected` gives `aria-pressed` on a button and `aria-current="page"` on a link |
| A menu that opens where the card stands | `ActionCardMenu`: the Dropdown's own surface and rows, placed over the card |
| Muted video that holds still under reduced motion | `ActionCardMedia` |

## 3. Not taken, and why

| Morphin | Eulen | Reason |
|---|---|---|
| A whole card rendered as one `a` or `button`, with any other control forbidden | the title holds the card's one `CardLink` or `CardButton`, whose hit area (`::after`) stretches over the card; header and footer controls sit above it as siblings | the established "block link" pattern (Inclusive Components, "Cards"): one accessible name (the title, not the card's whole text), real secondary actions, nothing nested inside a link or a button |
| A filled surface as the default card | `outline` by default: a hairline on the background; `filled` is a quiet fill | 02-direction.md §6 item 3: hairlines and spacing group content |
| Four sizes with radii from 16 to 36 px | three sizes (0.75, 1, 1.5 rem of padding), one radius (`--radius-card`) | one corner language across Eulen; the large size covers the reading surfaces |
| A 99% press scale on a whole card | color only (hover to the fill, press deeper) | a card is a large surface; only what changed moves (09-motion.md M3), and the press scale is the controls' (buttons, chips, action cards) |
| GSAP for every animation, and a spring that grows a tile under the mouse and pops it on activation | CSS transitions on Eulen's tokens; the Action Card presses to 97% like a chip, with no hover growth and no pop | one animation engine, Motion, and CSS for simple state changes (FRONTEND_TECH_STACK.md §2.1 rule 2); calm physics without overshoot (09-motion.md M5) |
| The Announcement collapsing height, padding and opacity in one 300 ms tween | the card leaves on `motion.exit` (200 ms, 0.5 rem, 2 px blur, ease-in), and its space closes on `motion.resize` (240 ms) starting halfway through; opening runs the other way on `motion.resize` and `motion.enter`; reduced, a 150 ms fade and the space at once | the approved enter, exit and resize patterns (09-motion.md §3–§5); a grid row (`1fr` to `0fr`) closes the space, so nothing animates the card's own layout |
| No focus handling after a dismissal | closing from inside moves focus to the next control, or the one before | the keyboard keeps its place, as with a removed chip |
| A notice that appears with nothing to read it out | a titled `region`; a page that shows one while the student works passes `role="status"` | announced only when it matters (live regions are for important updates) |
| A ring as the only sign of an active tile | the selected chip's inverse colors (ink with the background as its label), plus `aria-pressed` or `aria-current` | the same selection everywhere (Chip, ButtonGroup); in forced colors, Highlight |
| A one-line, truncated label | up to two lines, then an ellipsis; sizes in rem so the tile grows with the text | Arabic and large text need the room; the whole label stays the card's name |
| A looping video | plays once by itself, stops by 5 s, holds still under reduced motion | WCAG 2.2.2 and 09-motion.md §2: nothing that starts on its own moves for more than 5 s |
| A morph from card to menu (clip-path, a title and icon flying into a header, GSAP) | the Dropdown's own entrance from its trigger, over the card | a second animation engine is not allowed, and the Dropdown's motion is already approved (components/Dropdown.md §Motion) |
| Hugeicons, Tailwind, `cva` | Lucide and plain CSS on Eulen's tokens | the stack (FRONTEND_TECH_STACK.md §3.17) |
| Morphin's palette, type, shadows and radii | none of them | Eulen's identity is its own (CLAUDE.md §4.1) |

## 4. What Eulen adds

- **Tokens:** `--space-6` (1.5 rem, the large card's padding) and the type roles 04-type.md already approves but the hand-written token file lacked (`title-3`, `body`, `callout`, `footnote`, each with its Arabic size), in `src/styles/tokens.css`.
- **Dropdown:** `sideOffset` accepts Base UI's offset function, so a menu can open over its trigger.
- **Avatar:** on a filled card the avatar's surface takes a deeper shade, as a neutral badge does on a secondary button; a card sets `--avatar-ring` to its own surface.
- **Playground media:** Eulen's character drawn inline in the tokens (`src/preview/CharacterSection.tsx`, `CharacterMedia`), and, for the Action Card, a still of it ready and of it reading, and a 3.2 s, 13 KB video of it reading (its eyes scan line after line, `17-character.md` §4, `working`), recorded from the design playground in the light palette with Playwright and encoded to VP9 WebM with Playwright's own ffmpeg.
