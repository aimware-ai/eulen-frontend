import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

// The table decides which cue to ask for; the sound layer decides whether it plays (15-sound.md §5).
const cues = vi.hoisted(() => [] as [string, Record<string, unknown> | undefined][]);
vi.mock("../../lib/sound/sound", () => ({
  cue: (name: string, options?: Record<string, unknown>) => cues.push([name, options]),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { createDataTableColumnHelper, DataTable, DataTableFacetFilter } =
  await import("./DataTable");

afterEach(() => {
  cues.length = 0;
});

interface Book {
  id: string;
  title: string;
  shelf: string;
  pages: number;
}

const BOOKS: Book[] = [
  { id: "b1", title: "Cells", shelf: "Biology", pages: 30 },
  { id: "b2", title: "Atoms", shelf: "Chemistry", pages: 12 },
  { id: "b3", title: "Rome", shelf: "History", pages: 48 },
  { id: "b4", title: "Bonds", shelf: "Chemistry", pages: 7 },
  { id: "b5", title: "Poems", shelf: "Literature", pages: 21 },
];

const column = createDataTableColumnHelper<Book>();
const COLUMNS = [
  column.accessor("title", { header: "Title", sortFn: "text", enableHiding: false }),
  column.accessor("shelf", { header: "Shelf", sortFn: "text", filterFn: "oneOf" }),
  column.accessor("pages", { header: "Pages", sortFn: "basic", meta: { align: "end" } }),
];

/** A column whose values carry a language tag, to tell one set of columns from another. */
function shelfIn(language: string) {
  return createDataTableColumnHelper<Book>().accessor((row) => `${language}:${row.shelf}`, {
    id: "shelf",
    header: "Shelf",
  });
}

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

/** The first cell of each body row, in order. */
function titles() {
  const body = screen.getAllByRole("rowgroup")[1];
  if (!body) throw new Error("no body");
  return within(body)
    .getAllByRole("row")
    .map((row) => within(row).getAllByRole("cell").at(-3)?.textContent);
}

describe("DataTable", () => {
  it("is a named table with column headers, rows and numbers at the inline end", () => {
    renderIn(<DataTable data={BOOKS} columns={COLUMNS} getRowId={(row) => row.id} label="Books" />);
    const table = screen.getByRole("table", { name: "Books" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent),
    ).toEqual(["Title", "Shelf", "Pages"]);
    expect(within(table).getAllByRole("row")).toHaveLength(6);
    expect(screen.getByRole("cell", { name: "30" })).toHaveAttribute("data-align", "end");
  });

  it("sorts from a header, marks it with aria-sort, and says so", async () => {
    const user = userEvent.setup();
    renderIn(<DataTable data={BOOKS} columns={COLUMNS} getRowId={(row) => row.id} label="Books" />);
    const header = screen.getByRole("columnheader", { name: "Title" });
    expect(header).not.toHaveAttribute("aria-sort");

    await user.click(screen.getByRole("button", { name: "Title" }));
    expect(header).toHaveAttribute("aria-sort", "ascending");
    expect(titles()).toEqual(["Atoms", "Bonds", "Cells", "Poems", "Rome"]);
    expect(screen.getByText("Sorted by Title, ascending order")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Title" }));
    expect(header).toHaveAttribute("aria-sort", "descending");
    expect(titles()).toEqual(["Rome", "Poems", "Cells", "Bonds", "Atoms"]);
    expect(cues.at(-1)?.[0]).toBe("tap");
  });

  it("sorts numbers by value, largest first on the first press", async () => {
    const user = userEvent.setup();
    renderIn(<DataTable data={BOOKS} columns={COLUMNS} getRowId={(row) => row.id} label="Books" />);
    await user.click(screen.getByRole("button", { name: "Pages" }));
    expect(titles()).toEqual(["Rome", "Cells", "Poems", "Atoms", "Bonds"]);
  });

  it("searches, says how many it found, and offers to clear a search that finds nothing", async () => {
    const user = userEvent.setup();
    renderIn(
      <DataTable data={BOOKS} columns={COLUMNS} getRowId={(row) => row.id} label="Books" search />,
    );
    const search = screen.getByRole("searchbox", { name: "Search the table" });
    await user.type(search, "chem");
    expect(titles()).toEqual(["Atoms", "Bonds"]);
    expect(screen.getByText("2 results")).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "zebra");
    // The query is isolated in its own direction (<bdi>), so the sentence spans two elements.
    expect(
      screen.getByText(
        (_, element) =>
          element?.tagName === "P" && element.textContent === "No results for “zebra”",
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(search).toHaveValue("");
    expect(search).toHaveFocus();
    expect(titles()).toHaveLength(5);
  });

  it("clears the search with Escape", async () => {
    const user = userEvent.setup();
    renderIn(
      <DataTable data={BOOKS} columns={COLUMNS} getRowId={(row) => row.id} label="Books" search />,
    );
    const search = screen.getByRole("searchbox");
    await user.type(search, "rome{Escape}");
    expect(search).toHaveValue("");
  });

  it("selects rows by name, all on a page, and shows a mixed state for some", async () => {
    const user = userEvent.setup();
    const archive = vi.fn<(ids: string[]) => void>();
    renderIn(
      <DataTable
        data={BOOKS}
        columns={COLUMNS}
        getRowId={(row) => row.id}
        label="Books"
        search
        selectable
        rowLabel={(row) => row.title}
        renderSelectionActions={(selected, clear) => (
          <button
            type="button"
            onClick={() => {
              archive(selected.map((book) => book.id));
              clear();
            }}
          >
            Archive
          </button>
        )}
      />,
    );
    const all = screen.getByRole("checkbox", { name: "Select every row on this page" });
    await user.click(screen.getByRole("checkbox", { name: "Select Rome" }));
    expect(all).toHaveAttribute("aria-checked", "mixed");
    // While rows are selected their actions take the toolbar's place.
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.getAllByText("1 row selected")).toHaveLength(2);

    await user.click(all);
    expect(all).toHaveAttribute("aria-checked", "true");
    expect(screen.getAllByText("5 rows selected")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Archive" }));
    expect(archive).toHaveBeenCalledWith(["b1", "b2", "b3", "b4", "b5"]);
    expect(all).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
  });

  it("pages, with a range in words and buttons that stop at the ends", async () => {
    const user = userEvent.setup();
    renderIn(
      <DataTable
        data={BOOKS}
        columns={COLUMNS}
        getRowId={(row) => row.id}
        label="Books"
        pagination={{ pageSize: 2, pageSizes: [] }}
      />,
    );
    expect(screen.getByText("1–2 of 5 rows")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("3–4 of 5 rows")).toBeInTheDocument();
    expect(cues.at(-1)).toEqual([
      "navigate",
      { input: "mouse", emphasis: "subtle", direction: "forward" },
    ]);

    await user.click(screen.getByRole("button", { name: "Last page" }));
    expect(screen.getByText("5–5 of 5 rows")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
    expect(titles()).toEqual(["Poems"]);
  });

  it("writes ranges and counts in Arabic digits, with Arabic plurals", () => {
    renderIn(
      <DataTable
        data={BOOKS}
        columns={COLUMNS}
        getRowId={(row) => row.id}
        label="كتب"
        pagination={{ pageSize: 2, pageSizes: [] }}
      />,
      "ar",
    );
    expect(screen.getByText("١–٢ من ٥ صفوف")).toBeInTheDocument();
    expect(screen.getByText("الصفحة ١ من ٣")).toBeInTheDocument();
  });

  it("filters by a column's values, with each value's count", async () => {
    const user = userEvent.setup();
    renderIn(
      <DataTable
        data={BOOKS}
        columns={COLUMNS}
        getRowId={(row) => row.id}
        label="Books"
        renderToolbar={(table) => (
          <DataTableFacetFilter
            table={table}
            column="shelf"
            title="Shelf"
            options={[{ value: "Biology" }, { value: "Chemistry" }]}
          />
        )}
      />,
    );
    // The filter, not the column's sort button of the same name.
    const trigger = screen.getByRole("button", { name: "Shelf", expanded: false });
    trigger.focus();
    await user.keyboard("{Enter}");
    const chemistry = await screen.findByRole("menuitemcheckbox", { name: "Chemistry 2" });
    await user.click(chemistry);
    expect(titles()).toEqual(["Atoms", "Bonds"]);
    expect(
      screen.getByRole("button", { name: "Shelf 1 chosen", expanded: true }),
    ).toBeInTheDocument();
  });

  it("hides a column from the columns menu, and keeps the one that cannot hide", async () => {
    const user = userEvent.setup();
    renderIn(
      <DataTable
        data={BOOKS}
        columns={COLUMNS}
        getRowId={(row) => row.id}
        label="Books"
        columnsMenu
      />,
    );
    const trigger = screen.getByRole("button", { name: "Columns" });
    trigger.focus();
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("menuitemcheckbox", { name: "Title" })).not.toBeInTheDocument();
    await user.click(await screen.findByRole("menuitemcheckbox", { name: "Pages" }));
    expect(screen.queryByRole("columnheader", { name: "Pages" })).not.toBeInTheDocument();
  });

  it("says when rows are loading, and keeps the table busy", () => {
    renderIn(
      <DataTable
        data={[]}
        columns={COLUMNS}
        getRowId={(row) => row.id}
        label="Books"
        status="pending"
      />,
    );
    expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");
    expect(screen.getAllByText("Loading rows…").length).toBeGreaterThan(0);
  });

  it("reports a failure as an alert, with a way to try again", async () => {
    const user = userEvent.setup();
    const retry = vi.fn<() => void>();
    renderIn(
      <DataTable
        data={[]}
        columns={COLUMNS}
        getRowId={(row) => row.id}
        label="Books"
        status="failure"
        onRetry={retry}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("These rows didn’t load");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("says what belongs in an empty table, apart from a search that found nothing", () => {
    renderIn(
      <DataTable
        data={[]}
        columns={COLUMNS}
        getRowId={(row) => row.id}
        label="Books"
        empty={{ title: "No books yet", action: <button type="button">Add a book</button> }}
      />,
    );
    expect(screen.getByText("No books yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add a book" })).toBeInTheDocument();
  });

  it("hands sorting and paging to the caller on a server, who holds the page", async () => {
    const user = userEvent.setup();
    const onSorting = vi.fn<(sorting: unknown) => void>();
    const onPaging = vi.fn<(paging: unknown) => void>();
    renderIn(
      <DataTable
        data={BOOKS.slice(2, 4)}
        columns={COLUMNS}
        getRowId={(row) => row.id}
        label="Books"
        manual={{ rowCount: 5 }}
        pagination={{ pageSizes: [] }}
        paginationState={{ pageIndex: 1, pageSize: 2 }}
        onSortingChange={onSorting}
        onPaginationChange={onPaging}
      />,
    );
    // The page as given, not sorted again here.
    expect(titles()).toEqual(["Rome", "Bonds"]);
    expect(screen.getByText("3–4 of 5 rows")).toBeInTheDocument();
    expect(screen.getByRole("table")).toHaveAttribute("aria-rowcount", "6");

    await user.click(screen.getByRole("button", { name: "Title" }));
    expect(onSorting).toHaveBeenCalledWith([{ id: "title", desc: false }]);
    // The caller holds the page, so it moves it with the new order: one change, one request.
    expect(onPaging).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(onPaging).toHaveBeenCalledWith({ pageIndex: 2, pageSize: 2 });
  });

  it("counts a facet's values among the rows the search leaves", async () => {
    const user = userEvent.setup();
    renderIn(
      <DataTable
        data={BOOKS}
        columns={COLUMNS}
        getRowId={(row) => row.id}
        label="Books"
        search
        renderToolbar={(table) => (
          <DataTableFacetFilter
            table={table}
            column="shelf"
            title="Shelf"
            options={[{ value: "History" }, { value: "Chemistry" }]}
          />
        )}
      />,
    );
    await user.type(screen.getByRole("searchbox"), "rome");
    const trigger = screen.getByRole("button", { name: "Shelf", expanded: false });
    trigger.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("menuitemcheckbox", { name: "History 1" })).toBeInTheDocument();
    expect(screen.getByRole("menuitemcheckbox", { name: "Chemistry 0" })).toBeInTheDocument();
  });

  it("keeps the page when its rows change, and steps back when the last page empties", async () => {
    const user = userEvent.setup();
    const props = {
      columns: COLUMNS,
      getRowId: (row: Book) => row.id,
      label: "Books",
      pagination: { pageSize: 2, pageSizes: [] },
    };
    const { rerender } = renderIn(<DataTable {...props} data={BOOKS} />);
    const next = screen.getByRole("button", { name: "Next page" });
    await user.click(next);
    await user.click(next);
    expect(screen.getByText("5–5 of 5 rows")).toBeInTheDocument();

    rerender(
      <I18nProvider locale="en">
        <DataTable {...props} data={BOOKS.filter((book) => book.id !== "b1")} />
      </I18nProvider>,
    );
    // The last page had one row; with one row fewer it is gone, so the table shows the new last page.
    expect(screen.getByText("3–4 of 4 rows")).toBeInTheDocument();

    rerender(
      <I18nProvider locale="en">
        <DataTable {...props} data={BOOKS.filter((book) => book.id !== "b2")} />
      </I18nProvider>,
    );
    expect(screen.getByText("3–4 of 4 rows")).toBeInTheDocument();
  });

  it("counts and acts on the selected rows the search leaves, never hidden ones", async () => {
    const user = userEvent.setup();
    const archive = vi.fn<(ids: string[]) => void>();
    renderIn(
      <DataTable
        data={BOOKS}
        columns={COLUMNS}
        getRowId={(row) => row.id}
        label="Books"
        search
        selectable
        rowLabel={(row) => row.title}
        renderSelectionActions={(selected) => (
          <button type="button" onClick={() => archive(selected.map((book) => book.id))}>
            Archive
          </button>
        )}
      />,
    );
    await user.click(screen.getByRole("checkbox", { name: "Select Rome" }));
    await user.click(screen.getByRole("checkbox", { name: "Select Atoms" }));
    expect(screen.getAllByText("2 rows selected")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Clear selection" }));
    await user.type(screen.getByRole("searchbox"), "rome");
    await user.click(screen.getByRole("checkbox", { name: "Select Rome" }));
    expect(screen.getAllByText("1 row selected")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Archive" }));
    expect(archive).toHaveBeenCalledWith(["b3"]);
  });

  it("says the order and the count from their own live regions", async () => {
    const user = userEvent.setup();
    renderIn(
      <DataTable data={BOOKS} columns={COLUMNS} getRowId={(row) => row.id} label="Books" search />,
    );
    await user.click(screen.getByRole("button", { name: "Title" }));
    await user.type(screen.getByRole("searchbox"), "o");
    const regions = screen.getAllByRole("status");
    const sort = regions.find((region) => region.textContent?.startsWith("Sorted by"));
    const count = regions.find((region) => region.textContent?.endsWith("results"));
    expect(sort).toHaveTextContent("Sorted by Title, ascending order");
    // "o" is in four titles and in "Biology".
    expect(count).toHaveTextContent("5 results");
    expect(sort).not.toBe(count);
  });

  it("offers the page's own size even when the list leaves it out", () => {
    renderIn(
      <DataTable
        data={BOOKS}
        columns={COLUMNS}
        getRowId={(row) => row.id}
        label="Books"
        pagination={{ pageSize: 3, pageSizes: [2, 4] }}
      />,
    );
    expect(screen.getByRole("combobox", { name: "Rows per page" })).toHaveTextContent("3");
  });

  it("reads every row again when its columns change, though the rows did not", () => {
    const { rerender } = renderIn(
      <DataTable data={BOOKS} columns={[shelfIn("en")]} getRowId={(row) => row.id} label="Books" />,
    );
    expect(screen.getAllByRole("cell")[0]).toHaveTextContent("en:Biology");
    rerender(
      <I18nProvider locale="en">
        <DataTable
          data={BOOKS}
          columns={[shelfIn("ar")]}
          getRowId={(row) => row.id}
          label="Books"
        />
      </I18nProvider>,
    );
    expect(screen.getAllByRole("cell")[0]).toHaveTextContent("ar:Biology");
  });
});
