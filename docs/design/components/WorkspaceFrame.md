# Component spec: Workspace frame (and its dock)

status: approved by the founders on 2026-12-06 with the Chat brief (`20-chat.md`, D34). Built 2026-12-06, in `src/components/workspace-frame/`, live in the design playground at `/preview#workspace` (inline, and "Show it over the whole window").
inputs: `20-chat.md` §4 (composition, thresholds, layers) and §11 (C1); `19-workspace-architecture.md` §3 (the rail adapts to the space); `05-layout.md` §5–§6 and §10; `03-ia-map.md` §2 (the bar's 3.5 rem); `08-interaction.md` §4
unknowns: none

## Purpose and admission

**Used for:** the signed-in workspace's columns: the rail, the content (header, conversation, dock) and a source beside it.
**Not for:** the public frame or the spine's simple pages (`src/features/shell/`), a dialog's layout (Modal), a panel inside a page.

## Anatomy

| Part | What it is |
|---|---|
| Corner button | the rail's button, an icon button (2.25 rem drawn, 44 px to press) in the top starting corner of the frame, centred in the bar's 3.5 rem: top left in English, top right in Arabic. It is in the same place whatever the rail's state, in every layout, and always shown |
| Rail column | 17.5 rem, flat on the rail's own ground (`color.rail`, `06-color.md` §3), a hairline at its inline end, the safe-area inset at the start edge. Its head (the mark and the name) starts after the corner button |
| Bar | 3.5 rem under the safe area, a hairline below: the header; without the rail beside it, it starts after the corner button; in narrow space also New chat (end) |
| Starting edge | with the rail collapsed and a pointer that hovers: a 0.75 rem strip down the frame's starting edge that brings the rail over the content |
| Main | the conversation (`id="main"`, the skip link's target), a column flex area |
| Dock (`WorkspaceDock`) | the composer's place at the conversation's foot, in the Message list's 46 rem column, with the safe-area inset below |
| Panel | 26 rem, a hairline at its inline start, its own bar (what it is, "Source", in the secondary subhead, and Close), the height of the content's bar so the two hairlines are one line; then a scrolling body headed by the source's title (an `h2`, headline, `space.6` under the hairline, as many lines as it needs). In a sheet, the same under the sheet's own bar |
| Corner | announcements, at the bottom inline-end corner |

## API

`WorkspaceFrame`: `rail`, `railOpen`, `onRailOpenChange`, `railCollapsed?` (the rail is collapsed where it would sit beside the content), `onRailCollapsedChange?` (the corner button was pressed beside the content), `header`, `newChat?`, `panel?: { key, label, title, content, onClose } | null` (`label` is the bar's word), `corner?`, `railNotice?` (something in the rail wants attention: wherever the rail is not shown, collapsed or a sheet, the corner button carries a dot and this as its `aria-description`, "3 new notifications"; `27-notifications.md` §3), `skipLink?`, `children`. `WorkspaceDock`: `children` (the Composer and the usage hint). Exported thresholds: `RAIL_BESIDE_REM` (64), `PANEL_BESIDE_REM` (88).

## States

| Space the frame has | Rail | Source |
|---|---|---|
| ≥ 88 rem | beside, or collapsed | beside the conversation |
| 64–88 rem | beside, or collapsed | a sheet from the inline end |
| < 64 rem | a sheet from the inline start, opened by the corner button | a sheet from the inline end |

### The rail, collapsed

- **Collapsed, the rail is gone entirely**: no strip, no icons; the content takes its width. The corner button brings it back, and takes it away again.
- **The choice is the student's and is kept on the device** (`src/lib/layout/rail.ts`, as the appearance is): it is the same on the next visit and after signing in again, and shared by the browser's tabs. Open until they say otherwise.
- **The Writer starts collapsed**, whatever is kept, so the page has the room. Opening the rail there holds until the student leaves the Writer and changes nothing that is kept; coming back to the Writer collapses it again.
- **The pointer at the starting edge shows it.** With a pointer that hovers, resting it on the starting edge or on the corner button brings the rail over the content, on the one elevation; the content does not move or reflow. It starts to go 250 ms after the pointer leaves it. It stays while a menu opened from it is open or a field in it is being typed in, so neither is pulled from under the student. Pressing the corner button while it is shown keeps it open for good.
- **Without a hovering pointer** (touch), there is no edge: the corner button alone opens it.
- **Under 64 rem** the rail is a sheet, as before, opened by the same button in the same corner.

## Behavior

- **The space decides, not the device:** the frame measures its own width (in `rem`, so text size moves the thresholds with it); in the app that is the viewport's, in the playground the window it is shown in. Until measured, or where nothing can measure it, the viewport's width stands in.
- The rail's sheet closes when the space grows past 64 rem; a choice in the rail closes it (the screen passes `onNavigate`).
- An opened source takes focus at its heading, beside the conversation and in a sheet; closing it returns focus to what opened it. A new source (a different `key`) takes focus again.
- The page behind a workspace that is the whole page (`fillsWindow`, as in the app) never scrolls, even while a list or menu is laid out past the window's edge: a scroll of the page's own, taken back as the list closes, moves what is about to be pressed.
- The dock is in flow below the conversation, so the conversation scrolls in the space above it and nothing is ever hidden behind the composer, which floats on the elevation (`Composer floating`).

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| A source opens beside | the panel takes its width on `motion.resize` (its content keeps its own width, so nothing inside reflows) | instant |
| The rail comes or goes, pinned or shown at the edge | one motion in both directions: it fades and travels `motion.exit.travel` from the starting edge on `motion.menu-in` and `ease.out`, and leaves by the same motion run backwards. In its column it also takes and gives back its width over the same time, so the content follows without a jump, and what it holds keeps its own width, so nothing inside reflows. Leaving, it is out of reach (`inert`) and is taken out of the page when the motion ends. Drawn with the page, it is simply there | instant |
| The sheets | `Sheet.md` | `Sheet.md` |

## Sound

Closing a source with its Close button: `close`, subtle. The sheets sound as `Sheet.md`.

## Accessibility contract

The rail is the `navigation` landmark (`Rail.md`); the conversation is `main`; a source beside it is a `complementary` region named by its title, and in a sheet a dialog named by its bar ("Source") that opens at the title; the bar is a `header`. The corner button is named for what it will do, "Open sidebar" or "Close sidebar", with `aria-expanded` (and `aria-haspopup="dialog"` where it opens the sheet) and a tooltip; it comes first in the tab order after the skip link. A collapsed rail is not in the page, so nothing in it can take focus; the edge is a pointer convenience only, and the button is the keyboard's and the screen reader's way. With `railNotice`, a decorative dot (its meaning in the description, never color alone; `CanvasText` in forced colors). Every target is 44 px.

## RTL

The whole composition mirrors: the rail at the right, a source at the left. The corner button is at the top right, the starting edge at the right, and the rail comes from the right. The button's icon (a panel at the start) mirrors; Close does not.

## Copy keys

`rail.expand`, `rail.collapse`, `rail.open` (the sheet's name), `panel.close`, `panel.source` (the workspace's).

## Tests

`WorkspaceFrame.test.tsx` (wide: navigation beside with the corner button, the source beside with focus moved and returned; collapsed: gone and brought back, shown at the edge and taken away, kept while a menu is open, no edge without hover, pinned by the button; narrow: the sheet from the corner button, closing on a choice; the source as a sheet). `e2e/anchored-lists.spec.ts` (the page keeps still under an open list; Save right after a choice). `e2e/workspace.spec.ts` (over the whole window, the two bars' one line and the title under it, collapsing and the edge; the narrow sheet with Escape and focus return; the sheet from the right in Arabic; axe). `e2e/backend/workspace-frame.spec.ts` (against a real backend: kept across visits, the Writer's rule, the edge in both directions).
