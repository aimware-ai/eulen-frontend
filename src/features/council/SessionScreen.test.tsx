import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { publishAccountEvent } from "../../lib/api/account-events";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { ExportsProvider } from "../exports";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { SessionScreen } = await import("./SessionScreen");

const SESSION = "3c2b1a0f-9e8d-4c7b-8a69-5f4e3d2c1b0a";

function take(stage: string, position: number, agent_role: string | null, content: string) {
  return { stage, position, agent_role, content, diagrams: [] };
}

const TAKES = [
  take("take", 0, "precision", "Precise take."),
  take("take", 1, "lateral", "Lateral take."),
  take("take", 2, "practical", "Practical take."),
  take("take", 3, "skeptic", "Skeptical take."),
];

function session(overrides: Record<string, unknown> = {}) {
  return {
    id: SESSION,
    question: "Is the second law a statistical statement?",
    status: "running",
    takes: [],
    finished_at: null,
    created_at: "2026-12-09T10:00:00Z",
    skills: [],
    cancel_requested: false,
    ...overrides,
  };
}

const fetchMock = vi.fn<typeof fetch>();
let read: () => Response;
const cancels: string[] = [];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function urlOf(input: Parameters<typeof fetch>[0]): string {
  return typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
}

/** jsdom has no `DOMMatrixReadOnly`; a button's label morph reads one: an identity is where it rests. */
class IdentityMatrix {
  readonly a = 1;
  readonly m41 = 0;
  readonly m42 = 0;
}

beforeEach(() => {
  vi.stubGlobal("DOMMatrixReadOnly", IdentityMatrix);
  cancels.length = 0;
  fetchMock.mockImplementation((input, init) => {
    const url = urlOf(input);
    if (url.endsWith(`/v1/council/sessions/${SESSION}/stream`)) {
      // The session's own stream stays open with nothing to say: the ending comes from the page's reads.
      return new Promise<Response>(() => undefined);
    }
    if (init?.method === "POST" && url.endsWith(`/v1/council/sessions/${SESSION}/cancel`)) {
      cancels.push(url);
      return Promise.resolve(json(session({ cancel_requested: true })));
    }
    if (url.endsWith(`/v1/council/sessions/${SESSION}`)) return Promise.resolve(read());
    if (url.includes("/v1/skills")) return Promise.resolve(json({ categories: [] }));
    return Promise.resolve(json({ error: { code: "not_found", message: null } }, 404));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function setup() {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => "en",
  });
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <ExportsProvider>
          <SessionScreen sessionId={SESSION} />
        </ExportsProvider>
      ),
    }),
    history: createMemoryHistory({ initialEntries: [`/council/${SESSION}`] }),
  });
  render(
    <I18nProvider locale="en">
      <ApiProvider client={client} queryClient={createQueryClient()}>
        <RouterProvider router={router} />
      </ApiProvider>
    </I18nProvider>,
  );
}

describe("a Council session", () => {
  it("shows the takes as they are stored, and reads the session again when a stage finishes", async () => {
    read = () => json(session({ takes: TAKES.slice(0, 2) }));
    setup();
    expect(
      await screen.findByRole("heading", { name: "Is the second law a statistical statement?" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Writing independent takes").length).toBeGreaterThan(0);
    const takes = screen.getByRole("tablist", { name: "Takes" });
    expect(
      within(takes)
        .getAllByRole("tab")
        .map((tab) => tab.textContent),
    ).toEqual(["Precise", "Lateral"]);
    expect(screen.getByText("The answer comes once the takes are reviewed.")).toBeInTheDocument();

    read = () => json(session({ takes: TAKES }));
    publishAccountEvent({
      event: "council_stage",
      data: JSON.stringify({ session_id: SESSION, stage: "take" }),
    });
    await waitFor(() => expect(within(takes).getAllByRole("tab")).toHaveLength(4));
    expect(screen.getAllByText("Reviewing each take").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Step 2 of 3").length).toBeGreaterThan(0);
  });

  it("names a take by its number, so a review's “Take 2” can be found", async () => {
    const user = userEvent.setup();
    read = () => json(session({ takes: TAKES }));
    setup();
    await user.click(await screen.findByRole("tab", { name: "Lateral" }));
    expect(screen.getByRole("heading", { name: "Take 2: Lateral" })).toBeInTheDocument();
  });

  it("puts Eulen's answer first once it is written, with Copy and Export", async () => {
    read = () =>
      json(
        session({
          status: "completed",
          finished_at: "2026-12-09T10:02:00Z",
          takes: [
            ...TAKES,
            take("review", 0, "precision", "Review."),
            take("synthesis", 0, null, "Yes, in the sense that matters."),
          ],
        }),
      );
    setup();
    expect(await screen.findByText("Yes, in the sense that matters.")).toBeInTheDocument();
    // Opened after it ended: the page says how it ended, with no progress card.
    expect(screen.queryByText("Finished")).toBeNull();
    expect(screen.getByRole("button", { name: "Copy answer" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export report" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ask again" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("asks the session to stop when Cancel is pressed", async () => {
    const user = userEvent.setup();
    read = () => json(session());
    setup();
    await user.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(cancels).toHaveLength(1));
  });

  it("says a session that is not the student's is not here", async () => {
    read = () => json({ error: { code: "not_found", message: null } }, 404);
    setup();
    expect(await screen.findByText("This session isn’t here")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Council" })).toHaveAttribute(
      "href",
      "/council",
    );
  });
});

describe("a Council session that failed", () => {
  it("says it has no answer and charged nothing", async () => {
    read = () => json(session({ status: "failed", takes: TAKES.slice(0, 1) }));
    setup();
    expect(
      await screen.findByText(
        "This session didn’t finish, so it has no answer. You weren’t charged for it.",
      ),
    ).toBeInTheDocument();
  });
});
