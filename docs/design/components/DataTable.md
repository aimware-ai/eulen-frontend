# Component spec: Data Table

status: approved by the founders on 2026-12-06 (D33). Built (founder instruction of 2026-12-03), in `src/components/data-table/`, live in the design playground at `/preview#data-table`.
inputs: founder instruction of 2026-12-03; `research/2026-12-03-data-table-modal-study.md`; FRONTEND_TECH_STACK.md §2, §3.7; `components/Checkbox.md`, `Input.md`, `Select.md`, `Dropdown.md`, `Badge.md`, `Button.md`; 09-motion.md §3–§5; 15-sound.md §4; CLAUDE.md §4–§6
unknowns: which product surfaces show tables first (03-ia-map.md); whether an unbounded list (usage history) needs virtualized rows, which waits for that surface (FRONTEND_TECH_STACK.md §3.7)
grounding: WCAG 2.2 (1.3.1, 1.3.2, 1.4.3, 1.4.10, 1.4.11, 2.1.1, 2.4.3, 2.4.7, 2.4.11, 2.5.8, 4.1.2, 4.1.3), WAI-ARIA table, `aria-sort`, `aria-rowcount`, HIG-LAYOUT

## Purpose and admission

**Used for:** records a student scans and compares: their readings, quizzes, sources, usage. Columns to sort, a search, filters, rows to select for an action, and pages.
**Not for:** a list of things to open (a list or cards); a layout grid; data with no columns worth comparing.
**Built on:** TanStack Table 9 (`useTable` with its sorting, filtering, global filtering, pagination, selection and column-visibility features and row models), drawn as a real `<table>`; the Input, Checkbox, Dropdown, Select, Badge, Spinner and button family for its controls.

## Anatomy

A toolbar (search · the caller's controls, such as facet filters · the columns menu at the inline end; while rows are selected, a selection bar in its place: clear · the count · the caller's actions) · the surface (an outline, or none) holding a scroll area and the table (a header row of sort buttons; rows; or one state row: loading, empty, no results, failure) · a footer (a summary or the selection count · rows per page · "Page N of M" · first, previous, next, last) · a polite status line, unseen.

## API

| Prop | Type | Default | Intent |
|---|---|---|---|
| `data`, `columns` | `TData[]`, `DataTableColumnDef<TData>[]` | required | columns from `createDataTableColumnHelper<TData>()`; `meta.label`, `meta.align: "end"` for numbers, `meta.width`; `sortFn: "text" \| "basic" \| "datetime"`; `filterFn: "oneOf"` for a facet filter; `enableHiding: false` to keep a column |
| `getRowId` | `(row) => string` | required | selection and the glide follow it |
| `label` | string | required | the table's accessible name |
| `variant` | `outline`, `plain` | `outline` | `plain` inside another surface |
| `density` | `default`, `compact` | `default` | 44 or 2.25 rem rows; a row with a checkbox stays 44 |
| `striped` | boolean | `false` | every other row shaded, for long rows of numbers |
| `maxHeight` | CSS length | — | the body scrolls under a header that stays |
| `search` | boolean | `false` | a search over every text and number column; Escape clears it |
| `renderToolbar` | `(table) => node` | — | controls after the search, such as `DataTableFacetFilter` |
| `columnsMenu` | boolean | `false` | show and hide columns; the last visible one stays |
| `selectable`, `rowLabel` | `true`, `(row) => string` | — | a checkbox per row, named "Select {name}", and one for the page |
| `renderSelectionActions` | `(selected, clear) => node` | — | actions for the selected rows, in the toolbar's place |
| `pagination` | boolean or `{ pageSize, pageSizes }` | — | 10 a page; `pageSizes` `[10, 20, 50]`, `[]` hides the select |
| `status`, `onRetry` | `idle`, `pending`, `failure`; `() => void` | `idle` | the shared state model (12-design-system.md §2); failure offers "Try again" |
| `empty` | `{ title, description, action }` | "Nothing here yet" | what belongs here and the next step |
| `manual` | `{ rowCount }` | — | server mode: the caller sorts, searches and pages, through the `on…Change` callbacks |
| `sorting`, `globalFilter`, `columnFilters`, `rowSelection`, `columnVisibility`, `paginationState` with their `on…Change`; `defaultSorting`, `defaultColumnVisibility` | TanStack state | — | each controlled when set, kept inside otherwise |

`DataTableFacetFilter`: `table`, `column`, `title`, `options: { value, label? }[]`. A Dropdown of checkbox rows, each with its count among the rows the search and the other filters leave (TanStack's faceted row model); on a server, where only one page is in hand, no counts are shown. "Clear filter" once one is chosen; the trigger shows the number chosen in a Badge and is named "Kind 2 chosen".

**Pages.** A new search or filter returns to the first page, and so does a new order on a server. A caller that holds the page (`paginationState`) moves it itself, so one change is one request. Rows that change (one archived, the language switched) keep the student on their page; if the last page empties, the table steps back to the page that is now last. The rows-per-page select always offers the page's own size.

**Selection.** The count and the actions cover the selected rows the search and filters leave: a row the student cannot see is never acted on. On a server only the rows in hand can be named, so another page, order, search or filter starts with nothing selected.

## States

| State | What shows |
|---|---|
| Rows | the rows of this page |
| Sorted | the header's arrow points the way (up ascending, down descending); a second sorted column shows its position; `aria-sort` on the first |
| Selected | the row in `color.fill`; the header box ticked, or mixed for some; the footer and the selection bar count the selected rows the search and filters leave |
| Pending, no rows yet | the ring spinner and "Loading rows…" in place, keeping about five rows of room; `aria-busy` |
| Pending, rows shown (server) | the rows stay; a spinner beside the footer's summary; `aria-busy` |
| Failure | a warning glyph, "These rows didn't load", "Check your connection, then try again.", and "Try again"; the footer's summary is left out; announced as an alert |
| Empty | an icon, the caller's title and description, and its one action |
| No results | "No results for “{query}”" or "No rows match these filters", a hint, and "Clear search", "Clear filters" or both; focus returns to the search |

## Narrow widths

The table scrolls sideways inside its own box; the page never does. The checkbox column and the first column hold to the inline start, in their row's color, and draw a hairline at their edge once the rest has moved under them. Text wraps only between words, numbers never, and the held column keeps at least 9 rem. The scroll area takes a tab stop while the table is larger than it (a control's hit area reaching past the last row does not count), and is then a region named like the table, so the keyboard can move it. Checked at 390 and 320 px in both directions (`e2e/data-table-modal.spec.ts`). A data table may scroll in two dimensions under WCAG 1.4.10's exception for content that needs it.

