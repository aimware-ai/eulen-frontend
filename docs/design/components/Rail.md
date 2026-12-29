# Component spec: Rail

status: approved by the founders on 2026-12-06 with the Chat brief (`20-chat.md`, D34). Built 2026-12-06, in `src/components/rail/`, live in the design playground at `/preview#workspace`.
inputs: `20-chat.md` §4.3 and §5.1; blueprint §4 and §4.6 (the surfaces; a surface the plan's entitlements leave out is absent); `19-workspace-architecture.md` §3; `09-motion.md` §4.10 (D31)
unknowns: none

## Purpose and admission

**Used for:** the workspace's navigation: New chat, the surfaces, the threads, the account; and the staff admin's, which has no New chat and no threads (`56-admin.md` §2).
**Not for:** navigation inside a surface (Tabs), a page's own menu.

## Anatomy

Top to bottom: the mark leading home with the name "Eulen" beside it (`16-brand.md` §2.1; beside the content only, after the frame's corner button), New chat (a ghost button with a plus, full width, its words at the start), the surfaces (rows of 44 px with an 1.125 rem icon and a label), a visually hidden heading "Conversations", the thread list (`ThreadList.md`), and the account at the foot behind a hairline (§Account). The rail stands on its own ground, `color.rail`, a step from the page's (slightly darker in light, noticeably lighter in dark), and what rests on a fill inside it (the current surface, a row under the pointer, the account under the pointer) takes `color.rail.fill` (`06-color.md` §3).

## API

`home?`, `newChatHref?` (without it there is no New chat), `onNewChat?`, `surfaces: { id, label, icon, href, current?, badge?, shortcut?, group? }[]` (`group`: the kind of place, "find", "chat", "material", "together", "updates"; a row whose group differs from the one before starts after `--space-3`, by proximity alone, in one list for assistive technology; added 2026-12-14, `20-chat.md` §5.1) (`badge`: `{ count, label }`, a count at the row's end, "99+" beyond 99, drawn only above zero and read with the row's name through `label`, as "Notifications 3 new notifications"; added 2026-12-09 for `27-notifications.md`), (`shortcut`: `{ shown, aria }`, a `Kbd` at the row's end while the row is pointed at or focused, and the link's `aria-keyshortcuts`; the app handles the key; added 2026-12-23, `20-chat.md` H8), (the workspace passes, in order: Search (current on the search and archive pages); Chat, the Dashboard; the Library, the Writer, Flashcards; Tasks, Study groups; Notifications, Institution, each where the plan or account has it, `20-chat.md` §5.1), `renderLink?` (the router's link), `onNavigate?(id)`, `threads?` (without them there is no Conversations heading), `account?` (the account menu, with `RailAccount` as its trigger). `RailAccount`: `avatar`, `name`, and the props and ref a Base UI trigger passes it.

## Account

One row: the account's capsule, taking the room, then two shortcuts, each an icon button (2.25 rem drawn, 44 px to press, 0.5 rem apart) with a tooltip: **the appearance** (a moon in light, a sun in dark; it switches from what is on screen now to the other, kept on the device as the choice in Settings is; "Match this device" stays in Settings) and **Settings** (a link to `/settings`). The capsule is pill-shaped, at least 44 px tall: the account's avatar (`sm`, 2 rem) and then its name (body, SemiBold, cut at one line), aligned from the inline start, so it reads from the left in English and from the right in Arabic, as the rows above it do. The fill on hover and while its menu is open; the focus ring inside it. The avatar is decorative (the name beside it names the button); the name resolves its own direction. Added 2026-12-06 at the founders' review of the design, replacing a centered name with no picture.

## States

| Surface row | Drawn |
|---|---|
| Rest | text primary, icon secondary |
| Current | the fill, SemiBold, icon primary, `aria-current="page"` |
| Hover or focus | the sliding highlight beneath it (D31) |
| With a count | a small `primary` Badge at the row's inline end; the row's name gains the count's words |

Only the surfaces the plan has are passed: a capability the plan does not have is absent, never greyed (blueprint §4.6).

## Behavior

New chat leads to `/`; when a new chat is already open the screen moves focus to its composer (`onNewChat`). A surface or a thread chosen reports `onNavigate`, so the rail's sheet closes.

## Motion

The sliding highlight (`09-motion.md` §4.10). Nothing else moves.

## Sound

New chat `navigate` (the ButtonLink's own); a surface `navigate`, subtle; the appearance shortcut `toggle`; the Settings shortcut `navigate` (the ButtonLink's own).

## Accessibility contract

One `navigation` landmark named "Workspace". The surfaces are a list of links; the threads follow under a visually hidden `h2`. Every row is 44 px; focus shows the ring inside the row. Forced colors: the current row gets a `Highlight` outline.

## RTL

At the inline end of the page in Arabic. Icons do not mirror (none is directional).

## Copy keys

`rail.label`, `rail.newChat`, `rail.threads`, `rail.appearance.dark`, `rail.appearance.light`, `app.settings`. Surface names are the caller's.

## Tests

`Rail.test.tsx` (a count read with the row's name, capped, absent at zero); `WorkspaceFrame.test.tsx` (the landmark, the current surface, New chat); `e2e/workspace.spec.ts` (axe in both languages).
