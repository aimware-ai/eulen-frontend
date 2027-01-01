import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Fragment, type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { setDeviceLocale } from "../../lib/i18n/preference";
import type { WriterDocument } from "./api";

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

const signOuts = new Set<() => void>();
const auth = {
  onSignOut: (listener: () => void) => {
    signOuts.add(listener);
    return () => signOuts.delete(listener);
  },
};
vi.mock("../../lib/auth", () => ({ useAuth: () => auth }));

const { FeedbackPanel, useAskingFeedback } = await import("./FeedbackPanel");
const { WriterI18n } = await import("./WriterI18n");

const DOC = "7d2a4f60-1b8e-4c2d-9e3f-5a6b7c8d9e01";
const FIRST = "7d2a4f60-1b8e-4c2d-9e3f-5a6b7c8d9e11";
const SECOND = "7d2a4f60-1b8e-4c2d-9e3f-5a6b7c8d9e12";
const RUBRIC = "7d2a4f60-1b8e-4c2d-9e3f-5a6b7c8d9e13";

const DOCUMENT: WriterDocument = {
  id: DOC,
  kind: "doc",
  title: "Essay",
  content: { blocks: [] },
  version: 4,
  updated_at: "2026-12-20T09:00:00Z",
  course_id: null,
  retracted_sources: [],
};

function feedback(overrides: Record<string, unknown> = {}) {
  return {
    id: FIRST,
    document_id: DOC,
    version: 4,
    revision_id: null,
    instructions: "Argue one side.",
    rubric_item_id: null,
    rubric_title: null,
    compared_with_id: null,
    summary: "A clear start.",
    criteria: [
      {
        name: "Argument",
        level: "developing",
        earlier_level: null,
        reason: "The claim comes late.",
        points: [{ comment: "Say it first.", quote: "In conclusion, trade grew." }],
        next_step: "Move the claim up.",
        progress: null,
      },
    ],
    created_at: "2026-12-20T09:00:00Z",
    ...overrides,
  };
}

const fetchMock = vi.fn<typeof fetch>();
let given: unknown[] = [];
let answer: () => Response | Promise<Response> = () => json(201, feedback());

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

class RestingMatrix {
  m41 = 0;
  m42 = 0;
  a = 1;
}

beforeEach(() => {
  vi.stubGlobal("DOMMatrixReadOnly", RestingMatrix);
  given = [];
  answer = () => json(201, feedback());
  fetchMock.mockImplementation((input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.pathname === `/v1/documents/${DOC}/feedback`) {
      return Promise.resolve(init?.method === "POST" ? answer() : json(200, given));
    }
    if (url.pathname === "/v1/library/items") {
      return Promise.resolve(
        json(200, [{ id: RUBRIC, kind: "upload", title: "Essay rubric", ingest_status: "ready" }]),
      );
    }
    return Promise.resolve(json(404, { error: { code: "not_found", message: null } }));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  toast.mockClear();
  signOuts.clear();
  setDeviceLocale("en");
});

const posts = () => fetchMock.mock.calls.filter(([, init]) => init?.method === "POST");
const bodyOf = (init: RequestInit | undefined): unknown =>
  JSON.parse(typeof init?.body === "string" ? init.body : "null");

/** The screen, which can be left and come back to. */
function Visits({ children }: { children: (visit: number) => ReactNode }) {
  const [visit, setVisit] = useState(0);
  return (
    <>
      <button type="button" onClick={() => setVisit(visit + 1)}>
        Leave and come back
      </button>
      <Fragment key={visit}>{children(visit)}</Fragment>
    </>
  );
}

function setup({
  flush = () => Promise.resolve(true),
  onShowQuote = () => true,
  locale = "en",
  documents = [],
}: {
  flush?: () => Promise<boolean>;
  onShowQuote?: (quote: string) => boolean;
  locale?: "en" | "ar";
  /** What is open at each visit, where it is not the one document: null for no panel. */
  documents?: (WriterDocument | null)[];
} = {}) {
  setDeviceLocale(locale);
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => locale,
  });
  function Area({ document }: { document: WriterDocument }) {
    const asking = useAskingFeedback(document, flush);
    return (
      <FeedbackPanel
        document={document}
        asking={asking}
        onShowQuote={onShowQuote}
        onClose={() => undefined}
      />
    );
  }
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <WriterI18n>
          <Visits>
            {(visit) => {
              const open = documents[visit];
              return open === null ? null : <Area document={open ?? DOCUMENT} />;
            }}
          </Visits>
        </WriterI18n>
      ),
    }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(
    <I18nProvider locale={locale}>
      <ApiProvider client={client} queryClient={createQueryClient()}>
        <RouterProvider router={router} />
      </ApiProvider>
    </I18nProvider>,
  );
}

