# Component spec: Thread list (with the thread menu)

status: approved by the founders on 2026-12-06 with the Chat brief (`20-chat.md`, D34). Built 2026-12-06, in `src/components/thread-list/`, live in the design playground at `/preview#workspace` and `/preview#thread-list`.
inputs: `20-chat.md` §5.2 and §11 (C15, D5); `19-workspace-architecture.md` §6 (W3, the opaque cursor) and §11 (W6); eulen-backend `ThreadResponse` (`title` null until named, `creator_user_id`, `study_group_id`) and `ThreadPatch` (`title`, 1–80 characters); `FRONTEND_TECH_STACK.md` §3.7; `08-interaction.md` §3, §7
unknowns: none

## Purpose and admission

**Used for:** the rail's threads, most recent activity first.
**Not for:** search results (the Library brief designs search across threads and the Library, D5), a Data Table of records.

## Anatomy

| Part | What it is |
|---|---|
| Group label | an `h3` in the secondary footnote: Today, Yesterday, Previous 7 days, Previous 30 days, then the month (with its year when not this year) |
| Row | 44 px at least, 10 px corners: the title cut at one line; a group mark for a shared thread; the spinner while a turn answers; the More button |
| Current row | the fill, SemiBold, `aria-current="page"` |
| More (`ThreadMenu`) | an `xs` ghost icon button opening Rename and Archive for the thread's creator, and Ask Council about this and Make this a task where the plan includes them (`28-council-and-tasks.md` §7.1, added 2026-12-09); shown when it holds at least one item |
| Loading more | a spinner row with "Loading more conversations" |

## API

`ThreadList`: `items: { id, title, lastActivityAt, shared?, answering?, canManage? }[]`, `status: "loading" | "ready" | "failed"`, `currentId?`, `getHref(id)`, `renderLink?`, `onNavigate?`, `onRename(id, title)`, `onArchive(id)`, `hasMore?`, `loadingMore?`, `onLoadMore?`, `failure?: { reference?, onRetry }`, `moreFailure?: { onRetry }`, `offline?`, `now?`, `timeZone?`. `onAskCouncil?(id)`, `onMakeTask?(id)` (on the list, offered per row). `ThreadMenu`: `title`, `onRename?`, `onArchive?`, `onAskCouncil?`, `onMakeTask?`, `onShare?`, `onUnshare?` (each item shown when given; the header passes the sharing ones, `24-study-groups.md` §4.6), `tabIndex?`, `size?`. `groupOf(moment, now, timeZone?)`.

## States

| State | Shown |
|---|---|
| Loading | six placeholder rows; "Loading your conversations" read once |
| Empty | "Your conversations will appear here." (New chat above is the action) |
| Failed | a state message: "Couldn't load your conversations.", Try again, the reference |
| Ready | the groups and rows |
| Loading more | the spinner row; the list is `aria-busy` |
| A later page failed | "Couldn't load older conversations." with Try again at the list's end (an alert); nothing more is asked for on its own |
| Offline with more | "You're offline. Older conversations will load when you're back online."; nothing is asked for |
| Renaming | the row's title becomes `InlineRename` |

## Behavior

- **Groups** come from `last_activity_at` in the student's time zone and calendar (`groupOf`); a moment ahead of the clock counts as today.
- **One tab stop:** the current thread, or the one last focused, or the first. ArrowUp, ArrowDown, Home and End move between threads (scrolling the virtualized list so the target is drawn); Tab moves from a thread to its More button and on out.
- **More** is always visible under a coarse pointer; under a fine one, on hover, focus within, the current row, and while its menu is open. The open thread's header holds the same menu.
- **Rename** in place: Enter saves, leaving saves a change, Escape restores; after Enter or Escape focus returns to the thread, after a click elsewhere it stays there.
- **Archive** acts at once (the screen offers Undo in a toast, W6); focus moves to the thread that takes its place, or the one before it at the end, or to the empty list's words when it was the last.
- **A link opened in another tab** (Ctrl, Cmd, Shift or the middle button) reports no choice and plays no sound: this page did not change.
- **The next page** is asked for once as the end comes within six entries, and again only after more threads arrive; not while offline.
- **The full title** shows in a tooltip only when the row cuts it, measured before paint so the first focus or hover has it.

## Motion

The sliding highlight beneath the rows (D31, `09-motion.md` §4.10), placed by offset so it can measure them. A thread moving to the top re-renders in place: no motion (`20-chat.md` §7).

## Sound

A thread chosen `navigate`, subtle; Archive `close`, subtle; the menu as the Dropdown.

## Accessibility contract

Rows are links; group labels are `h3`; the link's name is the title, then "Shared with a study group" and "Answering now" as separate words; "Untitled" for an unnamed thread, never an invented title. The More button is named "More options for {title}". Forced colors: the current row a `Highlight` outline, a hovered row a `CanvasText` outline.

## RTL

Mirrors with the rail. Arabic group labels take Arabic's plurals and digits ("آخر ٧ أيام", "آخر ٣٠ يومًا").

## Copy keys

`threadList.untitled`, `.shared`, `.answering`, `.group.today`, `.group.yesterday`, `.group.recent`, `.loading`, `.failed`, `.retry`, `.empty`, `.loadingMore`, `.offlineMore`, `.moreFailed`; `threadMenu.more`, `.moreShort`, `.rename`, `.archive`, `.titleLabel`.

## Tests

`ThreadList.test.tsx` (groups and time zones; names; menu only for the creator; the tab stop and keys; rename and archive focus; sound; Arabic groups; paging, offline, loading, failed, empty). `e2e/workspace.spec.ts` (keys, rename, archive and Undo in a real browser).
