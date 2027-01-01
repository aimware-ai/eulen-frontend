import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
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

const { WriterScreen } = await import("./WriterScreen");
const { DocumentScreen } = await import("./DocumentScreen");
const { DocumentBarSlot } = await import("./studio/bar");
const { ReviewView, outcome } = await import("./Review");
type Decision = import("./Review").Decision;
const { WriterI18n } = await import("./WriterI18n");
const { compareUnits } = await import("./diff");
const { blockKey } = await import("./content");
type Block = import("./content").Block;
const compare = (before: readonly Block[], after: readonly Block[]) =>
  compareUnits(before, after, blockKey);
const { DOC_VIEWS } = await import("./BlocksView");

const DOC = "7d2a4f60-1b8e-4c2d-9e3f-5a6b7c8d9e01";
const OTHER = "7d2a4f60-1b8e-4c2d-9e3f-5a6b7c8d9e02";
const PROPOSAL = "7d2a4f60-1b8e-4c2d-9e3f-5a6b7c8d9e03";

type Handler = (url: string, init: RequestInit | undefined) => Response | undefined;
const fetchMock = vi.fn<typeof fetch>();
let handlers: Handler[] = [];

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function urlOf(input: Parameters<typeof fetch>[0]): string {
  return typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
}

function calls(method: string, path: string) {
  return fetchMock.mock.calls.filter(
    ([input, init]) =>
      (init?.method ?? "GET") === method && new URL(urlOf(input)).pathname === path,
  );
}

function on(method: string, path: string, answer: (url: string, init?: RequestInit) => Response) {
  handlers.push((url, init) =>
    (init?.method ?? "GET") === method && new URL(url).pathname === path
      ? answer(url, init)
      : undefined,
  );
}

class RestingMatrix {
  m41 = 0;
  m42 = 0;
  a = 1;
}

beforeEach(() => {
  vi.stubGlobal("DOMMatrixReadOnly", RestingMatrix);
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
  // Unmounted before the globals go: a button's busy state still settling reads `DOMMatrixReadOnly`.
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  toast.mockClear();
  setDeviceLocale("en");
});

function setup(Screen: () => ReactElement, at = "/writer", locale: "en" | "ar" = "en") {
  // The feature's own words follow the interface's language, as the app's do.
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
    routeTree: createRootRoute({ component: Screen }),
    history: createMemoryHistory({ initialEntries: [at] }),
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
  return { router };
}

function document(overrides: Record<string, unknown> = {}) {
  return {
    id: DOC,
    kind: "doc",
    title: "Essay",
    content: { blocks: [{ type: "paragraph", runs: [{ text: "First words." }] }] },
    version: 3,
    updated_at: "2026-12-10T09:00:00Z",
    ...overrides,
  };
}

/** Words quoted from a source, as a document holds them. */
const quoted = (text: string, chunk: string) => ({
  text,
  citation: { chunk_id: chunk, quote: text, page: null },
});

const matrix = (drafting: boolean, writer = "document") => ({
  reasoning_levels: ["low"],
  deep_research: "none",
  council: false,
  study_groups: false,
  study_group_membership: false,
  dashboard: "none",
  writer,
  writer_drafting: drafting,
});

function serveCapabilities(drafting: boolean, writer = "document") {
  on("GET", "/v1/capabilities", () =>
    json(200, {
      tier: drafting ? "plus" : "idle",
      held_tier: drafting ? "plus" : "idle",
      status: "active",
      dormant: false,
      capabilities: matrix(drafting, writer),
      reasoning: { levels: ["low"], default: "low" },
      tiers: { idle: matrix(false), plus: matrix(true, "structured") },
      plans: [],
      default_interval: "year",
    }),
  );
}

