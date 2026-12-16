import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../../lib/api";
import { I18nProvider } from "../../../lib/i18n/I18nProvider";
import { setDeviceLocale } from "../../../lib/i18n/preference";

vi.mock("../../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));
const toast = Object.assign(vi.fn<(input: Record<string, unknown>) => void>(), {
  update: vi.fn<() => void>(),
  dismiss: vi.fn<() => void>(),
});
vi.mock("../../../components/toast/toast", () => ({ toast }));
vi.mock("../../../lib/auth", () => ({
  useAuth: () => ({ onSignOut: () => () => undefined }),
  useSession: () => ({ status: "signed_in", userId: "user" }),
}));

const { DocumentStudio } = await import("./DocumentStudio");
const { DocumentBarSlot } = await import("./bar");
const { OUTLINE_KEY, PAGE_WIDTH_KEY } = await import("./device");

const DOC = "7d2a4f60-1b8e-4c2d-9e3f-5a6b7c8d9e01";

type Handler = (url: string, init: RequestInit | undefined) => Response | undefined;
const fetchMock = vi.fn<typeof fetch>();
let handlers: Handler[] = [];

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function urlOf(input: Parameters<typeof fetch>[0]): string {
  return typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
}

function on(method: string, path: string, answer: () => Response) {
  handlers.push((url, init) =>
    (init?.method ?? "GET") === method && new URL(url).pathname === path ? answer() : undefined,
  );
}

class RestingMatrix {
  m41 = 0;
  m42 = 0;
  a = 1;
}

beforeEach(() => {
  vi.stubGlobal("DOMMatrixReadOnly", RestingMatrix);
  window.localStorage.clear();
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
  setDeviceLocale("en");
});

const BLOCKS = [
  { type: "heading", level: 1, text: "Photosynthesis" },
  { type: "paragraph", runs: [{ text: "Plants turn light into energy." }] },
  { type: "heading", level: 2, text: "Inputs" },
  { type: "bullet_list", items: [[{ text: "Water" }], [{ text: "Carbon dioxide" }]] },
];

function document(overrides: Record<string, unknown> = {}) {
  return {
    id: DOC,
    kind: "doc",
    title: "Biology notes",
    content: { blocks: BLOCKS },
    version: 3,
    updated_at: "2026-12-10T09:00:00Z",
    ...overrides,
  };
}

/** The workspace's frame as the document meets it: the bar's place for it, then the page. */
function Screen() {
  return (
    <>
      <header>
        <DocumentBarSlot />
      </header>
      <main>
        <DocumentStudio documentId={DOC} />
      </main>
    </>
  );
}

function setup(locale: "en" | "ar" = "en") {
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
    history: createMemoryHistory({ initialEntries: [`/proposed/writer/${DOC}`] }),
  });
  render(
    <I18nProvider locale={locale}>
      <ApiProvider client={client} queryClient={createQueryClient()}>
        <RouterProvider router={router} />
      </ApiProvider>
    </I18nProvider>,
  );
  return router;
}

function serveDocument(overrides: Record<string, unknown> = {}) {
  on("GET", `/v1/documents/${DOC}`, () => json(200, document(overrides)));
  on("GET", `/v1/documents/${DOC}/proposals`, () => json(200, []));
}

