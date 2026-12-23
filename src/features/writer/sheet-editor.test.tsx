import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { DraftsProvider } from "../drafts";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { setDeviceLocale } from "../../lib/i18n/preference";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));
const toast = Object.assign(vi.fn<(input: Record<string, unknown>) => void>(), {
  update: vi.fn<() => void>(),
  dismiss: vi.fn<() => void>(),
});
vi.mock("../../components/toast/toast", () => ({ toast }));
vi.mock("../../lib/auth", () => ({
  useAuth: () => ({ onSignOut: () => () => undefined }),
  useSession: () => ({ status: "signed_in", userId: "user" }),
}));

const { DocumentScreen } = await import("./DocumentScreen");
const { DocumentBarSlot } = await import("./studio/bar");
const { ComparisonView } = await import("./views");
const { WriterI18n } = await import("./WriterI18n");
const { compareContent } = await import("./diff");
const { SHEET_VIEWS } = await import("./SheetView");
const { SHEET_KIND } = await import("./sheet");
type SheetContent = import("./sheet").SheetContent;

const DOC = "7d2a4f60-1b8e-4c2d-9e3f-5a6b7c8d9e21";

/** The document as the workspace's frame shows it: the bar's place for it, then its screen. */
function InFrame() {
  return (
    <>
      <header>
        <DocumentBarSlot />
      </header>
      <DocumentScreen documentId={DOC} />
    </>
  );
}

type Handler = (url: string, init: RequestInit | undefined) => Response | undefined;
const fetchMock = vi.fn<typeof fetch>();
let handlers: Handler[] = [];