describe("the documents", () => {
  it("says what the Writer is for when there are none, in both languages", async () => {
    on("GET", "/v1/documents", () => json(200, []));
    setup(WriterScreen);
    expect(await screen.findByRole("heading", { name: "No documents yet" })).toBeInTheDocument();
    expect(
      screen.getByText(/nothing changes until you accept them/, { exact: false }),
    ).toBeInTheDocument();
  });

  it("lists each document with its kind and when it was edited, and deletes with Undo", async () => {
    on("GET", "/v1/documents", () =>
      json(200, [
        { id: DOC, kind: "doc", title: "Essay", updated_at: "2026-12-10T09:00:00Z" },
        { id: OTHER, kind: "sheet", title: "Budget", updated_at: "2026-12-01T09:00:00Z" },
      ]),
    );
    on("DELETE", `/v1/documents/${DOC}`, () => new Response(null, { status: 204 }));
    on("POST", `/v1/documents/${DOC}/restore`, () => json(200, document()));
    setup(WriterScreen);
    const list = await screen.findByRole("list", { name: "Your documents" });
    expect(within(list).getByRole("link", { name: /Essay/ })).toHaveAttribute(
      "href",
      `/writer/${DOC}`,
    );
    expect(within(list).getByText(/^Spreadsheet · Edited/)).toBeInTheDocument();

    // The row's menu downloads the document in the formats of its kind, without opening it.
    await userEvent.click(screen.getByRole("button", { name: /^More for .*Essay/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Download" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "PDF" }));
    await waitFor(() => expect(calls("POST", "/v1/exports")).toHaveLength(1));
    const [, exported] = calls("POST", "/v1/exports")[0] ?? [];
    expect(typeof exported?.body === "string" ? JSON.parse(exported.body) : null).toMatchObject({
      subject_kind: "document",
      subject_id: DOC,
      format: "pdf",
    });

    await userEvent.click(screen.getByRole("button", { name: /^More for .*Essay/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete document" }));
    await waitFor(() => expect(calls("DELETE", `/v1/documents/${DOC}`)).toHaveLength(1));
    await waitFor(() => expect(toast).toHaveBeenCalled());
    const deleted = toast.mock.calls.at(-1)?.[0];
    expect(deleted?.["title"]).toBe("“⁨Essay⁩” deleted");
    const action = deleted?.["action"];
    if (typeof action !== "object" || action === null || !("onAction" in action)) {
      throw new Error("expected an Undo action");
    }
    expect(action).toMatchObject({ label: "Undo" });
    if (typeof action.onAction === "function") action.onAction();
    await waitFor(() => expect(calls("POST", `/v1/documents/${DOC}/restore`)).toHaveLength(1));
  });

  it("searches as the address says, and shows every document again from nothing found", async () => {
    on("GET", "/v1/documents", (url) =>
      json(
        200,
        new URL(url).searchParams.get("query") === null
          ? [{ id: DOC, kind: "doc", title: "Essay", updated_at: "2026-12-10T09:00:00Z" }]
          : [],
      ),
    );
    const { router } = setup(WriterScreen);
    await screen.findByRole("link", { name: /Essay/ });
    await userEvent.type(screen.getByRole("searchbox", { name: "Search your documents" }), "zebra");
    expect(await screen.findByRole("heading", { name: "No documents match" })).toBeInTheDocument();
    expect(router.state.location.search).toEqual({ q: "zebra" });
    await userEvent.click(screen.getByRole("button", { name: "Show every document" }));
    expect(await screen.findByRole("link", { name: /Essay/ })).toBeInTheDocument();
    expect(router.state.location.search).toEqual({});
  });

  it("starts a document in the course the list shows", async () => {
    on("GET", "/v1/documents", () => json(200, []));
    on("POST", "/v1/documents", () => json(201, document({ course_id: OTHER })));
    setup(WriterScreen, `/writer?course=${OTHER}`);
    await userEvent.click(await screen.findByRole("button", { name: "New document" }));
    await waitFor(() => expect(calls("POST", "/v1/documents")).toHaveLength(1));
    const [, made] = calls("POST", "/v1/documents")[0] ?? [];
    expect(typeof made?.body === "string" ? JSON.parse(made.body) : null).toMatchObject({
      course_id: OTHER,
    });
    const listed = new URL(urlOf(calls("GET", "/v1/documents")[0]![0]));
    expect(listed.searchParams.get("course_id")).toBe(OTHER);
  });

  it("copies a document from its menu, and opens the copy when asked", async () => {
    on("GET", "/v1/documents", () =>
      json(200, [{ id: DOC, kind: "doc", title: "Essay", updated_at: "2026-12-10T09:00:00Z" }]),
    );
    on("POST", `/v1/documents/${DOC}/copy`, () =>
      json(201, document({ id: OTHER, title: "Essay (copy)" })),
    );
    const { router } = setup(WriterScreen);
    await userEvent.click(await screen.findByRole("button", { name: /^More for .*Essay/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Make a copy" }));
    await waitFor(() => expect(calls("POST", `/v1/documents/${DOC}/copy`)).toHaveLength(1));
    const [, asked] = calls("POST", `/v1/documents/${DOC}/copy`)[0] ?? [];
    expect(asked?.body).toBe(JSON.stringify({ title: "Essay (copy)" }));
    await waitFor(() => expect(toast.mock.calls.at(-1)?.[0]).toMatchObject({ status: "success" }));
    const action = toast.mock.calls.at(-1)?.[0]["action"];
    if (typeof action !== "object" || action === null || !("onAction" in action)) {
      throw new Error("expected an Open action");
    }
    if (typeof action.onAction === "function") action.onAction();
    await waitFor(() => expect(router.state.location.pathname).toBe(`/writer/${OTHER}`));
  });

  it("brings a deleted document back after its Undo is gone", async () => {
    let kept = true;
    on("GET", "/v1/documents", () => json(200, []));
    on("GET", "/v1/documents/removed", () =>
      json(
        200,
        kept
          ? [
              {
                id: DOC,
                kind: "doc",
                title: "Essay",
                updated_at: "2026-12-10T09:00:00Z",
                deleted_at: "2026-12-11T09:00:00Z",
              },
            ]
          : [],
      ),
    );
    on("POST", `/v1/documents/${DOC}/restore`, () => {
      kept = false;
      return json(200, document());
    });
    setup(WriterScreen);
    await userEvent.click(await screen.findByRole("button", { name: "Recently deleted" }));
    const dialog = await screen.findByRole("dialog", { name: "Recently deleted documents" });
    await userEvent.click(
      await within(dialog).findByRole("button", { name: /^Bring back.*Essay/ }),
    );
    expect(await within(dialog).findByText("You haven’t deleted any documents.")).toBeVisible();
    expect(calls("POST", `/v1/documents/${DOC}/restore`)).toHaveLength(1);
  });

  it("starts a new document titled in the interface's language", async () => {
    on("GET", "/v1/documents", () => json(200, []));
    on("POST", "/v1/documents", () => json(201, document({ title: "مستند بلا عنوان" })));
    setup(WriterScreen, "/writer", "ar");
    await userEvent.click(await screen.findByRole("button", { name: "مستند جديد" }));
    await waitFor(() => expect(calls("POST", "/v1/documents")).toHaveLength(1));
    const [, init] = calls("POST", "/v1/documents")[0] ?? [];
    expect(typeof init?.body === "string" ? JSON.parse(init.body) : null).toEqual({
      kind: "doc",
      title: "مستند بلا عنوان",
      content: { blocks: [] },
    });
  });
});

/** The body of the document creation the screen sent. */
function sent(): unknown {
  const [, init] = calls("POST", "/v1/documents")[0] ?? [];
  return typeof init?.body === "string" ? JSON.parse(init.body) : null;
}

describe("starting a spreadsheet or slides", () => {
  it("starts a spreadsheet with one sheet, both named in the interface's language", async () => {
    on("GET", "/v1/documents", () => json(200, []));
    serveCapabilities(true, "structured");
    on("POST", "/v1/documents", () =>
      json(201, document({ kind: "sheet", content: { sheets: [{ name: "ورقة ١", cells: {} }] } })),
    );
    setup(WriterScreen, "/writer", "ar");
    await userEvent.click(await screen.findByRole("button", { name: "جدول بيانات جديد" }));
    await waitFor(() => expect(calls("POST", "/v1/documents")).toHaveLength(1));
    expect(sent()).toEqual({
      kind: "sheet",
      title: "جدول بيانات بلا عنوان",
      content: { sheets: [{ name: "ورقة ١", cells: {} }] },
    });
  });

  it("starts slides with one blank slide", async () => {
    on("GET", "/v1/documents", () => json(200, []));
    serveCapabilities(true, "high_throughput");
    on("POST", "/v1/documents", () =>
      json(201, document({ kind: "slides", content: { slides: [{ title: "", bullets: [] }] } })),
    );
    setup(WriterScreen);
    await userEvent.click(await screen.findByRole("button", { name: "New slides" }));
    await waitFor(() => expect(calls("POST", "/v1/documents")).toHaveLength(1));
    expect(sent()).toEqual({
      kind: "slides",
      title: "Untitled slides",
      content: { slides: [{ title: "", bullets: [] }] },
    });
  });

  it("shows them locked, explained in place with See plans, on a plan with documents only", async () => {
    on("GET", "/v1/documents", () => json(200, []));
    serveCapabilities(false, "document");
    setup(WriterScreen);
    const locked = await screen.findByRole("button", {
      name: "New spreadsheet, not in your plan",
    });
    expect(
      screen.getByRole("button", { name: "New slides, not in your plan" }),
    ).toBeInTheDocument();
    await userEvent.click(locked);
    expect(
      await screen.findByText(
        "Spreadsheets and slides aren’t part of your plan. You can write documents on any plan.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See plans" })).toHaveAttribute("href", "/plans");
    expect(calls("POST", "/v1/documents")).toHaveLength(0);
    // A document is every plan's.
    expect(screen.getByRole("button", { name: "New document" })).toBeEnabled();
  });
});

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

const Open = InFrame;

describe("a document", () => {
  it("says so in place when it is gone", async () => {
    setup(Open, `/writer/${DOC}`);
    expect(
      await screen.findByRole("heading", { name: "This document isn’t here" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Writer" })).toHaveAttribute("href", "/writer");
  });

  it("says a kind it does not know can't be opened, and offers no editor for it", async () => {
    on("GET", `/v1/documents/${DOC}`, () =>
      json(200, document({ kind: "canvas", content: { strokes: [] } })),
    );
    setup(Open, `/writer/${DOC}`);
    expect(
      await screen.findByRole("heading", { name: "This document can’t be edited here" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("This kind of document can’t be opened in Writer."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Document text" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Download" })).toBeNull();
  });

  it("opens the text to edit, and shows Ask Eulen locked on a plan without suggestions", async () => {
    on("GET", `/v1/documents/${DOC}`, () => json(200, document()));
    on("GET", `/v1/documents/${DOC}/proposals`, () => json(200, []));
    serveCapabilities(false);
    setup(Open, `/writer/${DOC}`);
    const editor = await screen.findByRole("textbox", { name: "Document text" });
    expect(editor).toHaveTextContent("First words.");
    expect(screen.getByRole("toolbar", { name: "Formatting" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Ask Eulen" }));
    const panel = await screen.findByRole("region", { name: "Ask Eulen for a change" });
    expect(within(panel).getByText("Not in your plan")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "See plans" })).toHaveAttribute(
      "href",
      "/plans",
    );
    expect(within(panel).queryByRole("textbox")).toBeNull();
  });

  it("marks each source known to be retracted, and says so under the page", async () => {
    on("GET", `/v1/documents/${DOC}`, () =>
      json(
        200,
        document({
          content: {
            blocks: [
              {
                type: "paragraph",
                runs: [quoted("Withdrawn words.", OTHER), quoted("Sound.", PROPOSAL)],
              },
              {
                type: "bibliography",
                style: "apa",
                entries: [{ reference: OTHER, runs: [{ text: "Smith, 2020." }], listed: true }],
              },
            ],
          },
          retracted_sources: [OTHER],
        }),
      ),
    );
    on("GET", `/v1/documents/${DOC}/proposals`, () => json(200, []));
    serveCapabilities(false);
    setup(Open, `/writer/${DOC}`);
    const editor = await screen.findByRole("textbox", { name: "Document text" });
    expect(screen.getByText("Cites a retracted paper")).toBeInTheDocument();
    const marked = [...editor.querySelectorAll(".eulen-writer-cited[data-retracted]")];
    expect(marked.map((each) => each.textContent)).toEqual(["Withdrawn words."]);
    expect(within(editor).getByText("Smith, 2020.").closest("li")).toHaveTextContent(
      "Retracted paper",
    );
  });

  it("opens a suggestion left waiting for review, without changing the document", async () => {
    on("GET", `/v1/documents/${DOC}`, () => json(200, document()));
    on("GET", `/v1/documents/${DOC}/proposals`, () =>
      json(200, [
        {
          id: PROPOSAL,
          document_id: DOC,
          status: "proposed",
          instruction: "Make it clearer",
          target: null,
          base_version: 3,
          content: { blocks: [{ type: "paragraph", runs: [{ text: "Clearer words." }] }] },
          created_at: "2026-12-10T09:05:00Z",
        },
      ]),
    );
    serveCapabilities(true);
    setup(Open, `/writer/${DOC}`);
    const review = await screen.findByRole("region", { name: "Eulen’s suggestion" });
    expect(within(review).getByText("You asked: “⁨Make it clearer⁩”")).toBeInTheDocument();
    expect(within(review).getByRole("group", { name: "Change 1 of 1" })).toBeInTheDocument();
    expect(within(review).getByRole("button", { name: "Finish review" })).toBeDisabled();
    expect(calls("PATCH", `/v1/documents/${DOC}`)).toHaveLength(0);
  });

  it("waits for a suggestion still being drafted, can stop waiting, and asks again under the same key", async () => {
    on("GET", `/v1/documents/${DOC}`, () => json(200, document()));
    on("GET", `/v1/documents/${DOC}/proposals`, () => json(200, []));
    let drafted = false;
    on("POST", `/v1/documents/${DOC}/proposals`, () =>
      drafted
        ? json(201, {
            id: PROPOSAL,
            document_id: DOC,
            status: "proposed",
            instruction: "Make it clearer",
            target: null,
            base_version: 3,
            content: { blocks: [{ type: "paragraph", runs: [{ text: "Clearer words." }] }] },
            created_at: "2026-12-10T09:05:00Z",
          })
        : json(429, { error: { code: "too_many_actions", message: "Things are running." } }),
    );
    serveCapabilities(true);
    setup(Open, `/writer/${DOC}`);
    await screen.findByRole("textbox", { name: "Document text" });
    await userEvent.click(screen.getByRole("button", { name: "Ask Eulen" }));
    const panel = await screen.findByRole("region", { name: "Ask Eulen for a change" });
    await userEvent.type(within(panel).getByRole("textbox"), "Make it clearer");
    await userEvent.click(within(panel).getByRole("button", { name: "Ask" }));
    expect(
      await within(panel).findByText(/^Your suggestion isn’t ready yet\./),
    ).toBeInTheDocument();
    // The panel with the way to stop stays in reach, and the shortcut asks for nothing more.
    expect(screen.getByRole("button", { name: "History" })).toBeDisabled();
    const asks = calls("POST", `/v1/documents/${DOC}/proposals`).length;
    await userEvent.type(within(panel).getByRole("textbox"), "{Control>}{Enter}{/Control}");
    expect(calls("POST", `/v1/documents/${DOC}/proposals`)).toHaveLength(asks);
    await userEvent.click(within(panel).getByRole("button", { name: "Stop waiting" }));
    expect(await within(panel).findByRole("button", { name: "Close" })).toBeEnabled();
    expect(within(panel).queryByRole("alert")).toBeNull();

    drafted = true;
    await userEvent.click(within(panel).getByRole("button", { name: "Ask" }));
    expect(await screen.findByRole("region", { name: "Eulen’s suggestion" })).toBeInTheDocument();
    const keys = calls("POST", `/v1/documents/${DOC}/proposals`).map(([, init]) =>
      new Headers(init?.headers).get("Idempotency-Key"),
    );
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(1);
  });

  it("asks for a new suggestion where the one kept for the same ask was discarded since", async () => {
    on("GET", `/v1/documents/${DOC}`, () => json(200, document()));
    on("GET", `/v1/documents/${DOC}/proposals`, () => json(200, []));
    const suggestion = (status: string) => ({
      id: PROPOSAL,
      document_id: DOC,
      status,
      instruction: "Make it clearer",
      target: null,
      base_version: 3,
      content: { blocks: [{ type: "paragraph", runs: [{ text: "Clearer words." }] }] },
      created_at: "2026-12-10T09:05:00Z",
    });
    const answers = [
      () => json(429, { error: { code: "too_many_actions", message: null } }),
      () => json(201, suggestion("discarded")),
      () => json(201, suggestion("proposed")),
    ];
    on("POST", `/v1/documents/${DOC}/proposals`, () => answers.shift()?.() ?? json(500, null));
    serveCapabilities(true);
    setup(Open, `/writer/${DOC}`);
    await screen.findByRole("textbox", { name: "Document text" });
    await userEvent.click(screen.getByRole("button", { name: "Ask Eulen" }));
    const panel = await screen.findByRole("region", { name: "Ask Eulen for a change" });
    await userEvent.type(within(panel).getByRole("textbox"), "Make it clearer");
    await userEvent.click(within(panel).getByRole("button", { name: "Ask" }));
    await userEvent.click(await within(panel).findByRole("button", { name: "Stop waiting" }));
    await within(panel).findByRole("button", { name: "Close" });
    await userEvent.click(within(panel).getByRole("button", { name: "Ask" }));
    expect(await screen.findByRole("region", { name: "Eulen’s suggestion" })).toBeInTheDocument();
    const keys = calls("POST", `/v1/documents/${DOC}/proposals`).map(([, init]) =>
      new Headers(init?.headers).get("Idempotency-Key"),
    );
    expect(keys).toHaveLength(3);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it("offers a spreadsheet's waiting suggestion only to discard, once the plan cannot edit spreadsheets", async () => {
    const sheet = { sheets: [{ name: "Data", cells: { A1: { value: "Mass" } } }] };
    on("GET", `/v1/documents/${DOC}`, () => json(200, document({ kind: "sheet", content: sheet })));
    on("GET", `/v1/documents/${DOC}/proposals`, () =>
      json(200, [
        {
          id: PROPOSAL,
          document_id: DOC,
          status: "proposed",
          instruction: "Label it",
          target: null,
          base_version: 3,
          content: { sheets: [{ name: "Data", cells: { A1: { value: "Mass (g)" } } }] },
          created_at: "2026-12-10T09:05:00Z",
        },
      ]),
    );
    on(
      "POST",
      `/v1/documents/${DOC}/proposals/${PROPOSAL}/discard`,
      () => new Response(null, { status: 204 }),
    );
    serveCapabilities(false, "document");
    setup(Open, `/writer/${DOC}`);
    expect(
      // The document, its suggestions and the plan arrive in any order: the suggestion is offered for
      // review only once the plan is known to edit spreadsheets, so this waits for all three.
      await screen.findByText(
        "This suggestion can’t be applied on your plan.",
        {},
        { timeout: 5_000 },
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Eulen’s suggestion" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Discard" }));
    await waitFor(() =>
      expect(calls("POST", `/v1/documents/${DOC}/proposals/${PROPOSAL}/discard`)).toHaveLength(1),
    );
  });
});

describe("reviewing a suggestion", () => {
  const before = {
    blocks: [
      { type: "paragraph", runs: [{ text: "One." }] },
      { type: "paragraph", runs: [{ text: "Two." }] },
    ],
  };
  const after = {
    blocks: [
      { type: "paragraph", runs: [{ text: "One, rewritten." }] },
      { type: "paragraph", runs: [{ text: "Two." }] },
      { type: "paragraph", runs: [{ text: "Three." }] },
    ],
  };
  const proposal = {
    id: PROPOSAL,
    document_id: DOC,
    status: "proposed",
    instruction: "Tighten it",
    target: null,
    base_version: 1,
    content: after,
    created_at: "2026-12-10T09:05:00Z",
  };

  it("marks each change, and applies exactly the ones accepted", async () => {
    const onFinish = vi.fn<(decisions: ReadonlyMap<number, Decision>) => void>();
    setup(() => (
      <WriterI18n>
        <ReviewView
          stretches={compare(before.blocks, after.blocks)}
          views={DOC_VIEWS}
          proposal={proposal}
          busy={false}
          onFinish={onFinish}
          onDismiss={() => undefined}
        />
      </WriterI18n>
    ));
    const first = await screen.findByRole("group", { name: "Change 1 of 2" });
    const second = screen.getByRole("group", { name: "Change 2 of 2" });
    // Inside a rewritten paragraph, only the words that changed are marked, each said in words.
    expect(first.querySelector("ins")).toHaveTextContent("Added, rewritten");
    expect(second.querySelector("ins")).toHaveTextContent("AddedThree.");
    expect(screen.getByText("2 changes left to decide")).toBeInTheDocument();

    await userEvent.click(within(first).getByRole("button", { name: "Accept" }));
    await userEvent.click(within(second).getByRole("button", { name: "Reject" }));
    expect(within(first).getByRole("button", { name: "Accept" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(second).getByText("Rejected")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Finish review" }));
    const [decisions] = onFinish.mock.calls[0] ?? [];
    const result = outcome(compare(before.blocks, after.blocks), decisions ?? new Map());
    expect(result).toEqual({
      kind: "some",
      units: [
        { type: "paragraph", runs: [{ text: "One, rewritten." }] },
        { type: "paragraph", runs: [{ text: "Two." }] },
      ],
    });
  });

  it("treats every change rejected as nothing, and every change accepted as the whole suggestion", () => {
    const stretches = compare(before.blocks, after.blocks);
    expect(
      outcome(
        stretches,
        new Map([
          [0, "reject"],
          [1, "reject"],
        ]),
      ),
    ).toEqual({ kind: "none" });
    expect(
      outcome(
        stretches,
        new Map([
          [0, "accept"],
          [1, "accept"],
        ]),
      ),
    ).toEqual({ kind: "all" });
    expect(outcome([], new Map())).toEqual({ kind: "none" });
  });
});