## Measurements

Header 44 px (the sort buttons are drawn 2 rem and answer to the whole height), `footnote` 600 in secondary; rows 44 px (`compact` 2.25 rem), `subhead`; cells padded 0.75 rem (0.5 rem compact), 1 rem at the table's edges (0.25 rem when `plain`); hairlines between rows; the outline is `--radius-card`. Toolbar and footer use the `sm` button and field (2 rem drawn, 44 px targets); the search is 12 to 18 rem wide; the footer text `footnote`, secondary, in tabular figures.

## Motion

| Moment | Values | Reduced form |
|---|---|---|
| The order changes (a sort, rows removed, a filter closing a gap) | rows that stayed glide from where they were drawn to their new place: `motion.reorder`, 320 ms, ease-out cubic `(0.33, 1, 0.68, 1)`; a row from far away starts just past the visible edge | instant |
| Rows arrive (another page, rows after loading) | they appear in place (change in place, 09-motion.md §4.2): a fade would draw their text below its contrast while it ran | — |
| Rows leave | at once: the table never shows stale rows | — |
| Hover, selection, sort button | color only, `motion.feedback` | instant |

The glide is driven by Motion's `animate` on a number, and each row is drawn from it; when the move completes the row's style is removed, so no row is left holding a transform (which would pin its sticky cells to the row). A change during a glide starts from where each row is drawn (M7). The first render never animates.

## Sound

| Moment | Cue |
|---|---|
| A sort header pressed | `tap`, subtle |
| A row's or the page's checkbox | the Checkbox's `toggle`, back when it clears |
| Previous, next, first, last page | `navigate`, subtle, back or forward (15-sound.md §4: pagination), in place of the button's tap |
| Typing in the search, and clearing it | `type` and `close`, subtle, from the Search field |
| Filters, columns menu, rows per page | the Dropdown's and the Select's own cues |
| Try again, clear search, selection actions | their buttons' cues |

## Accessibility contract

- **Role and name:** a `<table>` named by `label`; `<th scope="col">` headers; a sortable header holds a `<button>` named by its words, and the first sorted column carries `aria-sort`.
- **Announcements:** three polite `<output>`s, so each change is said once: the order ("Sorted by {column}, ascending order"), the count while searching or filtering ("{count} results"; a keystroke re-reads the count, not the order), and "Loading rows…". A failure is an alert.
- **Selection:** each box is named "Select {row name}" by `rowLabel`; the page's box "Select every row on this page", mixed for some.
- **Server mode:** while rows show, `aria-rowcount` is every row plus the header and each row has its `aria-rowindex`; a loading, empty or failure row carries neither.
- **Keyboard:** Tab reaches the search, the filters, the columns menu, each sort button, each checkbox, the scroll area when it scrolls, and the footer's controls, in reading order; Enter or Space sorts (Shift adds a column); Escape clears the search.
- **Focus:** clearing a search from the no-results state returns focus to the search; a row reached by keyboard is never hidden under the header (`scroll-padding`).
- **Direction:** each cell's content resolves its own direction (`dir="auto"`) while keeping the table's alignment; numbers keep to the logical end; the page arrows mirror in RTL; the sort arrows (vertical) do not.
- **Forced colors:** the outline and hairlines in `CanvasText`, selected rows in `Highlight` with `HighlightText`, kept from the system's text backplate (`forced-color-adjust: none`), which would cover their words with `Canvas`; focus in `Highlight`.
- **Targets:** every control 44 px.

## Copy keys

`dataTable.*`: search, columns, selection, rows, range, page, page size, page buttons, sorted, results, loading, empty, no results (search, filters, hints), clear, failure, retry, filter chosen and clear. Ranges and counts are ICU plurals with all six Arabic forms, in the interface's digits.

## Tests

`DataTable.test.tsx`: name and headers; sorting with `aria-sort` and its announcement; numbers largest first; search with its count, no results, clear and focus, Escape; selection by name, mixed and all, the selection bar and its actions; paging with ranges and limits, and its `navigate` cue; Arabic digits and plurals; the facet filter with counts and its named trigger; the columns menu; pending, failure with retry, empty; server mode handing over sorting and paging, one callback per change when the caller holds the page; facet counts after a search; the page kept when rows change and stepped back when the last page empties; selection counted and acted on only among the rows the search leaves; the order and the count in separate live regions; the page's own size offered; new columns read every row again. `e2e/data-table-modal.spec.ts`: the glide runs and leaves no transform, and is instant when reduced; keyboard selection, archive and undo; facet filter, no results and clear; the columns menu; the header that stays; the states; server paging, failure and retry, and a server sort from the first page; 320 px in both directions with the held column; axe in both languages.

## Owner and version introduced

Introduced on 2026-12-03; approved by the founders on 2026-12-06 (D33); owned by the frontend design system.
