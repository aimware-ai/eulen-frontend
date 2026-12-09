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
| Rail column | 17.5 rem, flat on Ivory, a hairline at its inline end, the safe-area inset at the start edge |
| Bar | 3.5 rem, a hairline below: the header; in narrow space also the rail's button (start) and New chat (end) |
| Main | the conversation (`id="main"`, the skip link's target), a column flex area |
| Dock (`WorkspaceDock`) | the composer's place at the conversation's foot, in the Message list's 46 rem column, with the safe-area inset below |
| Panel | 26 rem, a hairline at its inline start, its own header (the source's title as an `h2`, Close) and a scrolling body |
| Corner | announcements, at the bottom inline-end corner |

## API

`WorkspaceFrame`: `rail`, `railOpen`, `onRailOpenChange`, `header`, `newChat?`, `panel?: { key, title, content, onClose } | null`, `corner?`, `railNotice?` (something in the rail wants attention: in narrow space the rail's button carries a dot and this as its `aria-description`, "3 new notifications"; added 2026-12-09 for `27-notifications.md` §3), `skipLink?`, `children`. `WorkspaceDock`: `children` (the Composer and the usage hint). Exported thresholds: `RAIL_BESIDE_REM` (64), `PANEL_BESIDE_REM` (88).

## States

| Space the frame has | Rail | Source |
|---|---|---|
| ≥ 88 rem | beside | beside the conversation |
| 64–88 rem | beside | a sheet from the inline end |
| < 64 rem | a sheet from the inline start, opened by the bar's button | a sheet from the inline end |

## Behavior

- **The space decides, not the device:** the frame measures its own width (in `rem`, so text size moves the thresholds with it); in the app that is the viewport's, in the playground the window it is shown in. Until measured, or where nothing can measure it, the viewport's width stands in.
- The rail's sheet closes when the space grows past 64 rem; a choice in the rail closes it (the screen passes `onNavigate`).
- An opened source takes focus at its heading; closing it returns focus to what opened it. A new source (a different `key`) takes focus again.
- The dock is in flow below the conversation, so the conversation scrolls in the space above it and nothing is ever hidden behind the composer, which floats on the elevation (`Composer floating`).

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| A source opens beside | the panel takes its width on `motion.resize` (its content keeps its own width, so nothing inside reflows) | instant |
| The sheets | `Sheet.md` | `Sheet.md` |

## Sound

Closing a source with its Close button: `close`, subtle. The sheets sound as `Sheet.md`.

## Accessibility contract

The rail is the `navigation` landmark (`Rail.md`); the conversation is `main`; a source beside it is a `complementary` region named by its title; the bar is a `header`. The rail's button is named "Conversations", `aria-haspopup="dialog"`, `aria-expanded`, with a tooltip; with `railNotice`, a decorative dot (its meaning in the description, never color alone; `CanvasText` in forced colors). Every target is 44 px.

## RTL

The whole composition mirrors: the rail at the right, a source at the left. The rail's button icon (a panel at the start) mirrors; Close does not.

## Copy keys

`rail.open`, `panel.close`.

## Tests

`WorkspaceFrame.test.tsx` (wide: navigation beside, no bar button, the source beside with focus moved and returned; narrow: the sheet from the bar, closing on a choice; the source as a sheet). `e2e/workspace.spec.ts` (over the whole window; the narrow sheet with Escape and focus return; the sheet from the right in Arabic; axe).
