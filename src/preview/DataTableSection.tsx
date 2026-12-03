import { Archive } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button, ButtonGroup, ButtonGroupItem } from "../components/button";
import {
  createDataTableColumnHelper,
  DataTable,
  type DataTableColumnDef,
  DataTableFacetFilter,
  type DataTableStatus,
  type PaginationState,
  type SortingState,
} from "../components/data-table";
import { Switch } from "../components/switch";
import { toast } from "../components/toast/toast";
import { Section, Specimen, useT } from "./Specimen";
import {
  COURSE_LABEL,
  COURSES,
  KIND_LABEL,
  KINDS,
  type Quiz,
  type QuizPage,
  type QuizQuery,
  type Reading,
  READINGS,
  requestQuizzes,
} from "./tableData";

/** Columns of readings in the reader's language: titles, courses and kinds sort and search as shown. */
function useReadingColumns(): DataTableColumnDef<Reading>[] {
  const t = useT();
  const intl = useIntl();
  return useMemo(() => {
    const column = createDataTableColumnHelper<Reading>();
    return [
      column.accessor((row) => t(row.title), {
        id: "title",
        header: t("demo.table.column.title"),
        sortFn: "text",
        enableHiding: false,
      }),
      column.accessor((row) => t(COURSE_LABEL[row.course]), {
        id: "course",
        header: t("demo.table.column.course"),
        sortFn: "text",
        filterFn: "oneOf",
      }),
      column.accessor((row) => t(KIND_LABEL[row.kind]), {
        id: "kind",
        header: t("demo.table.column.kind"),
        sortFn: "text",
        filterFn: "oneOf",
      }),
      column.accessor("pages", {
        header: t("demo.table.column.pages"),
        sortFn: "basic",
        enableGlobalFilter: false,
        meta: { align: "end" },
        cell: (info) => intl.formatNumber(info.getValue()),
      }),
      column.accessor((row) => Date.parse(row.added), {
        id: "added",
        header: t("demo.table.column.added"),
        sortFn: "basic",
        enableGlobalFilter: false,
        meta: { align: "end" },
        cell: (info) => intl.formatDate(info.getValue(), { dateStyle: "medium" }),
      }),
    ];
  }, [t, intl]);
}

const byNewest: SortingState = [{ id: "added", desc: true }];

/** Search, two filters, the columns menu, selection with an action, and pages. */
function FiltersAndSelection() {
  const t = useT();
  const intl = useIntl();
  const columns = useReadingColumns();
  const [readings, setReadings] = useState<Reading[]>(() => [...READINGS]);

  // Archiving takes the rows away, so the rest glide up; the toast can bring them back.
  const archive = (chosen: Reading[], clear: () => void) => {
    const ids = new Set(chosen.map((reading) => reading.id));
    const before = readings;
    setReadings(before.filter((reading) => !ids.has(reading.id)));
    clear();
    toast({
      status: "success",
      title: intl.formatMessage({ id: "demo.table.archived" }, { count: chosen.length }),
      action: { label: t("demo.chip.undo"), onAction: () => setReadings(before) },
    });
  };

  return (
    <DataTable
      data={readings}
      columns={columns}
      getRowId={(row) => row.id}
      label={t("demo.table.readings")}
      search
      columnsMenu
      defaultSorting={byNewest}
      pagination={{ pageSize: 6, pageSizes: [6, 12, 18] }}
      selectable
      rowLabel={(row) => t(row.title)}
      renderSelectionActions={(chosen, clear) => (
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={<Archive />}
          onClick={() => archive(chosen, clear)}
        >
          {t("demo.table.archive")}
        </Button>
      )}
      renderToolbar={(table) => (
        <>
          <DataTableFacetFilter
            table={table}
            column="kind"
            title={t("demo.table.column.kind")}
            options={KINDS.map((kind) => ({ value: t(KIND_LABEL[kind]) }))}
          />
          <DataTableFacetFilter
            table={table}
            column="course"
            title={t("demo.table.column.course")}
            options={COURSES.map((course) => ({ value: t(COURSE_LABEL[course]) }))}
          />
        </>
      )}
    />
  );
}

/** Compact rows, shaded every other one, under a header that stays while the body scrolls. */
function Dense() {
  const t = useT();
  const columns = useReadingColumns();
  return (
    <DataTable
      data={[...READINGS]}
      columns={columns}
      getRowId={(row) => row.id}
      label={t("demo.table.readings")}
      density="compact"
      striped
      maxHeight="18rem"
      defaultSorting={[{ id: "title", desc: false }]}
    />
  );
}

type StateDemo = "rows" | "loading" | "empty";

/** The page chooses what the table shows: rows, the wait for them, or none yet; search finds nothing. */
function States() {
  const t = useT();
  const columns = useReadingColumns();
  const [state, setState] = useState<StateDemo>("rows");
  const status: DataTableStatus = state === "loading" ? "pending" : "idle";
  const choices: { value: StateDemo; label: Parameters<typeof t>[0] }[] = [
    { value: "rows", label: "demo.table.state.rows" },
    { value: "loading", label: "demo.table.state.loading" },
    { value: "empty", label: "demo.table.state.empty" },
  ];
  return (
    <div className="pg-table-demo">
      <ButtonGroup size="sm" aria-label={t("demo.table.state")}>
        {choices.map((choice) => (
          <ButtonGroupItem
            key={choice.value}
            selected={state === choice.value}
            onClick={() => setState(choice.value)}
          >
            {t(choice.label)}
          </ButtonGroupItem>
        ))}
      </ButtonGroup>
      <DataTable
        data={state === "rows" ? READINGS.slice(0, 5) : []}
        columns={columns}
        getRowId={(row) => row.id}
        label={t("demo.table.recent")}
        search
        status={status}
        empty={{
          title: t("demo.table.empty.title"),
          description: t("demo.table.empty.description"),
          action: (
            <Button variant="outline" size="sm" onClick={() => setState("rows")}>
              {t("demo.table.empty.action")}
            </Button>
          ),
        }}
      />
    </div>
  );
}

