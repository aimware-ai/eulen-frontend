import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiProvider,
  type ApiClient,
  createQueryClient,
  type RequestOptions,
  type TurnStreamOptions,
} from "../../lib/api";
import type { z } from "../../lib/api/zod";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { CouncilSession } from "./api";
import type { FollowedSession } from "./follow-store";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));

const { CouncilAnswerTrail, CouncilFollower, CouncilRunItem } = await import("./CouncilRun");
const { endedSessionsKey, threadKey } = await import("../conversation");
const { followSessionStore } = await import("./follow");
const { detailKey, stepsOf, trailKey } = await import("./trail");
const { sessionFocusAtHandOver } = await import("./follow-store");

const SESSION: CouncilSession = {
  id: "6d1f0000-0000-4000-8000-0000000000c1",
  thread_id: "6d1f0000-0000-4000-8000-000000000002",
  user_id: "6d1f0000-0000-4000-8000-000000000003",
  status: "running",
  question: "Should I learn statistics first?",
  message_id: null,
  cancel_requested: false,
};

const STEPS = stepsOf([
  {
    id: "c",
    seq: 1,
    kind: "convened",
    perspectives: [
      { id: "0", label: "precision" },
      { id: "1", label: "skeptic" },
    ],
  },
  { id: "t1", seq: 2, kind: "take", perspective_id: "0", conclusion: "Statistics first." },
  { id: "t2", seq: 3, kind: "take", perspective_id: "1", conclusion: null },
]);

function followed(fields: Partial<FollowedSession>): FollowedSession {
  return {
    trail: { steps: STEPS, cursor: 3, stale: false },
    report: "",
    revealFrom: null,
    revealFor: 0,
    revealed: false,
    outcome: null,
    settled: true,
    connection: "open",
    unavailable: false,
    ...fields,
  };
}

const unused = () => Promise.reject(new Error("unused"));

function clientOf(answer: (path: string) => Promise<unknown>): ApiClient {
  return {
    request: <Schema extends z.ZodType>(call: RequestOptions<Schema>) =>
      answer(call.path).then((value) => call.schema.parse(value)),
    requestPage: unused,
    requestBytes: unused,
    upload: unused,
    putToStorage: unused,
    readFromStorage: unused,
    readFileFromStorage: unused,
    stream: () => ({ close: () => undefined, lastEventId: null }),
    turnStream: () => ({ close: () => undefined, lastEventId: null }),
  };
}

const never = () => new Promise<unknown>(() => undefined);

const inIntl = (ui: ReactNode, locale: "en" | "ar" = "en") => (
  <I18nProvider locale={locale}>{ui}</I18nProvider>
);

/** In the app's words, with a client that never answers. */
const inThread = (ui: ReactNode) => (
  <ApiProvider client={clientOf(never)} queryClient={createQueryClient()}>
    {inIntl(ui)}
  </ApiProvider>
);

afterEach(() => {
  followSessionStore.reset();
  sessionFocusAtHandOver.clear();
});

