import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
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
const { ReviewView } = await import("./Review");
const { WriterI18n } = await import("./WriterI18n");
const { compareUnits } = await import("./diff");
const { SLIDES_VIEWS } = await import("./SlidesView");
const { SLIDES_KIND } = await import("./slides");
type SlidesContent = import("./slides").SlidesContent;

const DOC = "7d2a4f60-1b8e-4c2d-9e3f-5a6b7c8d9e11";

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
function saves(): SlidesContent[] {
  return fetchMock.mock.calls.flatMap(([input, init]) => {
    if (init?.method !== "PATCH" || new URL(urlOf(input)).pathname !== `/v1/documents/${DOC}`) {
      return [];
    }
    const body: unknown = typeof init.body === "string" ? JSON.parse(init.body) : null;
    const content =
      typeof body === "object" && body !== null && "content" in body
        ? SLIDES_KIND.parse(body.content)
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

const DECK: SlidesContent = {
  slides: [
    { title: "Introduction", bullets: ["Why it matters", "What we found"] },
    { title: "Method", bullets: [], notes: "Mention the sample size." },
    { title: "", bullets: [] },
  ],
};

function serve(content: SlidesContent, writer: "document" | "structured") {
  let version = 3;
  on("GET", `/v1/documents/${DOC}`, () =>
    json(200, {
      id: DOC,
      kind: "slides",
      title: "Talk",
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
      kind: "slides",
      title: "Talk",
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

async function outline() {
  return within(await screen.findByRole("navigation", { name: "Slides" }));
}

/** The outline's slides: the buttons that choose one, not the chosen one's menu. */
function entries(list: ReturnType<typeof within>) {
  return within(list.getByRole("list"))
    .getAllByRole("button")
    .filter((button) => !button.hasAttribute("aria-haspopup"));
}

const title = () => screen.getByRole("textbox", { name: "Slide title" });

/** The last toast's Undo, pressed. */
function pressToastUndo() {
  const action = toast.mock.calls.at(-1)?.[0]?.["action"];
  if (typeof action !== "object" || action === null || !("onAction" in action)) {
    throw new Error("expected an Undo action");
  }
  expect(action).toMatchObject({ label: "Undo" });
  if (typeof action.onAction === "function") action.onAction();
}

describe("the slides editor", () => {
  it("lists the slides in order and shows the one chosen", async () => {
    serve(DECK, "structured");
    open();
    const list = await outline();
    const buttons = entries(list);
    expect(buttons.map((button) => button.textContent)).toEqual([
      "1Introduction",
      "2Method",
      "3Untitled slide",
    ]);
    expect(buttons[0]).toHaveAttribute("aria-current", "true");
    expect(title()).toHaveValue("Introduction");
    expect(screen.getByRole("textbox", { name: "Point 2" })).toHaveValue("What we found");

    await userEvent.click(buttons[1] ?? document.body);
    expect(entries(list)[1]).toHaveAttribute("aria-current", "true");
    expect(entries(list)[0]).not.toHaveAttribute("aria-current");
    expect(title()).toHaveValue("Method");
    expect(screen.getByRole("textbox", { name: "Speaker notes" })).toHaveValue(
      "Mention the sample size.",
    );
    expect(screen.getByText("Slide 2 of 3", { selector: "p" })).toBeInTheDocument();
    // A slide with no points offers its first.
    expect(screen.getByRole("button", { name: "Add a point" })).toBeInTheDocument();

    // The arrow keys move between the slides, choosing each.
    await userEvent.keyboard("{ArrowDown}");
    expect(entries(list)[2]).toHaveFocus();
    expect(title()).toHaveValue("");
    expect(title()).toHaveAttribute("placeholder", "Slide title");
  });

  it("adds a slide after the current one and puts the cursor in its title", async () => {
    serve(DECK, "structured");
    open();
    const list = await outline();
    await userEvent.click(screen.getByRole("button", { name: "Add slide" }));
    expect(entries(list)).toHaveLength(4);
    expect(entries(list)[1]).toHaveAttribute("aria-current", "true");
    expect(title()).toHaveFocus();
    expect(title()).toHaveValue("");
  });

  it("moves a slide from its menu, and the choice follows it", async () => {
    serve(DECK, "structured");
    open();
    const list = await outline();
    await userEvent.click(list.getByRole("button", { name: "More for slide 1" }));
    expect(await screen.findByRole("menuitem", { name: "Move up" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Move down" }));
    expect(entries(list).map((button) => button.textContent)).toEqual([
      "1Method",
      "2Introduction",
      "3Untitled slide",
    ]);
    expect(entries(list)[1]).toHaveAttribute("aria-current", "true");
  });

  it("deletes a slide with Undo in a toast that puts it back and chooses it", async () => {
    serve(DECK, "structured");
    open();
    const list = await outline();
    await userEvent.click(entries(list)[1] ?? document.body);
    await userEvent.click(list.getByRole("button", { name: "More for slide 2" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete slide" }));
    expect(entries(list).map((button) => button.textContent)).toEqual([
      "1Introduction",
      "2Untitled slide",
    ]);
    expect(toast.mock.calls.at(-1)?.[0]).toMatchObject({ title: "Slide 2 deleted" });

    pressToastUndo();
    await waitFor(() =>
      expect(entries(list).map((button) => button.textContent)).toEqual([
        "1Introduction",
        "2Method",
        "3Untitled slide",
      ]),
    );
    expect(entries(list)[1]).toHaveAttribute("aria-current", "true");
    expect(title()).toHaveValue("Method");
  });

  it("saves the title, points and notes as they are written, and saves now on Ctrl+S", async () => {
    serve(DECK, "structured");
    open();
    await outline();
    await userEvent.type(title(), " to it");
    await userEvent.type(screen.getByRole("textbox", { name: "Point 1" }), "!");
    await userEvent.type(screen.getByRole("textbox", { name: "Speaker notes" }), "Smile.");
    await userEvent.keyboard("{Control>}s{/Control}");
    await waitFor(() => expect(saves().length).toBeGreaterThan(0));
    expect(saves().at(-1)?.slides[0]).toEqual({
      title: "Introduction to it",
      bullets: ["Why it matters!", "What we found"],
      notes: "Smile.",
    });
  });

  it("starts the next point on Enter, and removes an empty one on Backspace", async () => {
    serve(DECK, "structured");
    open();
    await outline();
    const second = screen.getByRole("textbox", { name: "Point 2" });
    await userEvent.click(second);
    await userEvent.keyboard("{End}{Enter}");
    const third = screen.getByRole("textbox", { name: "Point 3" });
    expect(third).toHaveFocus();
    expect(third).toHaveValue("");
    await userEvent.keyboard("{Backspace}");
    expect(screen.queryByRole("textbox", { name: "Point 3" })).toBeNull();
    const back = screen.getByRole("textbox", { name: "Point 2" });
    expect(back).toHaveFocus();
    expect(back).toHaveProperty("selectionStart", "What we found".length);
  });

  it("undoes and redoes the editor's own steps, typing in one field as one step", async () => {
    serve(DECK, "structured");
    open();
    await outline();
    await userEvent.type(title(), " part");
    expect(title()).toHaveValue("Introduction part");
    await userEvent.keyboard("{Control>}z{/Control}");
    expect(title()).toHaveValue("Introduction");
    await userEvent.keyboard("{Control>}{Shift>}z{/Shift}{/Control}");
    expect(title()).toHaveValue("Introduction part");
    await userEvent.keyboard("{Control>}z{/Control}");
    await userEvent.keyboard("{Control>}y{/Control}");
    expect(title()).toHaveValue("Introduction part");
    const undo = screen.getByRole("button", { name: "Undo" });
    expect(undo).toHaveAttribute("aria-keyshortcuts", "Control+Z Meta+Z");
    await userEvent.click(undo);
    expect(title()).toHaveValue("Introduction");
  });

  it("says a title over its limit rather than cutting it", async () => {
    serve(DECK, "structured");
    open();
    await outline();
    await userEvent.click(title());
    await userEvent.paste("x".repeat(200));
    expect(title()).toHaveAttribute("aria-invalid", "true");
    expect(title()).toHaveAccessibleDescription(
      "A slide title can be up to 200 characters. This one has 212, so it can’t be saved until it’s shorter.",
    );
  });

  it("is read-only where the plan cannot edit slides", async () => {
    serve(DECK, "document");
    open();
    const list = await outline();
    await waitFor(() => expect(title()).toHaveAttribute("readonly"));
    expect(screen.getByText("Not in your plan.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add slide" })).toBeDisabled();
    expect(list.getByRole("button", { name: "More for slide 1" })).toBeDisabled();
    expect(screen.getByRole("textbox", { name: "Point 1" })).toHaveAttribute("readonly");
    expect(screen.getByRole("textbox", { name: "Speaker notes" })).toHaveAttribute("readonly");
    // Choosing a slide to read it still works.
    await userEvent.click(entries(list)[1] ?? document.body);
    expect(title()).toHaveValue("Method");
    expect(saves()).toHaveLength(0);
  });

  it("reads in Arabic, with Arabic-Indic numbers and each field in its own direction", async () => {
    serve(DECK, "structured");
    open("ar");
    const list = within(await screen.findByRole("navigation", { name: "الشرائح" }));
    expect(entries(list).map((button) => button.textContent)).toEqual([
      "١Introduction",
      "٢Method",
      "٣شريحة بلا عنوان",
    ]);
    const field = screen.getByRole("textbox", { name: "عنوان الشريحة" });
    expect(field).toHaveAttribute("dir", "auto");
    expect(screen.getByText("الشريحة ١ من ٣", { selector: "p" })).toBeInTheDocument();
  });
});

describe("a suggestion to slides, under review", () => {
  it("shows a slide rewritten in place by what changed in it, said in words", async () => {
    const before: SlidesContent = {
      slides: [
        { title: "Our method", bullets: ["Survey", "Interviews"], notes: "Keep it short." },
        { title: "Thanks", bullets: [] },
      ],
    };
    const after: SlidesContent = {
      slides: [
        { title: "Our new method", bullets: ["Survey", "Focus groups"], notes: "Keep it short." },
        { title: "Thanks", bullets: [] },
        { title: "Questions", bullets: [] },
      ],
    };
    setDeviceLocale("en");
    render(
      <I18nProvider locale="en">
        <WriterI18n>
          <ReviewView
            stretches={compareUnits(before.slides, after.slides, SLIDES_KIND.key)}
            views={SLIDES_VIEWS}
            proposal={{
              id: "7d2a4f60-1b8e-4c2d-9e3f-5a6b7c8d9e13",
              document_id: DOC,
              status: "proposed",
              instruction: "Update it",
              target: null,
              base_version: 1,
              content: after,
              created_at: "2026-12-10T09:05:00Z",
            }}
            busy={false}
            onFinish={() => undefined}
            onDismiss={() => undefined}
          />
        </WriterI18n>
      </I18nProvider>,
    );
    const change = await screen.findByRole("group", { name: "Change 1 of 2" });
    const heading = within(change).getByRole("heading", { level: 3, name: /Our/ });
    expect(heading.querySelector("ins")).toHaveTextContent("Addednew");
    const points = within(change).getAllByRole("listitem");
    expect(points[0]).toHaveTextContent("Survey");
    expect(points[1]?.querySelector("del")).toHaveTextContent("RemovedInterviews");
    expect(points[1]?.querySelector("ins")).toHaveTextContent("AddedFocus groups");
    expect(within(change).getByText("Speaker notes")).toBeInTheDocument();
    // A slide added whole is underlined whole, its title still a heading.
    const addition = screen.getByRole("group", { name: "Change 2 of 2" });
    const added = within(addition).getByRole("heading", { level: 3, name: /Questions/ });
    expect(added.closest("ins")).not.toBeNull();
  });
});
