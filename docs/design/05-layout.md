# Layout: space, shape, depth, targets and adaptation

- **Status:** written 2026-12-04 at the founders' instruction to complete the design foundations. It records the layout system the components and the application spine already use, and settles the values that were provisional until now (`--radius-card`, `--radius-control`, `--radius-dialog`, the `--space-*` scale and `--elevation-float`), as they were built, measured and reviewed in the design playground. No value changed in writing it.
- **Sources:** `src/styles/tokens.css` and `tokens-color.css` (the values), the component specs in `components/` (each component's own geometry), `03-ia-map.md` (the frames), `04-type.md` (text sizes in `rem`), `CLAUDE.md` §4.2, §4.4 and §5, `FRONTEND_TECH_STACK.md` §5.1 and §7.1.
- **Enforced by:** Stylelint (`stylelint.config.mjs` and its plugin `build-tools/stylelint-logical.ts`, run by `pnpm lint`; `build-tools/stylelint.test.ts` holds the rules): logical sides only, including those a shorthand or a position keyword sets, and safe-area insets taken as in §6. Reflow and target sizes are checked by the end-to-end tests (§7, §8).

## 1. Principles

1. **Space groups before lines do** (`CLAUDE.md` §4.2, grouping). Related things sit closer together than unrelated ones; a container or a hairline is added only when spacing is not enough.
2. **Logical sides only** (`CLAUDE.md` §5). Layout is written in `inline`/`block` and `start`/`end`, so Arabic mirrors without a second stylesheet. §9 lists the only physical exceptions.
3. **Sizes follow the text.** Every length is in `rem`, from one ratio (§1.1): type (`04-type.md`), space, shapes, the page's widths and its breakpoints, so a reader who enlarges text gets a layout that reflows for it, not one that overflows.
4. **The space a component has decides its layout**, not the device. Components adapt to their container; only the page shell reads the viewport (§5).
5. **Function never changes with size.** A narrow screen shows the same controls arranged differently (a dialog becomes a sheet, footer actions share the width), never fewer.

### 1.1 One scale

The whole interface is drawn at one ratio, set in one place: the root's font size is 90% of the reader's own default text size (`:root { font-size: 90% }`, `src/styles/tokens.css`). Every length Eulen draws (type and leading, space, radii, icons, control heights, widths, insets, travel in motion) is written in `rem`, so all of it derives from that ratio. At the browsers' default text size of 16 px, 1 rem is 14.4 px. A reader who sets a larger default text size gets a proportionally larger interface, and zoom scales it as it scales any page.

A length in these documents is the `rem` the code writes. Where a document explains a rendered size, it gives the px at the default text size in parentheses: 1.0625 rem (15.3 px).

Four kinds of value stay in `px`, on purpose, because their job is a fixed size on the screen rather than a share of the interface:

| Value | Why it does not scale |
|---|---|
| Hairlines, borders, field edges, focus rings and offsets, and blur of 2 px and under | They draw an edge. Scaled, they would land between device pixels and turn soft or vanish; at 1 and 2 px they stay crisp at every text size. |
| The target, `--target-min`, 44 px (§7) | It is an accessibility floor for a finger or a pointer, never a proportion: scaled down, targets would fall under it. |
| Typed text on a touch screen, never under 16 px (`max(<the role's size>, 16px)` under `(pointer: coarse)`) | Mobile browsers zoom the page when a field whose text is under 16 px takes focus. |
| The spacing scale, `--space-*` (§3): the one scale's 90% in px, on a 3.6 px base | The space between things does not grow with the reader's text size, so enlarged text keeps the room it needs and the page reflows rather than overflows (§8). At the default text size each step equals its rem (3.6 px = 0.25 rem). |

What is drawn outside the interface is measured in its own pixels and is not part of this scale: pictures and their served sizes, the app icons and favicon (`16-brand.md` §6), emails (`components/AuthEmail.md`), exports and the Writer's slide and document canvases.

**Breakpoints.** A viewport media query measures `rem` against the browser's initial font size, not the root's, so a viewport width in a stylesheet is written already scaled, 0.9 times its width in the interface's `rem`: the dialog becomes a sheet below 36 rem (576 px at the default text size) and its footer actions share the width below 27 rem (432 px). Script builds a viewport query from a width in the interface's `rem` with `minViewportWidth` (`src/lib/layout/scale.ts`), so the frame's thresholds stay written as the interface's 64 rem and 88 rem (`components/WorkspaceFrame.md`) and switch at 921.6 px and 1,267.2 px; an element's own width, measured in script (`useInlineSizeRem`), and a container query in `rem` both measure against the root, so they are written in the interface's `rem` as they are.

## 2. Two tiers of geometry

| Tier | What it holds | Where it lives |
|---|---|---|
| **Shared tokens** | values more than one component uses: the spacing scale (§3), the radii and the one elevation (§4), the target size (§7) | `src/styles/tokens.css`; elevation in `tokens-color.css`, because it changes with the appearance |
| **Component geometry** | a component's own measured dimensions from its spec and study: a menu row's padding, a switch's track, a chart's bar gap | that component's stylesheet, written once, beside the rule that uses it, and named by its spec (`components/<Name>.md`) |

A component value that a second component needs is promoted to a shared token in the same change, never copied. Colors, durations and easing curves are always tokens (`12-design-system.md` §6); lint refuses raw ones in component styles. CSS's easing keywords (`linear`, `ease-out`) may be named where a spec names them.

## 3. Spacing scale

A base of 3.6 px, the one scale's 90% of a 4 px grid, in px so it holds still as text grows (§1.1, §8). These are the steps in use; a step is added only when a design needs a distance the scale lacks, and then here first.

| Token | Value | Used for (typical) |
|---|---|---|
| `--space-1` | 3.6 px | an icon and its label; rows inside one group |
| `--space-2` | 7.2 px | controls inside one group; a field's label and input |
| `--space-3` | 10.8 px | a narrow sheet's margin; between a field and the next |
| `--space-4` | 14.4 px | the page's inline margin on a narrow screen; between groups |
| `--space-6` | 21.6 px | a large card's padding; the page's block margin |
| `--space-8` | 28.8 px | between the parts of a chapter on a composed page; such a page's margin above its content (Settings, `23-settings-account.md` §3) |
| `--space-12` | 43.2 px | around a chapter of a composed page |
| `--space-16` | 57.6 px | between a chapter's margin and its column; under a composed page's last line |

The page's own margins never fall under `--space-4`, and on a notched screen they grow to the inset (§6).

## 4. Shape and depth

**Radii.** Corners are continuous where the browser supports `corner-shape` (`--corner-shape: superellipse(1.2)`), and round elsewhere.

| Token | Value | For |
|---|---|---|
| `--radius-pill` | 999 rem | buttons, fields (Input, Select, Number field), chips, badges, switches and sliders, segmented controls, tabs, a calendar's days |
| `--radius-control` | 0.625 rem | smaller shapes inside a surface: a card's media, an action card's preview, a toast's close and copy controls, an inline notice, the frame's home and skip links |
| `--radius-menu-item` | 0.625 rem | a row in a menu or list box; the ground of a focused chart bar or part and of a choice row |
| `--radius-menu` | 0.875 rem | the menu surface (Dropdown, Select, Date Picker) |
| `--radius-card` | 0.875 rem | cards, action cards, choice cards, an outlined table, toasts, notices, the vertical segmented tabs' track |
| `--radius-dialog` | 1.25 rem | the dialog, and a bottom sheet's top corners |
| `--radius-link` | 0.25 rem | a link button's focus and press ground |

Nested corners stay concentric: a surface's inner radius is its outer radius less its padding, which is why a 0.875 rem menu with 0.25 rem of padding holds 0.625 rem rows.

**Elevation.** One level, `--elevation-float`, for surfaces that float over the page: menus and list boxes, the dialog, toasts and announcements. It has a value per appearance (`tokens-color.css`): a soft two-part shadow on Ivory, a deeper one in dark. Everything else lies flat on the page and is separated by space or a hairline (`--color-border-hairline`). In forced colors a floating surface keeps a system-colored border instead of a shadow, which forced colors remove.

## 5. Adapting to the space available

- **Components** use container queries where their own width changes what they show (the Usage Meter's two-column summary at 20 rem, `usage-meter.css`). A component that lives in a panel the student can resize (the chat column, a document, the Library) is written this way from the start (`FRONTEND_TECH_STACK.md` §7.1).
- **The page shell and page-level surfaces** read the viewport, in `rem`: the dialog becomes a bottom sheet under 36 rem and its footer actions share the width under 27 rem (`components/Modal.md`), each written already scaled (§1.1). Thresholds come from where the content stops working, never from a device list.
- **Input, not size, decides hover.** Hover-only refinements sit under `(hover: hover) and (pointer: fine)`, and nothing is reachable by hover alone. Under a coarse pointer a field's text is at least 16 px, so a phone does not zoom the page when the field takes focus (`text-field.css`, §1.1).
- **Full height** uses `100dvh` (the frame and the boot skeleton), so mobile browser bars never cut the page.

## 6. Safe areas

Eulen does not set `viewport-fit=cover` (`index.html`): browsers keep the page inside the safe area, and the insets are 0. Surfaces that sit against an edge still take the insets, so the layout stays right in a webview or a future full-bleed page that exposes them:

- an edge-hugging padding or offset is `max(<its own space>, env(safe-area-inset-…))`, never the inset alone;
- **an inline side takes the larger of both horizontal insets**, `max(<space>, env(safe-area-inset-left), env(safe-area-inset-right))`. Insets are physical and Eulen's sides are logical, so a side given one named inset would take the opposite side's inset in Arabic. Lint refuses the one-inset form;
- a bottom sheet keeps the home indicator's room inside itself (`padding-block-end: env(safe-area-inset-bottom)`), so its ground reaches the edge.

The behavior on a notched iPhone is confirmed on the device in the pre-release pass (`FRONTEND_TECH_STACK.md` §8.1), not only in an emulator.

## 7. Targets

- Every interactive target is at least `--target-min` (44 × 44 px), inline text links excepted (`CLAUDE.md` §4.2). Nothing is ever below the 24 px floor of WCAG 2.2 (2.5.8).
- A small visible glyph keeps a 44 px hit area around it rather than growing; a control that settles while pressed keeps its whole area for the press (`12-design-system.md` §7 item 6, `09-motion.md` §4.8).
- Adjacent targets do not overlap their hit areas. Standard icon buttons in a row (2.25 rem drawn) stand `--target-gap` apart: the larger of `--space-2` and the target less their drawn size, 11.6 px at the default text size, since the 90% scale draws them smaller than the 44 px target, which does not scale. The Writer's toolbar and bar and the rail's shortcuts use it.
- Held by `e2e/press-target.spec.ts` and the app's accessibility tests (`e2e/app/a11y.spec.ts`).

## 8. Text growth and reflow

- Nothing that holds text has a fixed block size; rows grow and single-line rows may wrap.
- Each app screen reflows without horizontal scrolling at 320 CSS px with text at 200%, and at 390 CSS px with text at 300% (`e2e/app/a11y.spec.ts`).
- Arabic is set larger and with more leading than Latin at the same role (`04-type.md` §2), so a layout is checked in Arabic, not only in English.
- A column of controls or prose is 26 to 43 rem wide (the sign-in column 26 rem, a signed-in page 40 rem, Settings' column 43 rem, which holds three choice cards across with each one's name on a line).
- A page's own scrolling column reflows as the window does: the test reads the column's width as well as the window's, since a column that scrolls sideways inside a window that does not is the same failure.

## 9. Direction

- Logical properties everywhere (`margin-inline`, `inset-inline-start`, `border-start-end-radius`, `text-align: start`). Directional icons mirror; non-directional ones do not (`CLAUDE.md` §5).
- **The physical exceptions,** each disabled for its one line in the stylesheet with its reason: the sliding highlight, the segmented indicator (the Dropdown's and the Segmented control's) and the Tabs' indicator are placed from the physical left, because they move to positions measured with `offsetLeft`, which is physical in both directions; the vertical Tabs' line indicator undoes that left before taking its logical start.
- Block sides (`top`, `bottom`) are not direction-dependent: Eulen writes horizontally in both languages.

## 10. The frames

From `03-ia-map.md` §2, as built in `src/features/shell/shell.css`:

| Part | Layout |
|---|---|
| Bar | 3.5 rem high, the mark at its start and the language switch or account menu at its end, `--space-4` inline padding (grown to the insets, §6), a hairline below. The boot skeleton draws the same bar, so the swap moves nothing |
| Page | the rest of the height; `--space-6` above and below, `--space-4` at the sides |
| Public column | one centered column, at most 26 rem; its top margin grows with the screen's height, from `--space-6` up to 5 rem |
| Signed-in page | one column of at most 40 rem |
| Settings | a composed page of at most 62 rem (`23-settings-account.md` §3): where the page has 61.5 rem, each chapter is a margin of 15 rem beside a column of at most 43 rem, `--space-16` apart, the margin held while its chapter is read; in narrower space the margin stands above the column. `--space-8` above the page's content and `--space-16` under it |
| Dashboard | a composed page of at most 72 rem (`33-dashboard.md` §7): the student's day at its head, then bands `--space-12` apart, each opened by a hairline whose first 3 rem are in ink; inside a band, two parts stand 7 : 5 (the study days 1 : 2) where it has room, `--space-16` apart, and one above the other where it has not. `--space-8` above the page's content and `--space-16` under it |
| Corner | announcements in the bottom inline-end corner, at most 22 rem wide, `--space-4` from the edges |

## 11. Scrolling

- **No scrollbar is drawn anywhere in Eulen** (`src/styles/scroll.css`, one rule for every element). Whatever scrolls still scrolls, by wheel, finger, keyboard and drag, at the system's own speed and with its own momentum; only the bar is not drawn. No component sets a scrollbar of its own.
- **What scrolls is said by its content, not by a bar:** a list or a page that goes on is cut at its edge, and a scroller whose content cannot take focus is itself a focus stop, so the keyboard reaches it (WCAG 2.1.1).
- **The window never scrolls in the workspace.** The frame is the window's height, and each page scrolls inside its own column. A scrolling column is the containing block of what it holds (`position: relative`): content taken out of the flow, such as a visually hidden label or input, then scrolls with the column instead of lying further down the window and stretching it past the screen. `e2e/backend/workspace-frame.spec.ts` holds both.
