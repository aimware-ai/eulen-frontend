import {
  type Column,
  type ColumnDef,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  FlexRender,
  filterFn_includesString,
  globalFilteringFeature,
  metaHelper,
  type PaginationState,
  type ReactTable,
  type Row,
  type RowData,
  type RowSelectionState,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  type SortingState,
  sortFn_basic,
  sortFn_datetime,
  tableFeatures,
  type Updater,
  useTable,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Inbox,
  ListFilter,
  Search,
  SearchX,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { useOverflow } from "../../lib/layout/overflow";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue, soundInput } from "../../lib/sound/sound";
import { Badge } from "../badge/Badge";
import { Button, IconButton } from "../button/Button";
import { Checkbox } from "../checkbox/Checkbox";
import {
  Dropdown,
  DropdownCheckboxItem,
  DropdownContent,
  DropdownGroup,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
} from "../dropdown/Dropdown";
import { Input } from "../input/Input";
import { Select } from "../select/Select";
import { Spinner } from "../spinner/Spinner";
import { useRowGlide } from "./glide";
import "./data-table.css";

/**
 * Data Table: rows of records to scan, sort, search, filter, select and page through
 * (docs/design/components/DataTable.md). Built on TanStack Table 9 for the state and the row models,
 * drawn as a real `<table>` in Eulen's tokens, with Eulen's Input, Checkbox, Dropdown, Select and button
 * family for its controls. Rows glide to their new place when the order changes.
 */

// ---------- Columns and features ----------

/** What a column says about itself through `meta`. */
export interface DataTableColumnMeta {
  /** The column's name in the columns menu and in announcements. Defaults to a string `header`. */
  label?: string;
  /** `end` for numbers: the cell and its header keep to the inline end, with tabular figures. */
  align?: "start" | "end";
  /** A CSS width for the column, in rem so it grows with text ("8rem"). */
  width?: string;
}

/** Text sorts by the reader's alphabet in either script, and "Chapter 10" after "Chapter 9". */
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function textOf(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function sortFn_text<TRow extends { getValue: (columnId: string) => unknown }>(
  rowA: TRow,
  rowB: TRow,
  columnId: string,
): number {
  return collator.compare(textOf(rowA.getValue(columnId)), textOf(rowB.getValue(columnId)));
}

/** Keeps the rows whose value is one of the chosen values; no choice keeps every row. */
const filterFn_oneOf = Object.assign(
  (row: { getValue: (columnId: string) => unknown }, columnId: string, chosen: unknown) =>
    !Array.isArray(chosen) || chosen.length === 0 || chosen.includes(row.getValue(columnId)),
  { autoRemove: (chosen: unknown) => !Array.isArray(chosen) || chosen.length === 0 },
);

/**
 * Everything the table can do, wired once. Columns name their sort and filter functions by these keys:
 * `sortFn: "text" | "basic" | "datetime"`, `filterFn: "oneOf"` for a `DataTableFacetFilter`.
 */
export const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  columnVisibilityFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: { text: sortFn_text, basic: sortFn_basic, datetime: sortFn_datetime },
  filterFns: { includesString: filterFn_includesString, oneOf: filterFn_oneOf },
  columnMeta: metaHelper<DataTableColumnMeta>(),
});

export type DataTableFeatures = typeof dataTableFeatures;
// oxlint-disable-next-line typescript/no-explicit-any -- each column keeps its own value type, as TanStack's own column arrays do.
export type DataTableColumnDef<TData extends RowData> = ColumnDef<DataTableFeatures, TData, any>;
export type DataTableInstance<TData extends RowData> = ReactTable<DataTableFeatures, TData>;

/** A column helper bound to the table's features, so `meta`, `sortFn` and `filterFn` are typed. */
export function createDataTableColumnHelper<TData extends RowData>() {
  return createColumnHelper<DataTableFeatures, TData>();
}

function metaOf<TData extends RowData>(
  column: Column<DataTableFeatures, TData>,
): DataTableColumnMeta | undefined {
  return column.columnDef.meta;
}

/** The name a column goes by outside its header: `meta.label`, a string `header`, or its id. */
function columnLabel<TData extends RowData>(column: Column<DataTableFeatures, TData>) {
  const header = column.columnDef.header;
  return metaOf(column)?.label ?? (typeof header === "string" ? header : column.id);
}

