import { cleanup, render, screen, waitFor } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster } from "../../components/toast/Toaster";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { default: MissedReview } = await import("./MissedReview");

const THREAD = "0b9d5c52-2a4e-4b57-8f0e-1c9f6f0f7a10";
const LAST = "0b9d5c52-2a4e-4b57-8f0e-1c9f6f0f7a11";
const CARD = "0b9d5c52-2a4e-4b57-8f0e-1c9f6f0f7a12";
const SET = "0b9d5c52-2a4e-4b57-8f0e-1c9f6f0f7a13";
const REVIEW = `POST /v1/threads/${THREAD}/missed/review`;
const SAVE = `POST /v1/threads/${THREAD}/missed`;

/** Made up for these tests. */
const FOUND = {
  missed: [
    {
      kind: "concept",
      prompt: "Why do leaves look green?",
      answer: "They reflect green light.",
      said: "They absorb green light",
      card_id: null,
      times_missed: 0,
    },
    {
      kind: "question",
      prompt: "Where is DNA kept?",
      answer: "In the nucleus.",
      said: "In the wall",
      card_id: CARD,
      times_missed: 2,
    },
  ],
  reviewed_through: LAST,
  complete: false,
};
const SAVED = {
  card_set: {
    id: SET,
    title: "Cells",
    kind: "flashcards",
    created_by: "generated",
    created_at: "2026-12-23T09:00:00+00:00",
    card_count: 1,
    due_count: 1,
    new_count: 0,
  },
};

class IdentityMatrix {
  readonly a = 1;
  readonly m41 = 0;
  readonly m42 = 0;
}

let sent: { route: string; body: unknown }[] = [];
let answers: Record<string, { status: number; body: unknown }> = {};

function show(onClose: () => void, queryClient = createQueryClient()) {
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
        <>
          <MissedReview threadId={THREAD} newest={LAST} onClose={onClose} />
          <Toaster />
        </>
      ),
    }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(
    <I18nProvider locale="en">
      <ApiProvider client={client} queryClient={queryClient}>
        <RouterProvider router={router} />
      </ApiProvider>
    </I18nProvider>,
  );
  return queryClient;
}

describe("going over what a conversation missed", () => {
  beforeEach(() => {
    sent = [];
    answers = { [REVIEW]: { status: 200, body: FOUND }, [SAVE]: { status: 200, body: SAVED } };
    vi.stubGlobal("DOMMatrixReadOnly", IdentityMatrix);
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const route = `${request.method} ${new URL(request.url).pathname}`;
      const text = await request.text();
      sent.push({ route, body: text === "" ? null : JSON.parse(text) });
      const answer = answers[route] ?? { status: 404, body: {} };
      return Response.json(answer.body, { status: answer.status });
    });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("reads only when asked, then keeps what the student left ticked, as they left it", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn<() => void>();
    show(onClose);
    const find = await screen.findByRole("button", { name: "Find them" });
    expect(sent).toHaveLength(0);
    await user.click(find);

    expect(await screen.findByText(/They absorb green light/)).toBeInTheDocument();
    expect(screen.getByText("You missed this 2 times before.")).toBeInTheDocument();
    expect(screen.getByText(/only its newest part was read/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "See or change the card" }));
    const answer = screen.getByLabelText("Answer");
    await user.clear(answer);
    await user.type(answer, "They reflect it.");
    await user.click(screen.getByRole("button", { name: "Save 2" }));

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sent[1]).toEqual({
      route: SAVE,
      body: {
        reviewed_through: LAST,
        missed: [
          {
            said: "They absorb green light",
            prompt: "Why do leaves look green?",
            answer: "They reflect it.",
          },
          { said: "In the wall", card_id: CARD },
        ],
      },
    });
  });

  it("saves nothing unticked, and nothing at all with none ticked", async () => {
    const user = userEvent.setup();
    show(vi.fn<() => void>());
    await user.click(await screen.findByRole("button", { name: "Find them" }));
    await user.click(await screen.findByRole("checkbox", { name: /Why do leaves/ }));
    await user.click(screen.getByRole("checkbox", { name: /Where is DNA/ }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Choose at least one to save.")).toBeInTheDocument();
    expect(sent).toHaveLength(1);
  });

  it("opens a card left without an answer and says what it needs", async () => {
    const user = userEvent.setup();
    show(vi.fn<() => void>());
    await user.click(await screen.findByRole("button", { name: "Find them" }));
    const card = await screen.findByRole("button", { name: "See or change the card" });
    await user.click(card);
    await user.clear(screen.getByLabelText("Answer"));
    await user.click(card);
    await user.click(screen.getByRole("button", { name: "Save 2" }));
    await waitFor(() => expect(screen.getByLabelText("Answer")).toHaveFocus());
    expect(screen.getByLabelText("Answer")).toHaveAttribute("aria-invalid", "true");
    expect(sent).toHaveLength(1);
  });

  it("shows what was found again without a second, charged reading", async () => {
    const user = userEvent.setup();
    const queryClient = show(vi.fn<() => void>());
    await user.click(await screen.findByRole("button", { name: "Find them" }));
    await screen.findByText(/They absorb green light/);
    cleanup();
    show(vi.fn<() => void>(), queryClient);
    expect(await screen.findByText(/They absorb green light/)).toBeInTheDocument();
    expect(sent).toHaveLength(1);
  });

  it("says when there is nothing new, and why a reading failed", async () => {
    const user = userEvent.setup();
    answers[REVIEW] = { status: 200, body: { missed: [] } };
    show(vi.fn<() => void>());
    await user.click(await screen.findByRole("button", { name: "Find them" }));
    expect(await screen.findByText("Nothing new to go over here.")).toBeInTheDocument();
    cleanup();

    answers[REVIEW] = { status: 403, body: { error: { code: "not_entitled" } } };
    show(vi.fn<() => void>());
    await user.click(await screen.findByRole("button", { name: "Find them" }));
    expect(await screen.findByText("We couldn’t read this conversation.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Find them" })).toBeEnabled();
  });
});