function json(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function urlOf(input: Parameters<typeof fetch>[0]): string {
  return typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
}

function on(method: string, path: string, answer: (init?: RequestInit) => Response) {
  handlers.push((url, init) =>
    (init?.method ?? "GET") === method && new URL(url).pathname === path ? answer(init) : undefined,
  );
}

/** The content of every save sent, in order. */
function saves(): SheetContent[] {
  return fetchMock.mock.calls.flatMap(([input, init]) => {
    if (init?.method !== "PATCH" || new URL(urlOf(input)).pathname !== `/v1/documents/${DOC}`) {
      return [];
    }
    const body: unknown = typeof init.body === "string" ? JSON.parse(init.body) : null;
    const content =
      typeof body === "object" && body !== null && "content" in body
        ? SHEET_KIND.parse(body.content)
        : null;
    return content === null ? [] : [content];
  });
}

class RestingMatrix {
  m41 = 0;
  m42 = 0;
  a = 1;
}

beforeEach(() => {
  vi.stubGlobal("DOMMatrixReadOnly", RestingMatrix);
  // jsdom lays nothing out: the grid's scroller gets a view's size, so the virtualizer draws what is in it.
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
  handlers = [];
  fetchMock.mockImplementation((input, init) => {
    const url = urlOf(input);
    for (const handler of handlers) {
      const answer = handler(url, init);
      if (answer !== undefined) return Promise.resolve(answer);
    }
    return Promise.resolve(json(404, { error: { code: "not_found", message: null } }));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  toast.mockClear();
  sessionStorage.clear();
  setDeviceLocale("en");
});

const MARKS: SheetContent = {
  sheets: [
    {
      name: "Marks",
      cells: {
        A1: { value: "Name" },
        B1: { value: "Score" },
        A2: { value: "سارة" },
        B2: { value: 91.5 },
        B3: { formula: "SUM(B2:B2)" },
      },
    },
    { name: "Notes", cells: { A1: { value: "Check B3" } } },
  ],
};

function serve(content: SheetContent, writer: "document" | "structured") {
  let version = 3;
  on("GET", `/v1/documents/${DOC}`, () =>
    json(200, {
      id: DOC,
      kind: "sheet",
      title: "Marks",
      content,
      version,
      updated_at: "2026-12-10T09:00:00Z",
    }),
  );
  on("GET", `/v1/documents/${DOC}/proposals`, () => json(200, []));
  on("PATCH", `/v1/documents/${DOC}`, (init) => {
    version += 1;
    const body: unknown = typeof init?.body === "string" ? JSON.parse(init.body) : {};
    const sent = typeof body === "object" && body !== null && "content" in body ? body.content : {};
    return json(200, {
      id: DOC,
      kind: "sheet",
      title: "Marks",
      content: sent,
      version,
      updated_at: "2026-12-10T09:01:00Z",
    });
  });
  const matrix = {
    reasoning_levels: ["low"],
    deep_research: "none",
    council: false,
    study_groups: false,
    study_group_membership: false,
    dashboard: "none",
    writer,
    writer_drafting: true,
  };
  on("GET", "/v1/capabilities", () =>
    json(200, {
      tier: "plus",
      held_tier: "plus",
      status: "active",
      dormant: false,
      capabilities: matrix,
      reasoning: { levels: ["low"], default: "low" },
      tiers: { plus: matrix },
      plans: [],
      default_interval: "year",
    }),
  );
}

function open(locale: "en" | "ar" = "en") {
  setDeviceLocale(locale);
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => locale,
  });
  const router = createRouter({
    routeTree: createRootRoute({ component: InFrame }),
    history: createMemoryHistory({ initialEntries: [`/writer/${DOC}`] }),
  });
  render(
    <I18nProvider locale={locale}>
      <ApiProvider client={client} queryClient={createQueryClient()}>
        <DraftsProvider userId="user">
          <RouterProvider router={router} />
        </DraftsProvider>
      </ApiProvider>
    </I18nProvider>,
  );
}

/** A cell of the grid, by its address. */
function cell(address: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(`[data-cell="${address}"]`);
  if (found === null) throw new Error(`cell ${address} is not drawn`);
  return found;
}

/** The row a cell is drawn in. */
function rowFor(address: string): HTMLElement | null {
  return cell(address).closest<HTMLElement>('[role="row"]');
}

/** 2,000 rows of one column; `changed`, every other one rewritten: a thousand separate edits. */
function scattered(changed: boolean) {
  return {
    sheets: [
      {
        name: "Data",
        cells: Object.fromEntries(
          Array.from({ length: 2_000 }, (_, index) => [
            `A${index + 1}`,
            { value: changed && index % 2 === 0 ? -(index + 1) : index },
          ]),
        ),
      },
    ],
  };
}

/**
 * Focus is on a cell: on its typing field where it can be written (the field stands for the cell), or
 * on the cell itself where it cannot.
 */
function expectFocusOn(address: string) {
  const target = cell(address);
  const sink = target.querySelector("[data-sink]");
  expect(sink ?? target).toHaveFocus();
}

const bar = () => screen.getByRole("textbox", { name: /^Content of cell/ });

/** The one cell in the tab order. */
/** The one cell in the tab order: by its own tab index, or by its typing field's, where it has one. */
function tabStop(): string | undefined {
  const grid = screen.getByRole("grid");
  const stops = [
    ...grid.querySelectorAll<HTMLElement>('[role="gridcell"][tabindex="0"], [data-sink]'),
  ];
  expect(stops).toHaveLength(1);
  return stops[0]?.closest<HTMLElement>("[data-cell]")?.dataset["cell"];
}

/** The tab buttons that choose a sheet, by name. */
function sheetButtons() {
  return within(screen.getByRole("list", { name: "Sheets" }))
    .getAllByRole("button")
    .filter((button) => !button.hasAttribute("aria-haspopup"));
}

/** The current sheet's menu button. */
const sheetMenu = () =>
  within(screen.getByRole("list", { name: "Sheets" })).getByRole("button", { name: /^More for/ });

function clipboard(text = "") {
  return {
    getData: vi.fn<(type: string) => string>(() => text),
    setData: vi.fn<(type: string, value: string) => void>(),
  };
}

/** The last toast's Undo, pressed. */
function pressToastUndo() {
  const action = toast.mock.calls.at(-1)?.[0]?.["action"];
  if (typeof action !== "object" || action === null || !("onAction" in action)) {
    throw new Error("expected an Undo action");
  }
  expect(action).toMatchObject({ label: "Undo" });
  if (typeof action.onAction === "function") action.onAction();
}

describe("the spreadsheet editor", () => {
  it("draws a grid with headers, one cell in the tab order, and a small part of a large tab", async () => {
    const cells = Object.fromEntries(
      Array.from({ length: 50_000 }, (_, index) => [`A${index + 1}`, { value: index }]),
    );
    serve({ sheets: [{ name: "Big", cells }] }, "structured");
    open();
    const grid = await screen.findByRole("grid");
    expect(grid).toHaveAccessibleName("Sheet “\u2068Big\u2069”");
    expect(grid).toHaveAttribute("aria-rowcount", "50021");
    expect(grid).toHaveAttribute("aria-colcount", "27");
    expect(within(grid).getByRole("columnheader", { name: "A" })).toHaveAttribute(
      "aria-colindex",
      "2",
    );
    expect(within(grid).getAllByRole("rowheader")[0]).toHaveTextContent("1");
    expect(tabStop()).toBe("A1");
    // Virtualized: far fewer elements than the 3,000 the page may hold.
    expect(grid.querySelectorAll("*").length).toBeLessThan(1_000);
    expect(cell("A2")).toHaveTextContent("1");
    expect(cell("A2")).toHaveAttribute("data-align", "end");
  });

  it("moves with the arrows, Home, End and their Ctrl forms, and extends with Shift", async () => {
    serve(MARKS, "structured");
    open();
    await screen.findByRole("grid");
    await userEvent.click(cell("A1"));
    expectFocusOn("A1");
    await userEvent.keyboard("{ArrowRight}");
    expectFocusOn("B1");
    expect(tabStop()).toBe("B1");
    await userEvent.keyboard("{ArrowDown}");
    expectFocusOn("B2");
    expect(bar()).toHaveValue("91.5");
    await userEvent.keyboard("{Shift>}{ArrowLeft}{ArrowUp}{/Shift}");
    expectFocusOn("A1");
    expect(screen.getByText("A1:B2")).toHaveAttribute("dir", "ltr");
    for (const address of ["A1", "B1", "A2", "B2"]) {
      expect(cell(address)).toHaveAttribute("aria-selected", "true");
    }
    expect(cell("C1")).toHaveAttribute("aria-selected", "false");
    await userEvent.keyboard("{Escape}");
    // Escape collapses the selection to the active cell; every cell still says whether it is selected,
    // as a multi-selectable grid's cells must.
    expect(cell("A1")).toHaveAttribute("aria-selected", "true");
    expect(cell("B2")).toHaveAttribute("aria-selected", "false");
    await userEvent.keyboard("{Control>}{End}{/Control}");
    expectFocusOn("B3");
    await userEvent.keyboard("{Home}");
    expectFocusOn("A3");
    await userEvent.keyboard("{End}");
    expectFocusOn("B3");
    await userEvent.keyboard("{Control>}{Home}{/Control}");
    expectFocusOn("A1");
    await userEvent.keyboard("{PageDown}");
    expect(
      Number(document.activeElement?.closest("[data-cell]")?.getAttribute("data-row")),
    ).toBeGreaterThan(1);
    // Tab leaves the grid while moving about: no trap.
    await userEvent.click(cell("A1"));
    await userEvent.tab();
    expect(document.activeElement?.closest('[role="grid"]')).toBeNull();
  });

  it("selects by dragging only when the pointer moves, not when a cell slides under it", async () => {
    serve(MARKS, "structured");
    open();
    await screen.findByRole("grid");
    const press = { button: 0, buttons: 1, pointerType: "mouse", clientX: 100, clientY: 100 };
    fireEvent.pointerDown(cell("A1"), press);
    // The page moved under a pointer held still: the press stays one cell.
    fireEvent.pointerOver(cell("A2"), press);
    expect(cell("A2")).toHaveAttribute("aria-selected", "false");
    // The pointer itself moves: a drag, and the selection grows.
    fireEvent.pointerOver(cell("A2"), { ...press, clientY: 140 });
    expect(cell("A2")).toHaveAttribute("aria-selected", "true");
    fireEvent.pointerUp(window);
  });

  it("moves with the arrows as the grid is seen in Arabic: column A at the right", async () => {
    serve(MARKS, "structured");
    open("ar");
    await screen.findByRole("grid");
    await userEvent.click(cell("A1"));
    await userEvent.keyboard("{ArrowLeft}");
    expectFocusOn("B1");
    await userEvent.keyboard("{ArrowRight}");
    expectFocusOn("A1");
    // References keep their own digits and direction (W21).
    expect(screen.getByText("A1", { selector: ".eulen-sheet-bar-address" })).toHaveAttribute(
      "dir",
      "ltr",
    );
  });

  it("shows results in the interface's digits in Arabic, and explains an error in Arabic", async () => {
    serve(
      {
        sheets: [
          {
            name: "Marks",
            cells: {
              B2: { value: 91.5 },
              B3: { formula: "SUM(B2:B2)" },
              B4: { formula: "B2/0" },
              B5: { formula: "DATE(2026,12,11)" },
              B6: { formula: '"Total: "&B2' },
            },
          },
        ],
      },
      "structured",
    );
    open("ar");
    await screen.findByRole("grid");
    await waitFor(() => expect(cell("B3")).toHaveTextContent("نتيجة الصيغة: \u2068٩١٫٥\u2069"));
    // The error's code is the formula language's, left to right; what it means is said in Arabic.
    expect(cell("B4")).toHaveTextContent(
      "خطأ في الصيغة \u2068#DIV/0!\u2069: تقسم هذه الصيغة، أو خلية تستخدمها، على صفر.",
    );
    expect(screen.getAllByText("#DIV/0!")[0]).toHaveAttribute("dir", "ltr");
    expect(cell("B5")).toHaveTextContent(
      new Intl.DateTimeFormat("ar-u-ca-gregory-nu-arab", {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(Date.UTC(2026, 11, 11)),
    );
    // Text a formula builds keeps its own digits and reads in its own direction.
    expect(cell("B6")).toHaveTextContent("Total: 91.5");
    await userEvent.click(cell("B4"));
    const arabicBar = screen.getByRole("textbox", { name: /^محتوى الخلية/ });
    expect(arabicBar).toHaveValue("=B2/0");
    expect(arabicBar).toHaveAccessibleDescription("تقسم هذه الصيغة، أو خلية تستخدمها، على صفر.");
  });

  it("shows typed numbers in Arabic-Indic digits in Arabic, and edits them as they were typed", async () => {
    // Founder decision, 2026-12-11: every number in a cell is shown in the interface's digits; what
    // was typed is what the bar shows, what a cell is edited from, and what is stored.
    serve(
      {
        sheets: [
          {
            name: "Marks",
            cells: {
              B2: { value: 91.5 },
              B3: { value: "12" },
              B4: { value: true },
              B5: { value: 1234567 },
              B6: { value: -0.25 },
            },
          },
        ],
      },
      "structured",
    );
    open("ar");
    await screen.findByRole("grid");
    expect(cell("B2")).toHaveTextContent("٩١٫٥");
    expect(cell("B5")).toHaveTextContent("١٢٣٤٥٦٧");
    expect(cell("B6")).toHaveTextContent("٠٫٢٥");
    // Text that reads like a number is text: its digits are its own. A boolean is a formula word.
    expect(cell("B3")).toHaveTextContent("12");
    expect(cell("B4")).toHaveTextContent("TRUE");
    await userEvent.click(cell("B2"));
    const arabicBar = screen.getByRole("textbox", { name: /^محتوى الخلية/ });
    expect(arabicBar).toHaveValue("91.5");
    // Edited in place from what was typed, and written back unchanged: nothing converted.
    await userEvent.keyboard("{F2}");
    expect(document.activeElement).toHaveValue("91.5");
    await userEvent.keyboard("{Enter}");
    await userEvent.click(cell("B2"));
    expect(arabicBar).toHaveValue("91.5");
    expect(cell("B2")).toHaveTextContent("٩١٫٥");
  });

  it("follows a change of text size while it is open", async () => {
    // As the browser calls it: with the entries observed (none are read here, only that it fired).
    const watched: ((entries: ResizeObserverEntry[]) => void)[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly callback: (entries: ResizeObserverEntry[]) => void) {}
        observe() {
          watched.push(this.callback);
        }
        disconnect() {}
        unobserve() {}
      },
    );
    serve(MARKS, "structured");
    open();
    await screen.findByRole("grid");
    expect(rowFor("A1")?.style.blockSize).toBe("44px");
    // The reader doubles their text size: every row is drawn at the larger size.
    document.documentElement.style.fontSize = "32px";
    try {
      for (const callback of watched) act(() => callback([]));
      await waitFor(() => expect(rowFor("A1")?.style.blockSize).toBe("88px"));
    } finally {
      document.documentElement.style.fontSize = "";
    }
  });

  it("writes text that arrives without a key naming it: inserted, dictated, or composed", async () => {
    serve(MARKS, "structured");
    open();
    await screen.findByRole("grid");
    await userEvent.click(cell("C1"));
    const sink = () => {
      const field = cell("C1").querySelector<HTMLInputElement>("[data-sink]");
      if (field === null) throw new Error("the active cell has no typing field");
      return field;
    };
    // A mobile keyboard, dictation or an automation inserts text with no key event that names it.
    sink().value = "الماء";
    fireEvent.input(sink());
    const field = screen.getByRole("textbox", { name: "Cell ⁦C1\u2069" });
    expect(field).toHaveValue("الماء");
    expect(field).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(cell("C1")).toHaveTextContent("الماء");
    // An input method composes in the field; writing starts once the composition ends, with its text.
    expectFocusOn("C2");
    const composed = cell("C2").querySelector<HTMLInputElement>("[data-sink]");
    if (composed === null) throw new Error("the active cell has no typing field");
    fireEvent.compositionStart(composed);
    composed.value = "漢";
    fireEvent.input(composed);
    // Still composing: nothing has been written, and the field is the one being composed in.
    expect(screen.queryByRole("textbox", { name: "Cell ⁦C2\u2069" })).toBe(composed);
    fireEvent.compositionEnd(composed);
    expect(screen.getByRole("textbox", { name: "Cell ⁦C2\u2069" })).toHaveValue("漢");
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{Control>}s{/Control}");
    await waitFor(() =>
      expect(saves().at(-1)?.sheets[0]?.cells).toMatchObject({
        C1: { value: "الماء" },
        C2: { value: "漢" },
      }),
    );
  });

  it("writes what is typed on a cell with Enter, understood, and saves it", async () => {
    serve(MARKS, "structured");
    open();
    await screen.findByRole("grid");
    await userEvent.click(cell("A3"));
    await userEvent.keyboard("4");
    const field = within(cell("A3")).getByRole("textbox", { name: "Cell ⁦A3\u2069" });
    expect(field).toHaveFocus();
    expect(bar()).toHaveValue("4");
    await userEvent.keyboard("2{Enter}");
    expect(cell("A3")).toHaveTextContent("42");
    expect(cell("A3")).toHaveAttribute("data-align", "end");
    expectFocusOn("A4");
    // Tab writes and moves to the next column; Arabic-Indic digits are a number.
    await userEvent.keyboard("٣٫٥{Tab}");
    expectFocusOn("B4");
    // Choosing another cell writes what was being typed.
    await userEvent.keyboard("abc");
    await userEvent.click(cell("A1"));
    expect(cell("B4")).toHaveTextContent("abc");
    expectFocusOn("A1");
    await userEvent.keyboard("{Control>}s{/Control}");
    await waitFor(() => expect(saves().length).toBeGreaterThan(0));
    expect(saves().at(-1)?.sheets[0]?.cells).toMatchObject({
      A3: { value: 42 },
      A4: { value: 3.5 },
      B4: { value: "abc" },
    });
  });

  it("edits a cell's content with Enter or F2, and Escape abandons it", async () => {
    serve(MARKS, "structured");
    open();
    await screen.findByRole("grid");
    await userEvent.click(cell("B1"));
    await userEvent.keyboard("{Enter}");
    expect(within(cell("B1")).getByRole("textbox")).toHaveValue("Score");
    await userEvent.keyboard("s{Escape}");
    expect(cell("B1")).toHaveTextContent("Score");
    expectFocusOn("B1");
    await userEvent.keyboard(
      "{F2}{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}Total{Enter}",
    );
    expect(cell("B1")).toHaveTextContent("Total");
    expectFocusOn("B2");
    await userEvent.keyboard("{Delete}");
    expect(cell("B2")).toHaveTextContent("");
  });

  it("shows a formula's result in the cell and the formula in the bar, and writes from the bar", async () => {
    serve(MARKS, "structured");
    open();
    await screen.findByRole("grid");
    // The engine's chunk arrives, then the result replaces the formula as written.
    await waitFor(() => expect(cell("B3")).toHaveTextContent("Formula result: \u206891.5\u2069"));
    expect(cell("B3")).toHaveAttribute("data-align", "end");
    expect(cell("B3")).not.toHaveAttribute("data-formula");
    await userEvent.click(cell("B3"));
    expect(bar()).toHaveValue("=SUM(B2:B2)");
    expect(bar()).toHaveAttribute("dir", "ltr");
    expect(bar()).not.toHaveAccessibleDescription();
    await userEvent.clear(bar());
    await userEvent.type(bar(), "=B2/0{Enter}");
    // An error shows its code, and says what went wrong, in the cell and in the bar.
    expect(cell("B3")).toHaveTextContent("#DIV/0!");
    expect(cell("B3")).toHaveTextContent(
      "Formula error \u2068#DIV/0!\u2069: This formula, or a cell it uses, divides by zero.",
    );
    expect(cell("B3")).toHaveAttribute("data-error", "");
    expect(cell("B3")).toHaveAttribute("data-align", "center");
    expectFocusOn("B4");
    await userEvent.click(cell("B3"));
    expect(bar()).toHaveAccessibleDescription("This formula, or a cell it uses, divides by zero.");
    // A formula not calculated here is shown as written, and the bar says so.
    await userEvent.clear(bar());
    await userEvent.type(bar(), "=NPV(0.1,B2){Enter}");
    expect(cell("B3")).toHaveTextContent("Formula =NPV(0.1,B2)");
    expect(cell("B3")).toHaveAttribute("data-formula", "");
    await userEvent.click(cell("B3"));
    expect(bar()).toHaveAccessibleDescription(
      "This formula isn’t calculated here. It’s calculated when the file is opened in a spreadsheet app.",
    );
    // Escape in the bar puts back what the cell holds.
    await userEvent.click(cell("A1"));
    await userEvent.clear(bar());
    await userEvent.type(bar(), "Changed{Escape}");
    expect(bar()).toHaveValue("Name");
    expectFocusOn("A1");
    expect(cell("A1")).toHaveTextContent("Name");
  });

  it("copies a selection and pastes tab-separated text as one step to undo", async () => {
    serve(MARKS, "structured");
    open();
    await screen.findByRole("grid");
    await userEvent.click(cell("A1"));
    await userEvent.keyboard("{Shift>}{ArrowDown}{ArrowRight}{/Shift}");
    const copied = clipboard();
    fireEvent.copy(cell("B2"), { clipboardData: copied });
    expect(copied.setData).toHaveBeenCalledWith("text/plain", "Name\tScore\nسارة\t91.5");

    await userEvent.click(cell("C5"));
    fireEvent.paste(cell("C5"), { clipboardData: clipboard("1\t'2\n=C5\tTRUE\n") });
    expect(cell("C5")).toHaveTextContent("1");
    expect(cell("D5")).toHaveTextContent("2");
    expect(cell("D5")).toHaveAttribute("data-align", "start");
    // The pasted formula is calculated: it reads the 1 pasted beside it.
    await waitFor(() => expect(cell("C6")).toHaveTextContent("Formula result: \u20681\u2069"));
    expect(cell("D6")).toHaveTextContent("TRUE");
    expect(cell("D6")).toHaveAttribute("aria-selected", "true");

    await userEvent.keyboard("{Control>}z{/Control}");
    for (const address of ["C5", "D5", "C6", "D6"]) expect(cell(address)).toHaveTextContent("");
    await userEvent.keyboard("{Control>}{Shift>}z{/Shift}{/Control}");
    expect(cell("D6")).toHaveTextContent("TRUE");
    await userEvent.keyboard("{Control>}z{/Control}");
    await userEvent.keyboard("{Control>}y{/Control}");
    expect(cell("C5")).toHaveTextContent("1");

    // Undo and Redo are also buttons, with their shortcuts.
    const undo = screen.getByRole("button", { name: "Undo" });
    expect(undo).toHaveAttribute("aria-keyshortcuts", "Control+Z Meta+Z");
    await userEvent.click(undo);
    expect(cell("C5")).toHaveTextContent("");
    await userEvent.click(screen.getByRole("button", { name: "Redo" }));
    expect(cell("C5")).toHaveTextContent("1");

    // Past the last column, nothing is pasted, and why is said.
    fireEvent.paste(cell("C5"), { clipboardData: clipboard("x\t".repeat(16_384)) });
    expect(toast).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: "failure", id: "writer-sheet-paste" }),
    );
  });

  it("chooses, adds, renames and deletes sheets, with Undo", async () => {
    serve(MARKS, "structured");
    open();
    await screen.findByRole("grid");
    expect(sheetButtons().map((button) => button.textContent)).toEqual(["Marks", "Notes"]);
    expect(sheetButtons()[0]).toHaveAttribute("aria-current", "true");

    await userEvent.click(sheetButtons()[1] ?? document.body);
    expect(sheetButtons()[1]).toHaveAttribute("aria-current", "true");
    expect(cell("A1")).toHaveTextContent("Check B3");

    await userEvent.click(screen.getByRole("button", { name: "Add sheet" }));
    expect(sheetButtons().map((button) => button.textContent)).toEqual([
      "Marks",
      "Notes",
      "Sheet 3",
    ]);
    expect(sheetButtons()[2]).toHaveAttribute("aria-current", "true");
    expectFocusOn("A1");

    // Renamed in place; a name the backend refuses is said, and the field stays.
    await userEvent.dblClick(sheetButtons()[2] ?? document.body);
    const name = screen.getByRole("textbox", { name: "Sheet name" });
    await userEvent.clear(name);
    await userEvent.type(name, "a/b{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "A sheet name can have up to 31 characters",
    );
    const again = screen.getByRole("textbox", { name: "Sheet name" });
    await userEvent.clear(again);
    await userEvent.type(again, "notes{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("Another sheet is already called");
    const third = screen.getByRole("textbox", { name: "Sheet name" });
    await userEvent.clear(third);
    await userEvent.type(third, "Ideas{Enter}");
    expect(sheetButtons().map((button) => button.textContent)).toEqual(["Marks", "Notes", "Ideas"]);

    // Deleted from its menu, and back with Undo.
    await userEvent.click(sheetMenu());
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete sheet" }));
    expect(sheetButtons().map((button) => button.textContent)).toEqual(["Marks", "Notes"]);
    expect(toast).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: "“\u2068Ideas\u2069” deleted" }),
    );
    pressToastUndo();
    await waitFor(() =>
      expect(sheetButtons().map((button) => button.textContent)).toEqual([
        "Marks",
        "Notes",
        "Ideas",
      ]),
    );
    await userEvent.keyboard("{Control>}s{/Control}");
    await waitFor(() =>
      expect(
        saves()
          .at(-1)
          ?.sheets.map((tab) => tab.name),
      ).toEqual(["Marks", "Notes", "Ideas"]),
    );
  });

  it("keeps the last sheet: its Delete is disabled", async () => {
    serve({ sheets: [{ name: "Only", cells: {} }] }, "structured");
    open();
    await screen.findByRole("grid");
    await userEvent.click(sheetMenu());
    expect(await screen.findByRole("menuitem", { name: "Delete sheet" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("offers the selection to Ask Eulen, up to 400 cells", async () => {
    serve(MARKS, "structured");
    open();
    await screen.findByRole("grid");
    await userEvent.click(cell("A1"));
    await userEvent.keyboard("{Shift>}{ArrowDown}{ArrowRight}{/Shift}");
    await userEvent.click(screen.getByRole("button", { name: "Ask Eulen" }));
    expect(
      await screen.findByRole("radio", {
        name: "The selected cells, ⁦A1:B2\u2069, on “\u2068Marks\u2069”",
      }),
    ).toBeChecked();
    expect(screen.getByRole("radio", { name: "The whole spreadsheet" })).toBeInTheDocument();
  });

  it("shows a spreadsheet the plan cannot edit without any way to edit it", async () => {
    serve(MARKS, "document");
    open();
    await screen.findByRole("grid");
    await screen.findByText(/Editing spreadsheets isn’t part of your plan/);
    await userEvent.click(cell("A1"));
    await userEvent.keyboard("x");
    expect(within(cell("A1")).queryByRole("textbox")).toBeNull();
    await userEvent.keyboard("{Enter}{Delete}");
    expect(cell("A1")).toHaveTextContent("Name");
    expect(bar()).toHaveAttribute("readonly");
    expect(screen.getByRole("button", { name: "Add sheet" })).toBeDisabled();
    expect(sheetMenu()).toBeDisabled();
    fireEvent.paste(cell("A1"), { clipboardData: clipboard("changed") });
    expect(cell("A1")).toHaveTextContent("Name");
    // Reading is every plan's: copying still works.
    const copied = clipboard();
    fireEvent.copy(cell("A1"), { clipboardData: copied });
    expect(copied.setData).toHaveBeenCalledWith("text/plain", "Name");
    expect(saves()).toHaveLength(0);
  });
});

/** Two versions of a spreadsheet, compared as the history shows them. */
function compare(before: SheetContent, after: SheetContent) {
  render(
    <I18nProvider locale="en">
      <WriterI18n>
        <ComparisonView stretches={compareContent(SHEET_KIND, before, after)} views={SHEET_VIEWS} />
      </WriterI18n>
    </I18nProvider>,
  );
}

describe("a spreadsheet drawn to read", () => {
  it("keeps a scattered edit's comparison within the page's element budget", () => {
    compare(scattered(false), scattered(true));
    expect(document.body.querySelectorAll("*").length).toBeLessThan(2_500);
  });

  it("lists changed cells by address, before struck through and after underlined", () => {
    compare(MARKS, {
      sheets: [
        { name: "Marks", cells: { ...MARKS.sheets[0]?.cells, B2: { value: 93 } } },
        { name: "Notes", cells: { A1: { value: "Check B3" } } },
        { name: "Summary", cells: { A1: { formula: "AVERAGE(Marks!B2:B2)" } } },
      ],
    });
    const tables = screen.getAllByRole("table");
    const marks = tables.find((table) => table.textContent.includes("Marks"));
    expect(marks).toBeDefined();
    const row = within(marks ?? document.body).getByRole("row", { name: /B2/ });
    expect(within(row).getByRole("deletion")).toHaveTextContent("Removed91.5");
    expect(within(row).getByRole("insertion")).toHaveTextContent("Added93");
    expect(screen.getByText("New sheet “\u2068Summary\u2069”")).toBeInTheDocument();
    expect(screen.getByText("Formula")).toBeInTheDocument();
    // Unchanged cells are counted, not drawn.
    expect(screen.getByText("3 unchanged cells")).toBeInTheDocument();
  });

  it("says a removed sheet, and draws at most 40 cells of a change", () => {
    const cells = Object.fromEntries(
      Array.from({ length: 250 }, (_, index) => [`A${index + 1}`, { value: index }]),
    );
    compare(
      {
        sheets: [
          { name: "Keep", cells: {} },
          { name: "Big", cells },
        ],
      },
      {
        sheets: [{ name: "Keep", cells: {} }],
      },
    );
    expect(screen.getByText("Sheet “\u2068Big\u2069” removed")).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(41);
    expect(screen.getByText("And 210 more cells")).toBeInTheDocument();
  });
});