// ---------- State ----------

function isUpdaterFunction<T>(updater: Updater<T>): updater is (previous: T) => T {
  return typeof updater === "function";
}

/** A slice of state that is controlled when its prop is set and kept here otherwise. */
function useSlice<T>(value: T | undefined, initial: T, onChange?: (value: T) => void) {
  const [own, setOwn] = useState(initial);
  const current = value === undefined ? own : value;
  const set = (updater: Updater<T>) => {
    const next = isUpdaterFunction(updater) ? updater(current) : updater;
    if (value === undefined) setOwn(next);
    onChange?.(next);
  };
  return [current, set] as const;
}

// ---------- Props ----------

export const DATA_TABLE_VARIANTS = ["outline", "plain"] as const;
export const DATA_TABLE_DENSITIES = ["default", "compact"] as const;

/** `outline`, a hairline around the table (the default); `plain`, rows straight on the page. */
export type DataTableVariant = (typeof DATA_TABLE_VARIANTS)[number];
/** Rows of 44 px (`default`) or 36 px (`compact`, for scanning many; rows with a checkbox stay 44). */
export type DataTableDensity = (typeof DATA_TABLE_DENSITIES)[number];
/** The shared state model (12-design-system.md §2): `pending` while rows load, `failure` if they did not. */
export type DataTableStatus = "idle" | "pending" | "failure";

export interface DataTablePagination {
  /** Rows on a page. Default 10. */
  pageSize?: number;
  /** The choices of the rows-per-page select. Default `[10, 20, 50]`; an empty list hides it. */
  pageSizes?: readonly number[];
}

export interface DataTableEmpty {
  /** What belongs here ("No readings yet"). Default "Nothing here yet". */
  title?: string;
  /** How it gets here. */
  description?: string;
  /** The one next step, usually a button. */
  action?: ReactNode;
}

interface DataTableOwnProps<TData extends RowData> {
  data: TData[];
  columns: DataTableColumnDef<TData>[];
  /** A stable id for each row: selection and the glide follow it when rows change place. */
  getRowId: (row: TData) => string;
  /** The table's accessible name. */
  label: string;
  /** Default `outline`. */
  variant?: DataTableVariant;
  /** Default `default`. */
  density?: DataTableDensity;
  /** Shades every other row, for long rows of numbers. */
  striped?: boolean;
  /** Caps the height (a CSS length, in rem); the body scrolls under a header that stays. */
  maxHeight?: string;
  /** A search field that filters every column holding text or numbers. */
  search?: boolean;
  /** Controls after the search, given the table: `DataTableFacetFilter`s, a button. */
  renderToolbar?: (table: DataTableInstance<TData>) => ReactNode;
  /** A menu that shows and hides columns (those with `enableHiding: false` stay). */
  columnsMenu?: boolean;
  /** Splits the rows into pages. `true` uses the defaults. */
  pagination?: boolean | DataTablePagination;
  /** Default `idle`. */
  status?: DataTableStatus;
  /** With `status="failure"`: shows "Try again", which calls it. */
  onRetry?: () => void;
  /** What shows when there are no rows at all. A search or filter that matches nothing says so itself. */
  empty?: DataTableEmpty;
  /**
   * Server mode: sorting, searching, filtering and paging are the caller's. The table reports each
   * change through the `on…Change` callbacks; pass the current page as `data` and the total as `rowCount`.
   */
  manual?: { rowCount: number };
  sorting?: SortingState;
  defaultSorting?: SortingState;
  onSortingChange?: (sorting: SortingState) => void;
  globalFilter?: string;
  onGlobalFilterChange?: (filter: string) => void;
  columnFilters?: ColumnFiltersState;
  onColumnFiltersChange?: (filters: ColumnFiltersState) => void;
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: (selection: RowSelectionState) => void;
  columnVisibility?: ColumnVisibilityState;
  defaultColumnVisibility?: ColumnVisibilityState;
  onColumnVisibilityChange?: (visibility: ColumnVisibilityState) => void;
  paginationState?: PaginationState;
  onPaginationChange?: (pagination: PaginationState) => void;
  className?: string;
}

