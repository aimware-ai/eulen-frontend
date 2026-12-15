# Component spec: Paged list

status: built 2026-12-09 for Council's past sessions and the tasks' lists (`30-council-and-tasks.md` §5.1, §6.2, §6.4) under the founders' delivery assignment of that day; implemented in `src/components/paged-list/`.
inputs: `FRONTEND_TECH_STACK.md` §3.7 (virtualization of any list without a fixed bound); the Library's list (`src/features/library/LibraryList.tsx`), whose drawing it generalizes; `08-interaction.md` (waiting and failing).

## Purpose and admission

**Used for:** a list of rows read a page at a time from a cursor, with no total, inside a page that scrolls: the tasks, a task's history (and, until D40, Council's past sessions).
**Not for:** the conversation (the Message list), the thread list (its own keyboard model and day groups), a list the caller knows is short.

## Anatomy

| Part | What it is |
|---|---|
| List | a `ul` named by `label`, as tall as every row together; only rows in and near the view are drawn |
| Row | an `li` with a hairline under it, 44 px tall at least; its content is the caller's (usually one link and its details) |
| Loading more | "Loading more" with the spinner, after the last row, while the next page comes |
| More failed | the caller's words, with Try again, as an alert |

## API

`items`, `getKey(item)`, `renderRow(item)`, `label`, `scroller` (the page that scrolls), `estimate` (a row's height before it is measured), `hasMore`, `loadingMore`, `moreFailed`, `onLoadMore`, `words: { loadingMore, moreFailed, tryAgain }`.

## Behavior

- The next page is asked for when the last drawn row is within ten of the end, and never while one is on its way or after one failed (Try again asks again).
- Each row is measured as drawn, so rows of any height place correctly in both directions.
- Each row carries `aria-posinset` and `aria-setsize` (−1 while more remain), so a screen reader says where it is in the whole list.

## Accessibility

The list's name is the caller's. Rows hold their own focusable content; the list adds no tab stops. Loading more is an `output`, read politely; a failure is an alert.
