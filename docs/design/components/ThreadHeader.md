# Component spec: Thread header

status: approved by the founders on 2026-12-06 with the Chat brief (`20-chat.md`, D34). Built 2026-12-06, in `src/components/thread-header/`, live in the design playground at `/preview#workspace`.
inputs: `20-chat.md` §5.3 and §11 (C14, C15); eulen-backend `ThreadResponse`; `ThreadList.md` (the shared menu)
unknowns: none

## Purpose and admission

**Used for:** the open thread's title and actions, in the workspace's bar.
**Not for:** a page title elsewhere, a dialog's title.

## Anatomy

The title (headline, SemiBold, cut at one line, secondary when untitled), a shared thread's members (an `AvatarGroup` the caller passes), and the thread menu (`sm`) for its creator.

## API

`title?` (null: "Untitled"), `newChat?` ("New chat", no menu), `members?`, `canManage?`, `onRename?`, `onArchive?`, `onShare?` (Share with a group: the creator, a private thread), `onUnshare?` (Stop sharing: the creator or the group's owner; `24-study-groups.md` §4.6), `onReviewMissed?` (Save what I missed: `29-flashcards.md` §4.10), `onMakeTask?` (where the plan includes it; `30-council-and-tasks.md` §7.1), `headingLevel?` (1; the playground lowers it to 2 inside its own outline).

## States

New chat; untitled; titled; renaming (the title becomes `InlineRename` at `md`); a member who did not create the thread sees no menu, except the group's owner, who sees Stop sharing.

## Behavior

Rename edits the title in place; when it ends focus returns to the heading, which takes focus for that moment only. Archive is the screen's (with Undo). The whole title shows in a tooltip only when it is cut.

## Motion

None.

## Sound

The menu as the Dropdown.

## Accessibility contract

The page's one `h1` in the app. The menu button is named "More options for {title}".

## RTL

Logical sides; the menu at the inline end.

## Copy keys

`threadHeader.newChat`; shares `threadList.untitled` and the thread menu's keys.

## Tests

`WorkspaceFrame.test.tsx` (rename in place with focus back on the heading; New chat and Untitled; no menu for a member).