/** A selectable table names each row's checkbox by the row itself ("Select Photosynthesis"). */
type SelectionProps<TData extends RowData> =
  | {
      selectable?: false;
      rowLabel?: never;
      renderSelectionActions?: never;
    }
  | {
      /** A checkbox on every row, and one in the header for the rows on this page. */
      selectable: true;
      /** The row's name, for its checkbox ("Select {name}"). */
      rowLabel: (row: TData) => string;
      /** Actions for the selected rows; while rows are selected they take the toolbar's place. */
      renderSelectionActions?: (selected: TData[], clear: () => void) => ReactNode;
    };

export type DataTableProps<TData extends RowData> = DataTableOwnProps<TData> &
  SelectionProps<TData>;

const DEFAULT_PAGE_SIZES = [10, 20, 50] as const;

/** Keeps two words apart in an accessible name where the layout puts them in separate boxes. */
const NAME_SPACE = " ";

function joinClasses(...classes: (string | false | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

function widthStyle(width: string | undefined): CSSProperties | undefined {
  return width === undefined ? undefined : { inlineSize: width };
}

/** Paging sounds `navigate`, with its direction, in place of the button's tap (15-sound.md §4). */
function pageButton(move: () => void, direction: "forward" | "back") {
  return (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    cue("navigate", { input: soundInput(event), emphasis: "subtle", direction });
    move();
  };
}

// ---------- The table ----------

/**
 * A data table: sortable headers (Shift adds a second column), search, filters, selection with actions,
 * a columns menu and pagination, in the browser or on a server. Narrow screens scroll it sideways inside
 * its own box, with the first column held in place.
 */
export function DataTable<TData extends RowData>({
  data,
  columns,
  getRowId,
  label,
  variant = "outline",
  density = "default",
  striped = false,
  maxHeight,
  search = false,
  renderToolbar,
  columnsMenu = false,
  pagination,
  status = "idle",
  onRetry,
  empty,
  manual,
  sorting: sortingProp,
  defaultSorting = [],
  onSortingChange,
  globalFilter: globalFilterProp,
  onGlobalFilterChange,
  columnFilters: columnFiltersProp,
  onColumnFiltersChange,
  rowSelection: rowSelectionProp,
  onRowSelectionChange,
  columnVisibility: columnVisibilityProp,
  defaultColumnVisibility = {},
  onColumnVisibilityChange,
  paginationState: paginationProp,
  onPaginationChange,
  className,
  selectable = false,
  rowLabel,
  renderSelectionActions,
}: DataTableProps<TData>) {
  const intl = useIntl();
  const reduced = useReducedMotion();
  const pageSizeId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLTableSectionElement>(null);
  const scrolled = useScrolledInline(scrollRef);
  const tableRef = useRef<HTMLTableElement>(null);
  const overflow = useOverflow(scrollRef, tableRef);

  const paged = pagination !== undefined && pagination !== false;
  const pageOptions = typeof pagination === "object" ? pagination : {};
  const pageSizes = pageOptions.pageSizes ?? DEFAULT_PAGE_SIZES;

  const [page, setPage] = useSlice<PaginationState>(
    paginationProp,
    { pageIndex: 0, pageSize: pageOptions.pageSize ?? 10 },
    onPaginationChange,
  );
  // On a server, a new order or a new search starts again from the first page.
  const toFirstPage = () => {
    if (manual && page.pageIndex !== 0) setPage({ ...page, pageIndex: 0 });
  };
  const [sorting, setSortingSlice] = useSlice(sortingProp, defaultSorting, onSortingChange);
  const [globalFilter, setGlobalFilterSlice] = useSlice(globalFilterProp, "", onGlobalFilterChange);
  const [columnFilters, setColumnFiltersSlice] = useSlice<ColumnFiltersState>(
    columnFiltersProp,
    [],
    onColumnFiltersChange,
  );
  const [rowSelection, setRowSelection] = useSlice<RowSelectionState>(
    rowSelectionProp,
    {},
    onRowSelectionChange,
  );
  const [columnVisibility, setColumnVisibility] = useSlice(
    columnVisibilityProp,
    defaultColumnVisibility,
    onColumnVisibilityChange,
  );
  const setSorting = (updater: Updater<SortingState>) => {
    setSortingSlice(updater);
    toFirstPage();
  };
  const setGlobalFilter = (updater: Updater<string>) => {
    setGlobalFilterSlice(updater);
    toFirstPage();
  };
  const setColumnFilters = (updater: Updater<ColumnFiltersState>) => {
    setColumnFiltersSlice(updater);
    toFirstPage();
  };

  // TanStack memoizes its rows on `data` alone and caches each row's accessor values on the row
  // (table-core 9.3 createCoreRowModel, getValue). New columns (their accessors in another language,
  // say) must read every row again, so a new set of columns comes with a new array too.
  // oxlint-disable-next-line react/memo-dependencies, react-hooks/exhaustive-deps -- `columns` is the reason for the copy.
  const rowsSource = useMemo(() => [...data], [data, columns]);

  const table = useTable({
    features: dataTableFeatures,
    columns,
    data: rowsSource,
    getRowId: (row) => getRowId(row),
    state: {
      sorting,
      globalFilter,
      columnFilters,
      rowSelection,
      columnVisibility,
      // Without pagination one page holds every row.
      pagination: paged ? page : { pageIndex: 0, pageSize: Number.MAX_SAFE_INTEGER },
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnFiltersChange: setColumnFilters,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    ...(paged ? { onPaginationChange: setPage } : {}),
    globalFilterFn: "includesString",
    enableRowSelection: selectable,
    manualSorting: manual !== undefined,
    manualFiltering: manual !== undefined,
    manualPagination: manual !== undefined,
    ...(manual ? { rowCount: manual.rowCount } : {}),
    autoResetPageIndex: manual === undefined,
  });

  const rows = table.getRowModel().rows;
  const pending = status === "pending";
  const failed = status === "failure";
  const showRows = !failed && rows.length > 0;
  useRowGlide(body, showRows ? rows.map((row) => row.id).join("\n") : "", reduced);

  const visibleColumns = table.getVisibleLeafColumns();
  const span = visibleColumns.length + (selectable ? 1 : 0);
  const total = manual ? manual.rowCount : table.getFilteredRowModel().rows.length;
  const searching = globalFilter.trim() !== "";
  const filtering = searching || columnFilters.length > 0;
  const pageCount = Math.max(table.getPageCount(), 1);
  const selectedCount = Object.values(rowSelection).filter(Boolean).length;
  const allOnPage = rows.length > 0 && table.getIsAllPageRowsSelected();
  const someOnPage = table.getIsSomePageRowsSelected();
  const clearSelection = () => table.resetRowSelection(true);
  const showSelectionBar = renderSelectionActions !== undefined && selectedCount > 0;
  const toolbarContent = renderToolbar?.(table);
  const hasToolbar = search || toolbarContent !== undefined || columnsMenu;

  const clearSearchAndFilters = () => {
    setGlobalFilter("");
    setColumnFilters([]);
    searchRef.current?.focus();
  };

  // What changed, said once, politely: the order, how many rows a search found, a wait.
  const sortedColumn = sorting[0] ? table.getColumn(sorting[0].id) : undefined;
  const announcements = [
    sortedColumn
      ? intl.formatMessage(
          { id: "dataTable.sorted" },
          {
            column: columnLabel(sortedColumn),
            direction: sorting[0]?.desc ? "descending" : "ascending",
          },
        )
      : "",
    filtering && !pending ? intl.formatMessage({ id: "dataTable.results" }, { count: total }) : "",
    pending ? intl.formatMessage({ id: "dataTable.loading" }) : "",
  ].filter(Boolean);

  const firstRow = page.pageIndex * page.pageSize + 1;
  const lastRow = Math.min(firstRow + rows.length - 1, total);
  const summary = paged
    ? intl.formatMessage(
        { id: "dataTable.range" },
        { from: total === 0 ? 0 : firstRow, to: total === 0 ? 0 : lastRow, total },
      )
    : intl.formatMessage({ id: "dataTable.rows" }, { count: total });

  return (
    <div
      className={joinClasses("eulen-data-table", className)}
      data-variant={variant}
      data-density={density}
      data-selectable={selectable ? "" : undefined}
      data-striped={striped ? "" : undefined}
      data-reduced-motion={reduced ? "" : undefined}
    >
      {hasToolbar ? (
        <div className="eulen-data-table-toolbar">
          {showSelectionBar ? (
            <div className="eulen-data-table-selection">
              <IconButton
                variant="ghost"
                size="sm"
                label={intl.formatMessage({ id: "dataTable.clearSelection" })}
                onClick={clearSelection}
              >
                <X strokeWidth={2} />
              </IconButton>
              <span className="eulen-data-table-selection-count">
                {intl.formatMessage({ id: "dataTable.selected" }, { count: selectedCount })}
              </span>
              <div className="eulen-data-table-selection-actions">
                {renderSelectionActions(
                  table.getSelectedRowModel().rows.map((row) => row.original),
                  clearSelection,
                )}
              </div>
            </div>
          ) : (
            <div className="eulen-data-table-controls">
              {search ? (
                <div className="eulen-data-table-search">
                  <Input
                    ref={searchRef}
                    type="search"
                    size="sm"
                    aria-label={intl.formatMessage({ id: "dataTable.search" })}
                    placeholder={intl.formatMessage({ id: "dataTable.search.placeholder" })}
                    leadingIcon={<Search />}
                    value={globalFilter}
                    onValueChange={(value) => setGlobalFilter(value)}
                    onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
                      // Escape clears the search first; only an empty field lets it go further.
                      if (event.key === "Escape" && globalFilter !== "") {
                        event.preventDefault();
                        event.stopPropagation();
                        setGlobalFilter("");
                      }
                    }}
                  />
                </div>
              ) : null}
              {toolbarContent}
              {columnsMenu ? <ColumnsMenu table={table} /> : null}
            </div>
          )}
        </div>
      ) : null}

      <div className="eulen-data-table-surface">
        <div
          ref={scrollRef}
          className="eulen-data-table-scroll"
          style={maxHeight === undefined ? undefined : { maxBlockSize: maxHeight }}
          data-scrolled={scrolled ? "" : undefined}
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must be reachable by keyboard (WCAG 2.1.1).
          tabIndex={overflow.inline || overflow.block ? 0 : undefined}
        >
          <table
            ref={tableRef}
            className="eulen-data-table-table"
            aria-label={label}
            aria-busy={pending || undefined}
            aria-rowcount={manual ? manual.rowCount + 1 : undefined}
          >
            <thead className="eulen-data-table-head">
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {selectable ? (
                    <th scope="col" className="eulen-data-table-select" data-sticky="">
                      <Checkbox
                        size="sm"
                        aria-label={intl.formatMessage({ id: "dataTable.selectAll" })}
                        checked={allOnPage}
                        indeterminate={someOnPage && !allOnPage}
                        disabled={pending || failed || rows.length === 0}
                        onCheckedChange={(checked) => table.toggleAllPageRowsSelected(checked)}
                      />
                    </th>
                  ) : null}
                  {group.headers.map((header, index) => {
                    const column = header.column;
                    const meta = metaOf(column);
                    const sorted = column.getIsSorted();
                    const primary = sorting[0]?.id === column.id;
                    const sortIndex =
                      sorting.length > 1 && sorted !== false ? column.getSortIndex() + 1 : 0;
                    return (
                      <th
                        key={header.id}
                        scope="col"
                        colSpan={header.colSpan > 1 ? header.colSpan : undefined}
                        data-align={meta?.align}
                        data-sticky={index === 0 ? "" : undefined}
                        aria-sort={
                          primary && sorted !== false
                            ? sorted === "asc"
                              ? "ascending"
                              : "descending"
                            : undefined
                        }
                        style={widthStyle(meta?.width)}
                      >
                        {header.isPlaceholder ? null : column.getCanSort() ? (
                          <button
                            type="button"
                            className="eulen-data-table-sort"
                            data-sorted={sorted === false ? undefined : sorted}
                            onClick={(event) => {
                              column.getToggleSortingHandler()?.(event);
                              cue("tap", { input: soundInput(event), emphasis: "subtle" });
                            }}
                          >
                            <span className="eulen-data-table-sort-label">
                              <FlexRender header={header} />
                            </span>
                            <span className="eulen-data-table-sort-icon" aria-hidden="true">
                              {sorted === "asc" ? (
                                <ArrowUp strokeWidth={2} />
                              ) : sorted === "desc" ? (
                                <ArrowDown strokeWidth={2} />
                              ) : (
                                <ArrowUpDown strokeWidth={2} />
                              )}
                            </span>
                            {sortIndex > 0 ? (
                              <span className="eulen-data-table-sort-index" aria-hidden="true">
                                {intl.formatNumber(sortIndex)}
                              </span>
                            ) : null}
                          </button>
                        ) : (
                          <FlexRender header={header} />
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody ref={body} className="eulen-data-table-body">
              {failed ? (
                <StateRow span={span} kind="failure">
                  <TriangleAlert className="eulen-data-table-state-icon" aria-hidden="true" />
                  <div role="alert" className="eulen-data-table-state-text">
                    <p className="eulen-data-table-state-title">
                      {intl.formatMessage({ id: "dataTable.failure.title" })}
                    </p>
                    <p className="eulen-data-table-state-description">
                      {intl.formatMessage({ id: "dataTable.failure.description" })}
                    </p>
                  </div>
                  {onRetry ? (
                    <Button variant="outline" size="sm" onClick={onRetry}>
                      {intl.formatMessage({ id: "dataTable.retry" })}
                    </Button>
                  ) : null}
                </StateRow>
              ) : rows.length === 0 && pending ? (
                <StateRow span={span} kind="pending">
                  <Spinner />
                  <p className="eulen-data-table-state-description">
                    {intl.formatMessage({ id: "dataTable.loading" })}
                  </p>
                </StateRow>
              ) : rows.length === 0 && filtering ? (
                <StateRow span={span} kind="no-results">
                  <SearchX className="eulen-data-table-state-icon" aria-hidden="true" />
                  <div className="eulen-data-table-state-text">
                    <p className="eulen-data-table-state-title">
                      {searching
                        ? intl.formatMessage(
                            { id: "dataTable.noResults.search" },
                            { query: <bdi key="query">{globalFilter.trim()}</bdi> },
                          )
                        : intl.formatMessage({ id: "dataTable.noResults.filters" })}
                    </p>
                    <p className="eulen-data-table-state-description">
                      {intl.formatMessage({
                        id: searching
                          ? "dataTable.noResults.hint"
                          : "dataTable.noResults.filterHint",
                      })}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={clearSearchAndFilters}>
                    {intl.formatMessage({
                      id:
                        searching && columnFilters.length > 0
                          ? "dataTable.clearAll"
                          : searching
                            ? "dataTable.clearSearch"
                            : "dataTable.clearFilters",
                    })}
                  </Button>
                </StateRow>
              ) : rows.length === 0 ? (
                <StateRow span={span} kind="empty">
                  <Inbox className="eulen-data-table-state-icon" aria-hidden="true" />
                  <div className="eulen-data-table-state-text">
                    <p className="eulen-data-table-state-title">
                      {empty?.title ?? intl.formatMessage({ id: "dataTable.empty" })}
                    </p>
                    {empty?.description ? (
                      <p className="eulen-data-table-state-description">{empty.description}</p>
                    ) : null}
                  </div>
                  {empty?.action}
                </StateRow>
              ) : (
                rows.map((row, rowIndex) => (
                  <DataRow
                    key={row.id}
                    row={row}
                    position={manual ? page.pageIndex * page.pageSize + rowIndex + 2 : undefined}
                    selectable={selectable}
                    rowLabel={rowLabel}
                    disabled={pending}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {paged || selectable ? (
        <div className="eulen-data-table-footer">
          <span className="eulen-data-table-summary">
            {pending && rows.length > 0 ? <Spinner /> : null}
            {selectable && selectedCount > 0
              ? intl.formatMessage({ id: "dataTable.selected" }, { count: selectedCount })
              : // After a failure there are no rows to count: the table says what happened instead.
                failed
                ? null
                : summary}
          </span>
          {paged ? (
            <div className="eulen-data-table-pager">
              {pageSizes.length > 0 ? (
                <div className="eulen-data-table-page-size">
                  <span id={pageSizeId} aria-hidden="true">
                    {intl.formatMessage({ id: "dataTable.pageSize" })}
                  </span>
                  <Select
                    size="sm"
                    aria-label={intl.formatMessage({ id: "dataTable.pageSize" })}
                    value={String(page.pageSize)}
                    options={pageSizes.map((size) => ({
                      value: String(size),
                      label: intl.formatNumber(size),
                    }))}
                    onValueChange={(value) => {
                      if (value !== null) table.setPageSize(Number(value));
                    }}
                  />
                </div>
              ) : null}
              <span className="eulen-data-table-page">
                {intl.formatMessage(
                  { id: "dataTable.page" },
                  { page: page.pageIndex + 1, pages: pageCount },
                )}
              </span>
              <div className="eulen-data-table-page-buttons">
                <IconButton
                  variant="ghost"
                  size="sm"
                  label={intl.formatMessage({ id: "dataTable.firstPage" })}
                  disabled={!table.getCanPreviousPage()}
                  onClick={pageButton(() => table.firstPage(), "back")}
                >
                  <ChevronFirst className="eulen-icon-directional" strokeWidth={2} />
                </IconButton>
                <IconButton
                  variant="outline"
                  size="sm"
                  label={intl.formatMessage({ id: "dataTable.previousPage" })}
                  disabled={!table.getCanPreviousPage()}
                  onClick={pageButton(() => table.previousPage(), "back")}
                >
                  <ChevronLeft className="eulen-icon-directional" strokeWidth={2} />
                </IconButton>
                <IconButton
                  variant="outline"
                  size="sm"
                  label={intl.formatMessage({ id: "dataTable.nextPage" })}
                  disabled={!table.getCanNextPage()}
                  onClick={pageButton(() => table.nextPage(), "forward")}
                >
                  <ChevronRight className="eulen-icon-directional" strokeWidth={2} />
                </IconButton>
                <IconButton
                  variant="ghost"
                  size="sm"
                  label={intl.formatMessage({ id: "dataTable.lastPage" })}
                  disabled={!table.getCanNextPage()}
                  onClick={pageButton(() => table.lastPage(), "forward")}
                >
                  <ChevronLast className="eulen-icon-directional" strokeWidth={2} />
                </IconButton>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <output className="eulen-visually-hidden">{announcements.join(". ")}</output>
    </div>
  );
}

/** One row of data, with its checkbox when the table is selectable. */
function DataRow<TData extends RowData>({
  row,
  position,
  selectable,
  rowLabel,
  disabled,
}: {
  row: Row<DataTableFeatures, TData>;
  position: number | undefined;
  selectable: boolean;
  rowLabel: ((row: TData) => string) | undefined;
  disabled: boolean;
}) {
  const intl = useIntl();
  const selected = row.getIsSelected();
  return (
    <tr data-row-id={row.id} data-selected={selected ? "" : undefined} aria-rowindex={position}>
      {selectable ? (
        <td className="eulen-data-table-select" data-sticky="">
          <Checkbox
            size="sm"
            aria-label={intl.formatMessage(
              { id: "dataTable.selectRow" },
              { name: rowLabel?.(row.original) ?? row.id },
            )}
            checked={selected}
            disabled={disabled || !row.getCanSelect()}
            onCheckedChange={(checked) => row.toggleSelected(checked)}
          />
        </td>
      ) : null}
      {row.getVisibleCells().map((cell, index) => (
        <td
          key={cell.id}
          data-align={metaOf(cell.column)?.align}
          data-sticky={index === 0 ? "" : undefined}
        >
          {/* Each value reads in its own direction; the cell keeps the table's alignment. */}
          <span dir="auto">
            <FlexRender cell={cell} />
          </span>
        </td>
      ))}
    </tr>
  );
}

/** A whole-width row that says what the table is doing instead of showing rows. */
function StateRow({
  span,
  kind,
  children,
}: {
  span: number;
  kind: "pending" | "failure" | "empty" | "no-results";
  children: ReactNode;
}) {
  return (
    <tr className="eulen-data-table-state-row">
      <td colSpan={span}>
        <div className="eulen-data-table-state" data-kind={kind}>
          {children}
        </div>
      </td>
    </tr>
  );
}

/** True while the scroll area has moved from its start, so the held column draws its edge. */
function useScrolledInline(ref: RefObject<HTMLDivElement | null>): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    // scrollLeft is negative in a right-to-left box, so its size is what counts.
    const onScroll = () => setScrolled(Math.abs(element.scrollLeft) > 0.5);
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => element.removeEventListener("scroll", onScroll);
  }, [ref]);
  return scrolled;
}

// ---------- Toolbar controls ----------

function ColumnsMenu<TData extends RowData>({ table }: { table: DataTableInstance<TData> }) {
  const intl = useIntl();
  const hideable = table.getAllLeafColumns().filter((column) => column.getCanHide());
  return (
    <Dropdown>
      <DropdownTrigger size="sm" leadingIcon={<Columns3 />} className="eulen-data-table-columns">
        {intl.formatMessage({ id: "dataTable.columns" })}
      </DropdownTrigger>
      <DropdownContent width="14rem">
        <DropdownGroup label={intl.formatMessage({ id: "dataTable.columns.label" })}>
          {hideable.map((column) => (
            <DropdownCheckboxItem
              key={column.id}
              checked={column.getIsVisible()}
              // The last visible column stays: a table with no columns shows nothing to bring them back by.
              disabled={column.getIsVisible() && table.getVisibleLeafColumns().length === 1}
              onCheckedChange={(checked) => column.toggleVisibility(checked)}
            >
              {columnLabel(column)}
            </DropdownCheckboxItem>
          ))}
        </DropdownGroup>
      </DropdownContent>
    </Dropdown>
  );
}

export interface DataTableFacetOption {
  /** The column's value it keeps. */
  value: string;
  /** What the option says; defaults to the value. */
  label?: string;
}

export interface DataTableFacetFilterProps<TData extends RowData> {
  table: DataTableInstance<TData>;
  /** The column it filters. Give that column `filterFn: "oneOf"`. */
  column: string;
  /** The filter's name on its button ("Kind"). */
  title: string;
  options: readonly DataTableFacetOption[];
}

/**
 * A toolbar menu that keeps the rows whose `column` holds one of the checked values, with each value's
 * count among the rows the other filters leave.
 */
export function DataTableFacetFilter<TData extends RowData>({
  table,
  column: columnId,
  title,
  options,
}: DataTableFacetFilterProps<TData>) {
  const intl = useIntl();
  const column = table.getColumn(columnId);
  if (!column) return null;
  const value = column.getFilterValue();
  const chosen = Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
  const counts = new Map<unknown, number>();
  for (const row of table.getPreFilteredRowModel().rows) {
    const cell = row.getValue(columnId);
    counts.set(cell, (counts.get(cell) ?? 0) + 1);
  }
  const toggle = (option: string, checked: boolean) => {
    const next = checked ? [...chosen, option] : chosen.filter((item) => item !== option);
    column.setFilterValue(next.length > 0 ? next : undefined);
  };
  return (
    <Dropdown>
      <DropdownTrigger
        size="sm"
        leadingIcon={<ListFilter />}
        data-active={chosen.length > 0 || undefined}
      >
        {title}
        {/* A space, so the button is named "Kind 2 chosen". */}
        {chosen.length > 0 ? NAME_SPACE : null}
        {chosen.length > 0 ? (
          <Badge
            size="sm"
            variant="primary"
            count={chosen.length}
            label={intl.formatMessage({ id: "dataTable.filter.chosen" }, { count: chosen.length })}
          />
        ) : null}
      </DropdownTrigger>
      <DropdownContent align="start" width="15rem">
        <DropdownGroup label={title}>
          {options.map((option) => (
            <DropdownCheckboxItem
              key={option.value}
              checked={chosen.includes(option.value)}
              onCheckedChange={(checked) => toggle(option.value, checked)}
            >
              <span className="eulen-data-table-facet-row">
                <span dir="auto">{option.label ?? option.value}</span>
                {/* A space, so the row is named "Chemistry 2", not "Chemistry2". */}
                {NAME_SPACE}
                <span className="eulen-data-table-facet-count">
                  {intl.formatNumber(counts.get(option.value) ?? 0)}
                </span>
              </span>
            </DropdownCheckboxItem>
          ))}
        </DropdownGroup>
        {chosen.length > 0 ? (
          <>
            <DropdownSeparator />
            <DropdownItem inset onClick={() => column.setFilterValue(undefined)}>
              {intl.formatMessage({ id: "dataTable.filter.clear" })}
            </DropdownItem>
          </>
        ) : null}
      </DropdownContent>
    </Dropdown>
  );
}