const FIRST_QUERY: QuizQuery = { sort: undefined, search: "", pageIndex: 0, pageSize: 10 };

/** How long a search waits for typing to pause before it asks for rows. */
const SEARCH_PAUSE_MS = 250;

/**
 * Each sort, search and page is a request; the rows stay until the next page arrives, or it fails. The
 * table reports what the student asked for, the page keeps it as the query, and each query is fetched
 * once; an answer that lands after a newer question is dropped.
 */
function ServerSide() {
  const t = useT();
  const intl = useIntl();
  const [query, setQuery] = useState<QuizQuery>(FIRST_QUERY);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState<QuizPage>({ rows: [], rowCount: 0 });
  const [status, setStatus] = useState<DataTableStatus>("pending");
  const [failNext, setFailNext] = useState(false);
  // Read once by the next request, which then fails.
  const failRef = useRef(false);
  const searchTimer = useRef<number | undefined>(undefined);

  const text = useMemo(
    () => ({
      title: (quiz: Quiz) => intl.formatMessage({ id: "demo.table.quiz" }, { number: quiz.number }),
      course: (course: Quiz["course"]) => t(COURSE_LABEL[course]),
    }),
    [intl, t],
  );

  useEffect(() => {
    let current = true;
    const fail = failRef.current;
    failRef.current = false;
    requestQuizzes(query, text, fail).then(
      (result) => {
        if (!current) return;
        setPage(result);
        setStatus("idle");
      },
      () => {
        if (!current) return;
        setStatus("failure");
        setFailNext(false);
      },
    );
    return () => {
      current = false;
    };
  }, [query, text]);

  useEffect(() => () => window.clearTimeout(searchTimer.current), []);

  const ask = (next: QuizQuery) => {
    setStatus("pending");
    setQuery(next);
  };

  const columns = useMemo(() => {
    const column = createDataTableColumnHelper<Quiz>();
    return [
      column.accessor((row) => text.title(row), {
        id: "quiz",
        header: t("demo.table.column.quiz"),
        enableHiding: false,
      }),
      column.accessor((row) => text.course(row.course), {
        id: "course",
        header: t("demo.table.column.course"),
      }),
      column.accessor("score", {
        header: t("demo.table.column.score"),
        meta: { align: "end" },
        cell: (info) => intl.formatMessage({ id: "demo.table.score" }, { score: info.getValue() }),
      }),
      column.accessor((row) => Date.parse(row.taken), {
        id: "taken",
        header: t("demo.table.column.taken"),
        meta: { align: "end" },
        cell: (info) => intl.formatDate(info.getValue(), { dateStyle: "medium" }),
      }),
    ];
  }, [t, intl, text]);

  const sorting: SortingState = query.sort ? [query.sort] : [];
  const paging: PaginationState = { pageIndex: query.pageIndex, pageSize: query.pageSize };

  return (
    <div className="pg-table-demo">
      <Switch
        label={t("demo.table.server.fail")}
        checked={failNext}
        onCheckedChange={(checked) => {
          failRef.current = checked;
          setFailNext(checked);
        }}
      />
      <DataTable
        data={page.rows}
        columns={columns}
        getRowId={(row) => row.id}
        label={t("demo.table.quizzes")}
        manual={{ rowCount: page.rowCount }}
        status={status}
        // A copy of the same query: a new question, so it is asked again.
        onRetry={() => ask({ ...query })}
        search
        pagination={{ pageSizes: [10, 20] }}
        sorting={sorting}
        onSortingChange={(next) => ask({ ...query, sort: next[0], pageIndex: 0 })}
        globalFilter={search}
        onGlobalFilterChange={(next) => {
          setSearch(next);
          window.clearTimeout(searchTimer.current);
          searchTimer.current = window.setTimeout(
            () => ask({ ...query, search: next, pageIndex: 0 }),
            SEARCH_PAUSE_MS,
          );
        }}
        paginationState={paging}
        onPaginationChange={(next) => ask({ ...query, ...next })}
      />
    </div>
  );
}

/** Rows straight on the page. */
function Plain() {
  const t = useT();
  const columns = useReadingColumns();
  return (
    <DataTable
      data={READINGS.slice(0, 5)}
      columns={columns}
      getRowId={(row) => row.id}
      label={t("demo.table.recent")}
      variant="plain"
    />
  );
}

export function DataTableSection() {
  const t = useT();
  return (
    <Section id="data-table" title="section.dataTable.title" lead="section.dataTable.lead">
      <Specimen
        title="dataTable.example.filters"
        caption="dataTable.example.filters.caption"
        layout="start"
      >
        <FiltersAndSelection />
        <p className="pg-hint pg-table-note">{t("dataTable.example.narrow")}</p>
      </Specimen>
      <Specimen
        title="dataTable.example.dense"
        caption="dataTable.example.dense.caption"
        layout="start"
      >
        <Dense />
      </Specimen>
      <Specimen
        title="dataTable.example.states"
        caption="dataTable.example.states.caption"
        layout="start"
      >
        <States />
      </Specimen>
      <Specimen
        title="dataTable.example.server"
        caption="dataTable.example.server.caption"
        layout="start"
      >
        <ServerSide />
      </Specimen>
      <Specimen
        title="dataTable.example.plain"
        caption="dataTable.example.plain.caption"
        layout="start"
      >
        <Plain />
      </Specimen>
    </Section>
  );
}