describe("a Council session in its thread", () => {
  it("shows a member who did not start it where it stands, never its question or a step", () => {
    render(
      inThread(
        <CouncilRunItem
          session={{ ...SESSION, question: null }}
          own={false}
          askedBy="Sara"
          cancelling={false}
          away={false}
        />,
      ),
    );
    expect(screen.getByText("Sara’s question")).toBeVisible();
    expect(document.querySelector(".eulen-run-status")).toHaveTextContent("Weighing the question");
    expect(screen.queryByText(/Step d of 3/u)).toBeNull();
    expect(screen.getByText("The answer will appear here when it’s ready.")).toBeVisible();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("shows its student the views as they form, and the answer as it is revealed", () => {
    followSessionStore.set({ [SESSION.id]: followed({}) });
    const onCancel = vi.fn<() => void>();
    const { rerender } = render(
      inThread(
        <CouncilRunItem
          session={SESSION}
          own
          cancelling={false}
          away={false}
          onCancel={onCancel}
        />,
      ),
    );
    expect(screen.getByText("Statistics first.")).toBeVisible();
    expect(screen.getAllByRole("listitem")[1]).toHaveTextContent("Formed.");
    expect(screen.getByRole("button", { name: "Cancel" })).toBeVisible();
    followSessionStore.set({
      [SESSION.id]: followed({ report: "Learn statistics first.", revealed: true }),
    });
    rerender(
      inThread(
        <CouncilRunItem
          session={SESSION}
          own
          cancelling={false}
          away={false}
          onCancel={onCancel}
        />,
      ),
    );
    expect(screen.getByText("Writing the answer")).toBeInTheDocument();
    expect(screen.getByText("Learn statistics first.")).toBeVisible();
  });

  it("falls back to where it stands when its trail cannot be read", () => {
    followSessionStore.set({ [SESSION.id]: followed({ unavailable: true, trail: null }) });
    render(inThread(<CouncilRunItem session={SESSION} own cancelling={false} away={false} />));
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("reads its own question where the thread's list does not carry it", async () => {
    followSessionStore.set({ [SESSION.id]: followed({}) });
    const reads: string[] = [];
    render(
      <ApiProvider
        client={clientOf((path) => {
          reads.push(path);
          return Promise.resolve({ ...SESSION, takes: [] });
        })}
        queryClient={createQueryClient()}
      >
        {inIntl(
          <CouncilRunItem
            session={{ ...SESSION, question: null }}
            own
            cancelling={false}
            away={false}
          />,
        )}
      </ApiProvider>,
    );
    expect(await screen.findByText(SESSION.question ?? "")).toBeVisible();
    expect(reads).toEqual([`/v1/council/sessions/${SESSION.id}`]);
  });
});

describe("following the student's sessions", () => {
  it("keeps a session finished before its answer is delivered, and reads the thread again", async () => {
    const streams: TurnStreamOptions[] = [];
    const client: ApiClient = {
      ...clientOf(() =>
        Promise.resolve({ session_id: SESSION.id, status: "running", items: [], last_seq: 0 }),
      ),
      turnStream: (options) => {
        streams.push(options);
        return { close: () => undefined, lastEventId: null };
      },
    };
    const queryClient = createQueryClient();
    const invalidated = vi.spyOn(queryClient, "invalidateQueries");
    render(
      <ApiProvider client={client} queryClient={queryClient}>
        <CouncilFollower sessions={[SESSION]} />
      </ApiProvider>,
    );
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    act(() =>
      streams[0]?.onEvent({
        event: "done",
        data: JSON.stringify({ message_id: "" }),
        lastEventId: "1",
      }),
    );
    await vi.waitFor(() =>
      expect(invalidated).toHaveBeenCalledWith({ queryKey: threadKey(SESSION.thread_id ?? "") }),
    );
    // Gone from the thread's list, its answer not yet delivered: it stays, finished, until it is.
    expect(queryClient.getQueryData(endedSessionsKey(SESSION.thread_id ?? ""))).toEqual([
      { ...SESSION, status: "completed", message_id: null },
    ]);
  });
});

describe("a stored answer's session", () => {
  it("keeps its place, busy, until the trail is read, and says so in place if it cannot be", async () => {
    const waiting = render(
      <ApiProvider client={clientOf(never)} queryClient={createQueryClient()}>
        {inIntl(<CouncilAnswerTrail sessionId={SESSION.id} question={SESSION.question} />)}
      </ApiProvider>,
    );
    const kept = waiting.container.querySelector("section.eulen-run");
    expect(kept).toHaveAttribute("aria-busy", "true");
    expect(kept).toHaveAccessibleName("Loading how Council weighed this answer");
    expect(kept).toHaveTextContent(`Council${SESSION.question}Finished`);
    waiting.unmount();

    render(
      <ApiProvider
        client={clientOf(() => Promise.reject(new Error("refused")))}
        queryClient={createQueryClient()}
      >
        {inIntl(<CouncilAnswerTrail sessionId={SESSION.id} question={SESSION.question} />)}
      </ApiProvider>,
    );
    expect(
      await screen.findByText("How Council weighed this answer couldn’t be loaded."),
    ).toBeVisible();
  });

  it("folds its views above the answer, each full view a disclosure away, read when opened", async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(trailKey(SESSION.id), {
      sessionId: SESSION.id,
      status: "completed",
      steps: STEPS,
      lastSeq: 3,
    });
    const reads: string[] = [];
    render(
      <ApiProvider
        client={clientOf((path) => {
          reads.push(path);
          return Promise.resolve({
            ...SESSION,
            status: "completed",
            takes: [
              { stage: "take", position: 0, agent_role: "precision", content: "The precise take." },
              { stage: "take", position: 1, agent_role: "skeptic", content: "The skeptical take." },
            ],
          });
        })}
        queryClient={queryClient}
      >
        {inIntl(<CouncilAnswerTrail sessionId={SESSION.id} question={SESSION.question} />)}
      </ApiProvider>,
    );
    expect(document.querySelector(".eulen-run-status")).toHaveTextContent("Finished");
    expect(screen.getByText("Weighed 2 views.")).toBeVisible();
    expect(reads).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Show the views" }));
    await userEvent.click(
      screen.getByRole("button", { name: /^Read the full view: .The skeptical view.$/u }),
    );
    // The panel opens on the Disclosure's motion: visible once it has.
    await waitFor(() => expect(screen.getByText("The skeptical take.")).toBeVisible());
    expect(reads).toEqual([`/v1/council/sessions/${SESSION.id}`]);
    expect(queryClient.getQueryData(detailKey(SESSION.id))).toBeDefined();
  });

  it("reads a full view again where the session's read was taken while it still worked", async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(trailKey(SESSION.id), {
      sessionId: SESSION.id,
      status: "completed",
      steps: STEPS,
      lastSeq: 3,
    });
    // As the composer seeds it at the start, or a reload's read of the question leaves it.
    queryClient.setQueryData(detailKey(SESSION.id), { ...SESSION, status: "queued", takes: [] });
    const reads: string[] = [];
    render(
      <ApiProvider
        client={clientOf((path) => {
          reads.push(path);
          return Promise.resolve({
            ...SESSION,
            status: "completed",
            takes: [
              { stage: "take", position: 0, agent_role: "precision", content: "The precise take." },
              { stage: "take", position: 1, agent_role: "skeptic", content: "The skeptical take." },
            ],
          });
        })}
        queryClient={queryClient}
      >
        {inIntl(<CouncilAnswerTrail sessionId={SESSION.id} question={SESSION.question} />)}
      </ApiProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Show the views" }));
    await userEvent.click(
      screen.getByRole("button", { name: /^Read the full view.*The precise view/u }),
    );
    // The panel opens on the Disclosure's motion: visible once it has.
    await waitFor(() => expect(screen.getByText("The precise take.")).toBeVisible());
    expect(screen.queryByText("This view wasn’t kept.")).toBeNull();
    expect(reads).toEqual([`/v1/council/sessions/${SESSION.id}`]);
  });

  it("takes the focus the session's card held when it handed over", async () => {
    followSessionStore.set({
      [SESSION.id]: followed({
        report: "Learn statistics first.",
        outcome: { kind: "done", messageId: "6d1f0000-0000-4000-8000-0000000000aa" },
      }),
    });
    const queryClient = createQueryClient();
    queryClient.setQueryData(trailKey(SESSION.id), {
      sessionId: SESSION.id,
      status: "completed",
      steps: STEPS,
      lastSeq: 3,
    });
    const view = (handedOver: boolean) => (
      <ApiProvider client={clientOf(never)} queryClient={queryClient}>
        {inIntl(
          handedOver ? (
            <CouncilAnswerTrail sessionId={SESSION.id} question={SESSION.question} />
          ) : (
            <CouncilRunItem
              session={{ ...SESSION, status: "completed" }}
              own
              cancelling={false}
              away={false}
            />
          ),
        )}
      </ApiProvider>
    );
    const { rerender } = render(view(false));
    await userEvent.click(screen.getByRole("button", { name: "Show the views" }));
    expect(screen.getByRole("button", { name: "Hide the views" })).toHaveFocus();
    rerender(view(true));
    expect(screen.getByRole("button", { name: "Show the views" })).toHaveFocus();
  });
});
