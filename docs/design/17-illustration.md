status: the approach is a founder decision of 2026-11-22 (illustrations drawn in-house, as SVG). The style and the three studies below, in the one color and one background of 06-color.md, were approved by the founders on 2026-11-22.
inputs: founder instruction of 2026-11-22, 16-brand.md, 06-color.md, 02-direction.md §6 item 4 and §7 item 5, CLAUDE.md §6
unknowns: the full inventory, which follows the product's screens as each joins 03-ia-map.md (the spine's screens use none); marketing illustration, which waits for the marketing pages
grounding: HIG-PRINCIPLES, WCAG 1.1.1

# Eulen — Illustration

## 1. Where illustration appears

Only where there is nothing to read yet (`02-direction.md` §6, item 4): marketing pages, onboarding, and empty states. Never in answers, the Library's contents, the Writer or the PDF viewer, and never on error messages (an error is text with a next step).

## 2. Style

Illustrations speak the mark's own language: the mascot is flat color with soft, organic edges and no outline, so the scenes around it are too.

1. **The mascot is the only character.** No people, so no figure can signal religion, gender, race, nationality or region (`CLAUDE.md` §6, item 2). Its silhouette never changes; only its eyes move, to look at something in the scene.
2. **Objects of study:** pages, stacks, margins, citations, an empty outline where something will be. No devices, sparkles, glowing orbs or decorative gradients (`02-direction.md` §7, item 3).
3. **One color.** Royal Blue only on the mascot and on an evidence mark (a citation). Everything else is a neutral shade of the background: pages and stacks in `color.fill` and `color.border.hairline`, lines of text in `color.border.control`, a cited line in the text color. The mascot's eyes are filled with the background color, so it can stand in front of objects.
4. **Calm in every state.** The mascot is never sad, guilty or pleading on an empty state (`CLAUDE.md` §6, item 3: no guilt-driven design).
5. **Flat fills, rounded corners, no strokes** (a dashed outline is the one exception, for absence).

## 3. Files and theming

- One SVG per illustration in `illustrations/`, with a 600 × 400 view box.
- Each file carries its own styles: light values by default, dark values under `prefers-color-scheme: dark`, and system colors under `forced-colors: active` (objects get a `CanvasText` outline so nothing vanishes). Class names start with `ill-` so inline use cannot collide with page styles.
- Every file is decorative: `aria-hidden="true"` and `focusable="false"`. The words beside it carry the meaning (WCAG 1.1.1).
- In the product, illustrations render inline and take their colors from the tokens (`src/components/illustration/`: `StartConversationIllustration`, `EmptyLibraryIllustration`, the files' own drawings; built 2026-12-06 for the new chat's empty state, `20-chat.md` §9); the built-in styles keep the files correct when viewed on their own.
- The mascot in a scene is drawn from the source paths with a transform. A pose only moves the eyes; nothing redraws the silhouette.

## 4. Studies

| File | Where | Scene |
|---|---|---|
| `illustrations/empty-library.svg` | The Library before anything is added | Eulen beside an empty stack of pages, looking at it |
| `illustrations/start-conversation.svg` | A new conversation | Eulen reading a page; one line carries a Royal Blue citation mark |
| `illustrations/nothing-found.svg` | Search with no results | Eulen looking at a dashed outline where a page would be |

The full set is drawn once the screen and state inventory (`03-ia-map.md`) lists every empty state and onboarding step.

## 5. Verification

- **Verified:** the three studies rendered on the review board in light and dark on 2026-11-22 (Chromium), and again in dark on 2026-11-23 with `color.brand`'s new dark value (`#4F90F5`) on the mascot and on evidence: 4.23:1 or more on every ground in a scene (page, sheet and floor) and 5.72:1 against the eyes.
- **Not yet verified:** forced-colors rendering in a real forced-colors session, and the files at their in-product sizes.