describe("a document in the workspace", () => {
  it("heads the bar with its title, its save status and its actions", async () => {
    serveDocument();
    setup();
    const bar = await screen.findByRole("banner");
    expect(await within(bar).findByRole("heading", { level: 1, name: "Biology notes" })).toBe(
      within(bar).getByRole("heading"),
    );
    expect(within(bar).getByText("Saved")).toBeInTheDocument();
    expect(within(bar).getByRole("link", { name: "All documents" })).toHaveAttribute(
      "href",
      "/proposed/writer",
    );
    for (const name of ["Rename", "Ask Eulen", "History", "Download"]) {
      expect(within(bar).getByRole("button", { name })).toBeInTheDocument();
    }
    expect(within(bar).getByRole("button", { name: /^More for/ })).toBeInTheDocument();
  });

  it("opens the text to edit under one toolbar row, in the order a word processor's has", async () => {
    serveDocument();
    setup();
    const editor = await screen.findByRole("textbox", { name: "Document text" });
    expect(editor).toHaveTextContent("Plants turn light into energy.");
    const toolbar = screen.getByRole("toolbar", { name: "Formatting" });
    const names = within(toolbar)
      .getAllByRole("button")
      .map((control) => control.getAttribute("aria-label"));
    expect(names).toEqual([
      "Outline",
      "Undo",
      "Redo",
      "Bold",
      "Italic",
      "Link",
      "Bulleted list",
      "Numbered list",
    ]);
    expect(within(toolbar).getByRole("combobox", { name: "Text style" })).toBeInTheDocument();
    // One tab stop for the whole row (the ARIA toolbar pattern).
    const stops = [...toolbar.querySelectorAll<HTMLElement>("button, [role=combobox]")].filter(
      (control) => control.tabIndex === 0,
    );
    expect(stops).toHaveLength(1);
  });

  it("counts the words on the page", async () => {
    serveDocument();
    setup();
    const strip = await screen.findByRole("region", { name: "About this document" });
    // Photosynthesis (1) + Plants turn light into energy (5) + Inputs (1) + Water (1) + Carbon dioxide (2)
    expect(within(strip).getByText("10 words")).toBeInTheDocument();
  });

  it("counts them in Arabic's own form and digits", async () => {
    serveDocument();
    setup("ar");
    const strip = await screen.findByRole("region", { name: "عن هذا المستند" });
    expect(within(strip).getByText("١٠ كلمات")).toBeInTheDocument();
  });

  it("lists the headings in the outline, and takes the cursor to the one chosen", async () => {
    const scrolled = vi.fn<() => void>();
    Element.prototype.scrollIntoView = scrolled;
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      callback(0);
      return 0;
    });
    serveDocument();
    setup();
    const outline = await screen.findByRole("navigation", { name: "Outline" });
    const entries = within(outline).getAllByRole("button");
    expect(entries.map((entry) => entry.textContent)).toEqual(["Photosynthesis", "Inputs"]);
    expect(entries.map((entry) => entry.dataset["level"])).toEqual(["1", "2"]);
    await userEvent.click(within(outline).getByRole("button", { name: "Inputs" }));
    expect(scrolled).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(within(outline).getByRole("button", { name: "Inputs" })).toHaveAttribute(
        "aria-current",
        "location",
      ),
    );
  });

  it("says how an outline comes to have entries when the document has no headings", async () => {
    serveDocument({ content: { blocks: [{ type: "paragraph", runs: [{ text: "Words." }] }] } });
    setup();
    const outline = await screen.findByRole("navigation", { name: "Outline" });
    expect(
      within(outline).getByText("Headings you add appear here, so you can jump between them."),
    ).toBeInTheDocument();
  });

  it("keeps the outline closed, and the page's width, as chosen on this device", async () => {
    window.localStorage.setItem(OUTLINE_KEY, "closed");
    window.localStorage.setItem(PAGE_WIDTH_KEY, "standard");
    serveDocument();
    setup();
    await screen.findByRole("textbox", { name: "Document text" });
    expect(screen.queryByRole("navigation", { name: "Outline" })).toBeNull();
    expect(screen.getByRole("button", { name: "Outline" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(documentPage()).toHaveAttribute("data-width", "standard");
    await userEvent.click(screen.getByRole("button", { name: "Outline" }));
    expect(screen.getByRole("navigation", { name: "Outline" })).toBeInTheDocument();
    expect(window.localStorage.getItem(OUTLINE_KEY)).toBe("open");
  });

  it("fits the page to the window unless told otherwise, also for a stored value it does not know", async () => {
    window.localStorage.setItem(PAGE_WIDTH_KEY, "enormous");
    serveDocument();
    setup();
    await screen.findByRole("textbox", { name: "Document text" });
    expect(documentPage()).toHaveAttribute("data-width", "fit");
  });

  it("opens Ask Eulen beside the page, about the part the cursor is in or the whole document", async () => {
    serveDocument();
    setup();
    await screen.findByRole("textbox", { name: "Document text" });
    await userEvent.click(screen.getByRole("button", { name: "Ask Eulen" }));
    const panel = await screen.findByRole("region", { name: "Ask Eulen for a change" });
    expect(within(panel).getByRole("radio", { name: "The whole document" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ask Eulen" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("says in the page when the document is gone, with the way back", async () => {
    setup();
    expect(
      await screen.findByRole("heading", { name: "This document isn’t here" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Writer" })).toHaveAttribute(
      "href",
      "/proposed/writer",
    );
    expect(screen.queryByRole("toolbar")).toBeNull();
  });

  it("sends a spreadsheet to its approved screen", async () => {
    serveDocument({
      kind: "sheet",
      content: { sheets: [{ name: "Data", cells: { A1: { value: "Mass" } } }] },
    });
    const router = setup();
    await waitFor(() => expect(router.state.location.pathname).toBe(`/writer/${DOC}`));
  });
});

function documentPage(): HTMLElement {
  const page = window.document.querySelector<HTMLElement>(".eulen-studio-page");
  if (page === null) throw new Error("the page is not drawn");
  return page;
}