/** A save that lasts until `arrive`, and with it everything asked for after it. */
function holding() {
  const waiting: (() => void)[] = [];
  return {
    held: () =>
      new Promise<boolean>((resolve) => {
        waiting.push(() => resolve(true));
      }),
    arrive: () => waiting.shift()?.(),
  };
}

describe("feedback on a document", () => {
  it("is asked for with the work's instructions and its rubric, then read criterion by criterion", async () => {
    const shown = vi.fn<(quote: string) => boolean>(() => true);
    setup({ onShowQuote: shown });
    await userEvent.type(
      await screen.findByRole("textbox", { name: "Instructions (optional)" }),
      "  Argue one side. ",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Choose a rubric from your Library" }),
    );
    await userEvent.click(await screen.findByRole("radio", { name: "Essay rubric" }));
    expect(screen.getByRole("button", { name: "Remove the rubric" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Get feedback" }));

    expect(await screen.findByText("A clear start.")).toBeInTheDocument();
    expect(posts()).toHaveLength(1);
    expect(bodyOf(posts()[0]?.[1])).toEqual({
      instructions: "Argue one side.",
      rubric_item_id: RUBRIC,
    });
    const criterion = screen.getByRole("heading", { level: 3, name: "Argument" }).closest("li");
    expect(criterion).not.toBeNull();
    const remark = within(criterion ?? document.body);
    expect(remark.getByText("Developing")).toBeInTheDocument();
    expect(remark.getByText("In conclusion, trade grew.")).toBeInTheDocument();
    await userEvent.click(remark.getByRole("button", { name: "Show in document" }));
    expect(shown).toHaveBeenCalledWith("In conclusion, trade grew.");
    expect(toast).not.toHaveBeenCalled();
    expect(screen.getByText("Levels are guidance from Eulen, not a mark.")).toBeInTheDocument();
  });

  it("starts the reading at its heading as it arrives, and leaves someone who kept writing where they are", async () => {
    // A slow screen: what waits for its next frame comes after whatever is done meanwhile.
    vi.stubGlobal("requestAnimationFrame", () => 0);
    const { held, arrive } = holding();
    setup({ flush: held });
    await userEvent.click(await screen.findByRole("button", { name: "Get feedback" }));
    arrive();
    await screen.findByText("A clear start.");
    expect(screen.getByRole("heading", { name: "Feedback" })).toHaveFocus();

    await userEvent.click(screen.getByRole("button", { name: "Get feedback again" }));
    await userEvent.click(await screen.findByRole("button", { name: "Get feedback" }));
    const elsewhere = screen.getByRole("button", { name: "Leave and come back" });
    expect(toast).not.toHaveBeenCalled();
    elsewhere.focus();
    arrive();
    await screen.findByText("A clear start.");
    expect(elsewhere).toHaveFocus();
    // Nothing else would say so, to someone who does not see the panel change.
    expect(toast).toHaveBeenCalledExactlyOnceWith({
      status: "success",
      title: "Your feedback on \u2068Essay\u2069 is ready",
      id: `writer-feedback-${DOC}`,
    });

    // The panel closed and opened again meanwhile, and waited in: its heading is another one by then.
    await userEvent.click(screen.getByRole("button", { name: "Get feedback again" }));
    await userEvent.click(await screen.findByRole("button", { name: "Get feedback" }));
    await userEvent.click(elsewhere);
    screen.getByRole("textbox", { name: "Instructions (optional)" }).focus();
    arrive();
    await screen.findByText("A clear start.");
    expect(screen.getByRole("heading", { name: "Feedback" })).toHaveFocus();
    expect(toast).toHaveBeenCalledOnce();
  });

  it("tells someone who waits in another document's panel, and takes them nowhere", async () => {
    const { held, arrive } = holding();
    setup({
      flush: held,
      documents: [DOCUMENT, { ...DOCUMENT, id: SECOND, title: "Report" }],
    });
    await userEvent.click(await screen.findByRole("button", { name: "Get feedback" }));
    await userEvent.click(screen.getByRole("button", { name: "Leave and come back" }));
    const close = screen.getByRole("button", { name: "Close feedback" });
    close.focus();
    arrive();
    await waitFor(() => expect(toast).toHaveBeenCalledOnce());
    expect(close).toHaveFocus();
  });

  it("says nothing of a document once its student has signed out", async () => {
    const { held, arrive } = holding();
    answer = () => held().then(() => json(201, feedback()));
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Get feedback" }));
    await waitFor(() => expect(posts()).toHaveLength(1));
    await userEvent.click(screen.getByRole("button", { name: "Leave and come back" }));
    screen.getByRole("button", { name: "Leave and come back" }).focus();
    for (const signOut of signOuts) signOut();
    arrive();
    // Long enough for an answer to be read and told.
    await new Promise((resolve) => {
      setTimeout(resolve, 100);
    });
    expect(toast).not.toHaveBeenCalled();
  });

  it("tells a student who closed the panel that the feedback did not come", async () => {
    const { held, arrive } = holding();
    answer = () => json(422, { error: { code: "invalid_scope", message: null } });
    setup({ flush: held, documents: [DOCUMENT, null] });
    await userEvent.click(await screen.findByRole("button", { name: "Get feedback" }));
    await userEvent.click(screen.getByRole("button", { name: "Leave and come back" }));
    arrive();
    await waitFor(() =>
      expect(toast).toHaveBeenCalledExactlyOnceWith({
        status: "failure",
        title: "Your feedback on \u2068Essay\u2069 didn’t arrive",
        description: "Open Feedback in the document to see why and to ask again.",
        id: `writer-feedback-${DOC}`,
      }),
    );
  });

  it("says so when the quoted words were rewritten since", async () => {
    given = [feedback()];
    setup({ onShowQuote: () => false });
    await userEvent.click(await screen.findByRole("button", { name: "Show in document" }));
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "These words aren’t in the document anymore." }),
    );
  });

  it("says what moved since the feedback it is compared with, and keeps the earlier one to read", async () => {
    const [criterion] = feedback().criteria;
    given = [
      feedback({
        id: SECOND,
        compared_with_id: FIRST,
        created_at: "2026-12-21T09:00:00Z",
        criteria: [
          { ...criterion, level: "good", earlier_level: "developing", progress: "Claim moved up." },
        ],
      }),
      feedback({ version: 3 }),
    ];
    setup();
    expect(await screen.findByText("Was Developing")).toBeInTheDocument();
    expect(screen.getByText("Claim moved up.")).toBeInTheDocument();
    expect(screen.getByText(/^Compared with your feedback from/)).toBeInTheDocument();
    expect(screen.queryByText("You’ve changed the document since this feedback.")).toBeNull();
    expect(screen.getByRole("combobox", { name: "Feedback from" })).toBeInTheDocument();
  });

  it("starts the next one from the same instructions, so the two can be compared", async () => {
    given = [feedback({ version: 3 })];
    setup();
    expect(
      await screen.findByText("You’ve changed the document since this feedback."),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Get feedback again" }));
    expect(screen.getByRole("textbox", { name: "Instructions (optional)" })).toHaveValue(
      "Argue one side.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Back to feedback" }));
    expect(screen.getByText("A clear start.")).toBeInTheDocument();
  });

  it("is not asked for while the latest changes cannot be saved", async () => {
    setup({ flush: () => Promise.resolve(false) });
    await userEvent.click(await screen.findByRole("button", { name: "Get feedback" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("need to be saved first");
    expect(posts()).toHaveLength(0);
  });

  it("asks again under the same key after an answer lost on its way, and under a new one after a refusal", async () => {
    answer = () => json(503, { error: { code: "unavailable", message: null } });
    setup();
    const ask = await screen.findByRole("button", { name: "Get feedback" });
    const key = (index: number) => new Headers(posts()[index]?.[1]?.headers).get("Idempotency-Key");
    await userEvent.click(ask);
    // Tried again by itself first, with a pause between.
    await screen.findByRole("alert", {}, { timeout: 5_000 });
    const tried = posts().length;
    answer = () => json(422, { error: { code: "invalid_scope", message: null } });
    await userEvent.click(screen.getByRole("button", { name: "Get feedback" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("nothing to read in the document"),
    );
    expect(key(tried)).toBe(key(0));
    answer = () => json(201, feedback());
    await userEvent.click(screen.getByRole("button", { name: "Get feedback" }));
    await screen.findByText("A clear start.");
    expect(key(tried + 1)).not.toBe(key(0));
  });

  it("waits for feedback still being written, under the same key, and shows it when it is there", async () => {
    answer = () =>
      json(429, {
        error: { code: "too_many_actions", message: "You already have things running." },
      });
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Get feedback" }));
    expect(await screen.findByText(/^Your feedback isn’t ready yet\./)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    answer = () => json(201, feedback());
    expect(await screen.findByText("A clear start.", {}, { timeout: 5_000 })).toBeInTheDocument();
    const keys = posts().map(([, init]) => new Headers(init?.headers).get("Idempotency-Key"));
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(1);
  });

  it("stays on its way when the editing area starts afresh, and is neither lost nor asked for twice", async () => {
    answer = () => json(429, { error: { code: "too_many_actions", message: null } });
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Get feedback" }));
    await screen.findByText(/^Your feedback isn’t ready yet\./);
    await userEvent.click(screen.getByRole("button", { name: "Leave and come back" }));
    expect(await screen.findByText(/^Your feedback isn’t ready yet\./)).toBeInTheDocument();
    answer = () => json(201, feedback());
    expect(await screen.findByText("A clear start.", {}, { timeout: 5_000 })).toBeInTheDocument();
    const keys = posts().map(([, init]) => new Headers(init?.headers).get("Idempotency-Key"));
    expect(new Set(keys).size).toBe(1);
  });

  it("shows feedback that came after all rather than that it did not, and offers a failed ask as it was", async () => {
    answer = () => json(500, { error: { code: "internal", message: null } });
    given = [feedback({ version: 3 })];
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "Get feedback again" }));
    const field = screen.getByRole("textbox", { name: "Instructions (optional)" });
    await userEvent.clear(field);
    await userEvent.type(field, "Judge the sources.");
    await userEvent.click(screen.getByRole("button", { name: "Get feedback" }));
    await screen.findByRole("alert", {}, { timeout: 5_000 });
    await userEvent.click(screen.getByRole("button", { name: "Leave and come back" }));
    expect(await screen.findByRole("textbox", { name: "Instructions (optional)" })).toHaveValue(
      "Judge the sources.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Back to feedback" }));
    await userEvent.click(screen.getByRole("button", { name: "Get feedback again" }));
    given = [feedback({ id: SECOND, summary: "Sources are used well." }), ...given];
    await userEvent.click(screen.getByRole("button", { name: "Get feedback" }));
    expect(
      await screen.findByText("Sources are used well.", {}, { timeout: 5_000 }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    // Another can still be asked for.
    await userEvent.click(screen.getByRole("button", { name: "Get feedback again" }));
    expect(screen.getByRole("button", { name: "Get feedback" })).toBeEnabled();
  }, 15_000);

  it("gives one reading minutes rather than the usual 15 seconds", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTimeAsync(ms) });
      const reading = Promise.withResolvers<Response>();
      const usual = fetchMock.getMockImplementation();
      fetchMock.mockImplementation((input, init) =>
        init?.method === "POST"
          ? new Promise((resolve, reject) => {
              reading.promise.then(resolve, reject);
              init.signal?.addEventListener("abort", () => reject(new Error("given up on")));
            })
          : (usual?.(input, init) ?? Promise.reject(new Error("no answer"))),
      );
      setup();
      await user.click(await screen.findByRole("button", { name: "Get feedback" }));
      await waitFor(() => expect(posts()).toHaveLength(1));
      await vi.advanceTimersByTimeAsync(60_000);
      expect(posts()).toHaveLength(1);
      reading.resolve(json(201, feedback()));
      expect(await screen.findByText("A clear start.")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("reads in Arabic", async () => {
    given = [feedback()];
    setup({ locale: "ar" });
    expect(await screen.findByText("قيد التطوّر")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "اعرضه في المستند" })).toBeInTheDocument();
  });
});
