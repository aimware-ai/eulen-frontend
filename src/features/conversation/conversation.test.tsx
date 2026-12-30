import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import {
  type ApiClient,
  ApiProvider,
  createQueryClient,
  type RequestOptions,
  type TurnStreamOptions,
} from "../../lib/api";
import type { z } from "../../lib/api/zod";
import { messageSchema, type ThreadDetail, type TurnRequest } from "./api";
import { USAGE_KEY } from "../capabilities/queries";
import {
  ConversationProvider,
  endedRunsKey,
  endedSessionsKey,
  threadViewKey,
  useAnswerFeedback,
  useAnswerSignals,
  useArchiveThread,
  useConversation,
  useLiveTurns,
  useRestoreThread,
  useRewordTurn,
  useSubmissionFate,
  useThread,
  useThreads,
} from "./conversation";

const THREAD = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01";
const MESSAGE = "3ebca041-7e4d-4f6c-8d84-904c9c9c3d34";
const REQUEST = "1c9a8e2f-5c2b-4d4a-8b62-7e2a7a7a1b12";
const GENERATION = "2dab9f30-6d3c-4e5b-9c73-8f3b8b8b2c23";
const STUDENT = "4fcdb152-8f5e-4a7d-9e95-a15dadad4e45";
const AT = "2026-12-05T01:00:00.123456+00:00";

const RUNNING: TurnRequest = {
  id: REQUEST,
  thread_id: THREAD,
  author_user_id: STUDENT,
  kind: "send",
  mode: "queue",
  status: "running",
  content: "Hi",
  position: null,
  generation_id: GENERATION,
  question_message_id: null,
  answer_message_id: null,
  skills: [],
  refusal: null,
  resume_at: null,
  created_at: AT,
};

/** A submission waiting behind `RUNNING`, with no answer started yet. */
const QUEUED: TurnRequest = {
  ...RUNNING,
  id: "5adec263-9a6f-4b8e-8fa6-b26ebebe5f56",
  status: "pending",
  content: "Next",
  position: 1,
  generation_id: null,
};

function detail(running: TurnRequest | null): ThreadDetail {
  return {
    thread: {
      id: THREAD,
      title: null,
      creator_user_id: STUDENT,
      study_group_id: null,
      course_id: null,
      archived_at: null,
      created_at: AT,
      last_activity_at: AT,
    },
    messages: [],
    turns: { running, queue: [] },
    research_runs: [],
    council_sessions: [],
  };
}

/** Answers for requests other than reading the thread, by `"METHOD /path"`. */
type Handlers = Record<string, (body: unknown) => unknown>;

function fakeClient(handlers: Handlers = {}) {
  const streams: { options: TurnStreamOptions; closed: boolean }[] = [];
  const activity: {
    onEvent?: (event: { event: string; data: string }) => void;
    onStatus?: (status: "connecting" | "open" | "reconnecting" | "closed") => void;
  } = {};
  /** What `GET /v1/threads/{id}` answers now, and how many times it was read. */
  const thread = { current: detail(null), reads: 0 };
  /** Every request made, as `"METHOD /path"`. */
  const calls: string[] = [];
  const client: ApiClient = {
    request: <Schema extends z.ZodType>(call: RequestOptions<Schema>) => {
      const name = `${call.method} ${call.path}`;
      calls.push(name);
      const handler = handlers[name];
      if (handler !== undefined) {
        try {
          const answer = handler(call.body);
          // An answer held back by the test arrives when it resolves.
          if (answer instanceof Promise) return answer.then((value) => call.schema.parse(value));
          return Promise.resolve(call.schema.parse(answer));
        } catch (error) {
          return Promise.reject(error instanceof Error ? error : new Error(name));
        }
      }
      if (!call.path.startsWith(`/v1/threads/${THREAD}`)) return Promise.reject(new Error(name));
      thread.reads += 1;
      return Promise.resolve(call.schema.parse(thread.current));
    },
    requestPage: () => Promise.reject(new Error("unused")),
    requestBytes: () => Promise.reject(new Error("unused")),
    upload: () => Promise.reject(new Error("unused")),
    putToStorage: () => Promise.reject(new Error("unused")),
    readFromStorage: () => Promise.reject(new Error("unused")),
    readFileFromStorage: () => Promise.reject(new Error("unused")),
    stream: (options) => {
      activity.onEvent = (event) => options.onEvent({ ...event, lastEventId: null });
      activity.onStatus = (status) => options.onStatus?.(status, null);
      return { close: () => undefined, lastEventId: null };
    },
    turnStream: (options) => {
      const entry = { options, closed: false };
      streams.push(entry);
      return {
        close: () => {
          entry.closed = true;
        },
        lastEventId: null,
      };
    },
  };
  return { client, streams, activity, thread, calls };
}

function setup({
  open = false,
  branch = null,
  handlers = {},
}: { open?: boolean; branch?: string | null; handlers?: Handlers } = {}) {
  const fake = fakeClient(handlers);
  const queryClient = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApiProvider client={fake.client} queryClient={queryClient}>
      <ConversationProvider>{children}</ConversationProvider>
    </ApiProvider>
  );
  const view = renderHook(
    () => {
      // The thread is open on screen, as a chat screen would hold it.
      const shown = open ? useThread(THREAD, branch) : null;
      return {
        conversation: useConversation(),
        turns: useLiveTurns(THREAD),
        shown,
        archive: useArchiveThread(),
        restore: useRestoreThread(),
        reword: useRewordTurn(),
        fate: useSubmissionFate(),
        threads: useThreads(),
        signals: useAnswerSignals(),
        feedback: useAnswerFeedback(THREAD),
      };
    },
    { wrapper },
  );
  return { fake, view, queryClient };
}

function emit(options: TurnStreamOptions, kind: string, data: unknown) {
  act(() => options.onEvent({ event: kind, data: JSON.stringify(data), lastEventId: null }));
}

/** Lets every effect, query update and stream opening that is due run. */
async function settle() {
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
}

/** The thread's activity stream names `running` as its running turn. */
function announce(fake: ReturnType<typeof fakeClient>, running: TurnRequest) {
  fake.activity.onEvent?.({ event: "turns", data: JSON.stringify({ running, queue: [] }) });
}

describe("the conversation's live turns", () => {
  it("shows a sent turn as it streams, and hands it to its thread once it is done", async () => {
    const { fake, view } = setup();
    act(() => {
      view.result.current.conversation.send(THREAD, { content: "Hi" });
    });
    const [stream] = fake.streams;
    if (stream === undefined) throw new Error("No stream was opened.");
    expect(view.result.current.turns).toMatchObject([{ phase: "submitting", content: "Hi" }]);

    emit(stream.options, "delta", { text: "Hello" });
    expect(view.result.current.turns).toMatchObject([{ phase: "answering", text: "Hello" }]);

    emit(stream.options, "done", { message_id: MESSAGE });
    await act(() => Promise.resolve());
    await expect.poll(() => view.result.current.turns).toEqual([]);
    expect(stream.closed).toBe(true);
  });

  it("keeps what an answer's stream suggested after the turn hands over to its thread", async () => {
    // Regression: the deep research suggestion was read from the live turn, which leaves once the
    // thread holds the answer, so the suggestion vanished as soon as the answer finished.
    const { fake, view } = setup();
    act(() => {
      view.result.current.conversation.send(THREAD, { content: "Hi" });
    });
    const [stream] = fake.streams;
    if (stream === undefined) throw new Error("No stream was opened.");
    emit(stream.options, "deep_research_suggested", {});
    emit(stream.options, "delta", { text: "Hello" });
    emit(stream.options, "done", { message_id: MESSAGE });

    await expect.poll(() => view.result.current.turns).toEqual([]);
    expect(view.result.current.signals).toEqual({
      [MESSAGE]: { deepResearchSuggested: true },
    });
  });

  it("keeps no signal for an answer whose stream suggested nothing", async () => {
    const { fake, view } = setup();
    act(() => {
      view.result.current.conversation.send(THREAD, { content: "Hi" });
    });
    const [stream] = fake.streams;
    if (stream === undefined) throw new Error("No stream was opened.");
    emit(stream.options, "done", { message_id: MESSAGE });

    await expect.poll(() => view.result.current.turns).toEqual([]);
    expect(view.result.current.signals).toEqual({});
  });

  it("keeps a failed turn, with why, until it is dismissed", async () => {
    const { fake, view } = setup();
    let key = "";
    act(() => {
      key = view.result.current.conversation.send(THREAD, { content: "Hi" });
    });
    const [stream] = fake.streams;
    if (stream === undefined) throw new Error("No stream was opened.");

    emit(stream.options, "error", { code: "provider_unavailable" });
    await act(() => Promise.resolve());
    expect(view.result.current.turns).toMatchObject([
      { phase: "failed", failure: { code: "provider_unavailable" } },
    ]);

    act(() => view.result.current.conversation.dismiss(key));
    expect(view.result.current.turns).toEqual([]);
  });

  it("knows the message an answer was asked again for when the asking is refused as it waits", async () => {
    const { fake, view } = setup();
    act(() => {
      view.result.current.conversation.regenerate(THREAD, MESSAGE);
    });
    const [stream] = fake.streams;
    if (stream === undefined) throw new Error("No stream was opened.");
    emit(stream.options, "accepted", { request: { ...QUEUED, kind: "regenerate" } });
    emit(stream.options, "error", { code: "window_exhausted" });
    await settle();
    expect(view.result.current.turns).toMatchObject([
      { phase: "failed", kind: "regenerate", generationId: null, questionId: MESSAGE },
    ]);
  });

  it("gives every submission its own key, kept for its reconnections", async () => {
    const { fake, view } = setup();
    act(() => {
      view.result.current.conversation.send(THREAD, { content: "One" });
      view.result.current.conversation.send(THREAD, { content: "Two" });
    });
    const keys = await Promise.all(
      fake.streams.map(async ({ options }) => {
        const first = await options.target();
        const again = await options.target();
        expect(again.idempotencyKey).toBe(first.idempotencyKey);
        return first.idempotencyKey;
      }),
    );
    expect(new Set(keys).size).toBe(2);
  });

  it("keeps an answer cut at its length limit, with its notice, until it is dismissed", async () => {
    const { fake, view } = setup();
    act(() => {
      view.result.current.conversation.send(THREAD, { content: "Hi" });
    });
    const [stream] = fake.streams;
    if (stream === undefined) throw new Error("No stream was opened.");

    emit(stream.options, "error", { code: "output_truncated" });
    await act(() => Promise.resolve());
    expect(view.result.current.turns).toMatchObject([{ phase: "done", truncated: true }]);
  });
});

describe("following a thread's running turns", () => {
  it("follows a turn sent here once, when the thread names it before its own stream does", async () => {
    const { fake, view } = setup({ open: true });
    await expect.poll(() => view.result.current.shown?.data).toBeDefined();
    act(() => {
      view.result.current.conversation.send(THREAD, { content: "Hi" });
    });

    // The backend announces the running turn on the thread's activity before `accepted`.
    act(() => announce(fake, RUNNING));
    await settle();
    // Not followed a second time while this tab's submission is still unnamed: no second stream
    // replaying the answer, and no second turn on the screen.
    expect(fake.streams).toHaveLength(1);
    expect(view.result.current.turns).toHaveLength(1);

    const [sent] = fake.streams;
    if (sent === undefined) throw new Error("No stream was opened.");
    emit(sent.options, "accepted", { request: RUNNING });
    await act(() => Promise.resolve());
    expect(fake.streams).toHaveLength(1);
    expect(view.result.current.turns).toHaveLength(1);
    expect(view.result.current.turns[0]?.requestId).toBe(REQUEST);
  });

  it("follows another turn the thread named once this tab's submission turns out to be a different one", async () => {
    const { fake, view } = setup({ open: true });
    await expect.poll(() => view.result.current.shown?.data).toBeDefined();
    act(() => {
      view.result.current.conversation.send(THREAD, { content: "Next" });
    });
    act(() => announce(fake, RUNNING));
    await settle();
    expect(fake.streams).toHaveLength(1);

    // This tab's message waits behind the turn already running (a group member's, or another tab's).
    const [sent] = fake.streams;
    if (sent === undefined) throw new Error("No stream was opened.");
    emit(sent.options, "accepted", { request: QUEUED });
    await expect.poll(() => fake.streams).toHaveLength(2);
    const named = view.result.current.turns.map((turn) => turn.requestId);
    expect(named).toHaveLength(2);
    expect(named).toEqual(expect.arrayContaining([QUEUED.id, REQUEST]));
  });

  it("reads the thread again when its activity opens while a deep research run is read as waiting", async () => {
    const { fake, view } = setup({ open: true });
    await settle();
    act(() => fake.activity.onStatus?.("open"));
    await settle();
    // Nothing waits: no second read.
    const reads = fake.thread.reads;
    fake.thread.current = {
      ...detail(null),
      research_runs: [
        {
          id: "7c2d0000-0000-4000-8000-000000000001",
          thread_id: THREAD,
          user_id: STUDENT,
          status: "queued",
          query: "Why?",
          batches_completed: 0,
          message_id: null,
          cancel_requested: false,
        },
      ],
    };
    await act(async () => {
      await view.result.current.shown?.refetch();
    });
    const before = fake.thread.reads;
    expect(before).toBe(reads + 1);
    // Its start may have been told before the stream listened: read again.
    act(() => fake.activity.onStatus?.("open"));
    await expect.poll(() => fake.thread.reads).toBeGreaterThan(before);
  });

  it("reads the thread again for a turn it held that ended before this tab's submission was named", async () => {
    const { fake, view } = setup({ open: true });
    await expect.poll(() => view.result.current.shown?.data).toBeDefined();
    act(() => {
      view.result.current.conversation.send(THREAD, { content: "Next" });
    });
    act(() => announce(fake, RUNNING));
    await settle();

    // The held turn (a group member's) finishes while this tab's submission is still unnamed.
    fake.thread.current = detail(null);
    act(() =>
      fake.activity.onEvent?.({
        event: "turns",
        data: JSON.stringify({ running: null, queue: [] }),
      }),
    );
    const reads = fake.thread.reads;
    const [sent] = fake.streams;
    if (sent === undefined) throw new Error("No stream was opened.");
    emit(sent.options, "accepted", { request: QUEUED });

    // Not followed (it would only replay a finished answer), but its answer is read into the thread.
    await expect.poll(() => fake.thread.reads).toBeGreaterThan(reads);
    expect(fake.streams).toHaveLength(1);
  });
  it("follows a turn the thread named once this tab's submission ended before it was named", async () => {
    const { fake, view } = setup({ open: true });
    await expect.poll(() => view.result.current.shown?.data).toBeDefined();
    act(() => {
      view.result.current.conversation.send(THREAD, { content: "Next" });
    });
    act(() => announce(fake, RUNNING));
    await settle();

    const [sent] = fake.streams;
    if (sent === undefined) throw new Error("No stream was opened.");
    emit(sent.options, "error", { code: "queue_full" });
    await expect.poll(() => fake.streams).toHaveLength(2);
    expect(view.result.current.turns.map((turn) => turn.requestId)).toContain(REQUEST);
  });

  it("does not follow a turn again that finished here while the thread still names it running", async () => {
    const { fake, view } = setup({ open: true });
    await expect.poll(() => view.result.current.shown?.data).toBeDefined();
    act(() => {
      view.result.current.conversation.send(THREAD, { content: "Hi" });
    });
    const [sent] = fake.streams;
    if (sent === undefined) throw new Error("No stream was opened.");
    emit(sent.options, "accepted", { request: RUNNING });

    // The backend records the end just after sending it: the refetch still names the turn running.
    fake.thread.current = detail(RUNNING);
    emit(sent.options, "done", { message_id: MESSAGE });
    await expect.poll(() => view.result.current.turns).toEqual([]);
    await expect.poll(() => view.result.current.shown?.data?.turns.running?.id).toBe(REQUEST);
    expect(fake.streams).toHaveLength(1);
  });
});

const POOL = {
  remaining_5h: "4.5",
  remaining_5d: "20",
  capacity_5h: "18",
  capacity_5d: "80",
  fraction_remaining: "0.25",
  near: true,
};
const BUDGET = {
  general: { pool: "general", ...POOL },
  web_search: { pool: "web_search", ...POOL, near: false },
  overage_credits: "0",
  free_allowance: null,
};

function threadRecord(id: string, title: string | null) {
  return { ...detail(null).thread, id, title };
}

const OTHER = "6bdfd374-ab70-4c9f-a0b7-c37fcfcf6067";

describe("the contract of eulen-backend #152 and #154", () => {
  it("reads a chosen branch through its message, for this reader alone", async () => {
    const { fake, view } = setup({ open: true, branch: MESSAGE });
    await expect.poll(() => view.result.current.shown?.data).toBeDefined();
    expect(fake.calls).toContain(
      `GET /v1/threads/${THREAD}?through_message_id=${encodeURIComponent(MESSAGE)}`,
    );
  });

  it("writes a thread's turns into every reading of it, whichever branch is shown", async () => {
    const { fake, view, queryClient } = setup({ open: true, branch: MESSAGE });
    await expect.poll(() => view.result.current.shown?.data).toBeDefined();
    queryClient.setQueryData(threadViewKey(THREAD, null), detail(null));

    act(() => announce(fake, QUEUED));
    await settle();
    for (const branch of [MESSAGE, null]) {
      expect(
        queryClient.getQueryData<ThreadDetail>(threadViewKey(THREAD, branch))?.turns.running?.id,
      ).toBe(QUEUED.id);
    }
  });

  it("puts a turn's budget in the usage cache, and reads usage again when the turn ends", async () => {
    let usageReads = 0;
    const { fake, view, queryClient } = setup({
      handlers: {
        "GET /v1/usage": () => {
          usageReads += 1;
          return BUDGET;
        },
      },
    });
    act(() => {
      view.result.current.conversation.send(THREAD, { content: "Hi" });
    });
    const [stream] = fake.streams;
    if (stream === undefined) throw new Error("No stream was opened.");

    emit(stream.options, "budget", BUDGET);
    expect(queryClient.getQueryData(USAGE_KEY)).toMatchObject({ general: { near: true } });

    // Ending the turn marks it to be read again (nothing on this test's screen shows it, so the read
    // waits for a screen that does).
    emit(stream.options, "done", { message_id: MESSAGE });
    await settle();
    expect(queryClient.getQueryState(USAGE_KEY)?.isInvalidated).toBe(true);
    expect(usageReads).toBe(0);
  });

  it("rewords a waiting message in place, keeping its place in the queue", async () => {
    const reworded = { ...QUEUED, content: "Next, reworded" };
    const { fake, view, queryClient } = setup({
      open: true,
      handlers: { [`PATCH /v1/turn-requests/${QUEUED.id}`]: () => reworded },
    });
    fake.thread.current = { ...detail(RUNNING), turns: { running: RUNNING, queue: [QUEUED] } };
    await expect.poll(() => view.result.current.shown?.data).toBeDefined();
    await act(() => view.result.current.shown?.refetch());

    await act(() =>
      view.result.current.reword.mutateAsync({ requestId: QUEUED.id, content: reworded.content }),
    );
    expect(
      queryClient.getQueryData<ThreadDetail>(threadViewKey(THREAD, null))?.turns.queue,
    ).toMatchObject([{ id: QUEUED.id, content: "Next, reworded", position: 1 }]);
  });

  it("tells a submission's sender once that it waits, named, and never for one that starts at once", async () => {
    const { fake, view } = setup({ open: true });
    await expect.poll(() => view.result.current.shown?.data).toBeDefined();
    const waits: (string | null)[] = [];
    const send = (content: string) =>
      act(() => {
        view.result.current.conversation.send(THREAD, { content }, [], undefined, (turn) =>
          waits.push(turn.requestId),
        );
      });

    send(QUEUED.content);
    const [waiting] = fake.streams;
    if (waiting === undefined) throw new Error("No stream was opened.");
    // Said to wait before the backend names it: there is nothing to remember it by yet.
    emit(waiting.options, "waiting", { position: 1 });
    expect(waits).toEqual([]);
    emit(waiting.options, "accepted", { request: QUEUED });
    expect(waits).toEqual([QUEUED.id]);
    // Its place in the queue changing is not a second wait.
    emit(waiting.options, "accepted", { request: { ...QUEUED, position: 2 } });
    expect(waits).toEqual([QUEUED.id]);

    send("Hi");
    const started = fake.streams[1];
    if (started === undefined) throw new Error("No second stream was opened.");
    emit(started.options, "accepted", { request: RUNNING });
    expect(waits).toEqual([QUEUED.id]);
  });

  it("reads what became of a submission from its record", async () => {
    const refused = {
      ...QUEUED,
      status: "refused",
      position: null,
      refusal: { code: "free_allowance_exhausted", details: {} },
    };
    const { view } = setup({
      handlers: { [`GET /v1/turn-requests/${QUEUED.id}`]: () => refused },
    });
    await expect(view.result.current.fate(QUEUED.id)).resolves.toMatchObject({
      phase: "failed",
      requestId: QUEUED.id,
      content: "Next",
      failure: { code: "free_allowance_exhausted" },
    });
  });

  it("ends a reworded waiting message with its new words, reworded here or elsewhere", async () => {
    const reworded = { ...QUEUED, content: "Next, reworded" };
    const { fake, view } = setup({
      open: true,
      handlers: { [`PATCH /v1/turn-requests/${QUEUED.id}`]: () => reworded },
    });
    await expect.poll(() => view.result.current.shown?.data).toBeDefined();
    const ended: string[] = [];
    act(() => {
      view.result.current.conversation.send(THREAD, { content: QUEUED.content }, [], (turn) =>
        ended.push(turn.content),
      );
    });
    const [stream] = fake.streams;
    if (stream === undefined) throw new Error("No stream was opened.");
    emit(stream.options, "accepted", { request: QUEUED });
    const waiting = () => view.result.current.turns.find((turn) => turn.requestId === QUEUED.id);

    // Reworded in this tab: the answer to the rewording tells the turn that follows the message.
    await act(() =>
      view.result.current.reword.mutateAsync({ requestId: QUEUED.id, content: reworded.content }),
    );
    expect(waiting()).toMatchObject({ phase: "waiting", content: "Next, reworded" });

    // Reworded elsewhere: the thread's activity names what waits, with its words.
    act(() =>
      fake.activity.onEvent?.({
        event: "turns",
        data: JSON.stringify({
          running: RUNNING,
          queue: [{ ...QUEUED, content: "Next, from the phone" }],
        }),
      }),
    );
    expect(waiting()).toMatchObject({ phase: "waiting", content: "Next, from the phone" });

    // Refused when its turn comes: it ends with the words it last had.
    emit(stream.options, "error", { code: "free_allowance_exhausted" });
    await settle();
    expect(ended).toEqual(["Next, from the phone"]);
  });

  it("takes an archived thread out of the list at once, and puts it back on undo", async () => {
    const listed = [threadRecord(THREAD, "Kept"), threadRecord(OTHER, "Archived")];
    let archived = false;
    const { view } = setup({
      handlers: {
        "GET /v1/threads": () => ({
          threads: archived ? listed.slice(0, 1) : listed,
          next_cursor: null,
        }),
        [`DELETE /v1/threads/${OTHER}`]: () => {
          archived = true;
          return undefined;
        },
        [`POST /v1/threads/${OTHER}/restore`]: () => {
          archived = false;
          return listed[1];
        },
      },
    });
    const titles = () =>
      view.result.current.threads.data?.pages.flatMap((page) => page.threads.map((t) => t.title));
    await expect.poll(titles).toEqual(["Kept", "Archived"]);

    act(() => view.result.current.archive.mutate(OTHER));
    await expect.poll(titles).toEqual(["Kept"]);

    await act(() => view.result.current.restore.mutateAsync(OTHER));
    await expect.poll(titles).toEqual(["Kept", "Archived"]);
  });
});

describe("Deep research in a thread", () => {
  const RUN = {
    id: "7ce0e485-bc81-4daf-b1c8-d48fdfdf7178",
    thread_id: THREAD,
    user_id: STUDENT,
    status: "running",
    query: "Compare the two methods",
    batches_completed: 1,
    message_id: null,
    cancel_requested: false,
  };

  it("counts a run's rounds as they finish, and keeps how it ended once it leaves the thread", async () => {
    const { fake, view, queryClient } = setup({ open: true });
    fake.thread.current = { ...detail(null), research_runs: [RUN] };
    await expect.poll(() => view.result.current.shown?.data).toBeDefined();
    await act(() => view.result.current.shown?.refetch());

    act(() =>
      fake.activity.onEvent?.({
        event: "research_progress",
        data: JSON.stringify({
          run_id: RUN.id,
          batches_completed: 3,
          confidence: 0.4,
          status: "running",
        }),
      }),
    );
    expect(
      queryClient.getQueryData<ThreadDetail>(threadViewKey(THREAD, null))?.research_runs,
    ).toMatchObject([{ id: RUN.id, batches_completed: 3 }]);

    fake.thread.current = detail(null);
    const reads = fake.thread.reads;
    act(() =>
      fake.activity.onEvent?.({
        event: "research_progress",
        data: JSON.stringify({
          run_id: RUN.id,
          batches_completed: 4,
          confidence: 0.9,
          status: "completed",
          message_id: MESSAGE,
        }),
      }),
    );
    expect(queryClient.getQueryData(endedRunsKey(THREAD))).toMatchObject([
      { id: RUN.id, status: "completed", batches_completed: 4, message_id: MESSAGE },
    ]);
    // The report is an answer in the thread now: it is read again.
    await expect.poll(() => fake.thread.reads).toBeGreaterThan(reads);
  });
});

describe("Council in a thread (D40)", () => {
  const SESSION = {
    id: "8de1f596-cd92-4ebf-a2d9-e59f0e0e8289",
    thread_id: THREAD,
    user_id: STUDENT,
    status: "running",
    created_at: AT,
    cancel_requested: false,
    // Never on the thread's list (the question is its student's alone): parsed as null.
    question: null,
    message_id: null,
  };

  it("reads the thread again when a session starts that its reading does not list", async () => {
    const { fake, view } = setup({ open: true });
    fake.thread.current = detail(null);
    await expect.poll(() => view.result.current.shown?.data).toBeDefined();
    const reads = fake.thread.reads;
    act(() =>
      fake.activity.onEvent?.({
        event: "council_progress",
        data: JSON.stringify({ session_id: SESSION.id, status: "queued" }),
      }),
    );
    await expect.poll(() => fake.thread.reads).toBeGreaterThan(reads);
  });

  it("keeps how a session ended, with its answer, once it leaves the thread", async () => {
    const { fake, view, queryClient } = setup({ open: true });
    fake.thread.current = { ...detail(null), council_sessions: [SESSION] };
    await expect.poll(() => view.result.current.shown?.data).toBeDefined();
    await act(() => view.result.current.shown?.refetch());
    expect(
      queryClient.getQueryData<ThreadDetail>(threadViewKey(THREAD, null))?.council_sessions,
    ).toMatchObject([{ id: SESSION.id, question: null }]);

    fake.thread.current = detail(null);
    const reads = fake.thread.reads;
    act(() =>
      fake.activity.onEvent?.({
        event: "council_progress",
        data: JSON.stringify({ session_id: SESSION.id, status: "completed", message_id: MESSAGE }),
      }),
    );
    expect(
      queryClient.getQueryData<ThreadDetail>(threadViewKey(THREAD, null))?.council_sessions,
    ).toEqual([]);
    expect(queryClient.getQueryData(endedSessionsKey(THREAD))).toMatchObject([
      { id: SESSION.id, status: "completed", message_id: MESSAGE },
    ]);
    // The answer is a message in the thread now: it is read again.
    await expect.poll(() => fake.thread.reads).toBeGreaterThan(reads);
  });
});

describe("An answer's follow-up questions and the reader's rating", () => {
  const ANSWER = messageSchema.parse({
    id: MESSAGE,
    parent_message_id: null,
    role: "assistant",
    author_user_id: STUDENT,
    content: "Enzymes slow down above their optimum.",
    reasoning_content: null,
    branch_position: 1,
    branch_total: 1,
    created_at: AT,
  });

  const shownAnswer = (queryClient: ReturnType<typeof setup>["queryClient"]) =>
    queryClient
      .getQueryData<ThreadDetail>(threadViewKey(THREAD, null))
      ?.messages.find((message) => message.id === MESSAGE);

  async function opened(handlers: Handlers = {}) {
    const result = setup({ open: true, handlers });
    result.fake.thread.current = { ...detail(null), messages: [ANSWER] };
    await expect.poll(() => result.view.result.current.shown?.data).toBeDefined();
    await act(() => result.view.result.current.shown?.refetch());
    return result;
  }

  it("writes the questions onto the answer when the thread announces them", async () => {
    const { fake, queryClient } = await opened();
    expect(shownAnswer(queryClient)?.follow_ups).toEqual([]);
    act(() =>
      fake.activity.onEvent?.({
        event: "follow_ups",
        data: JSON.stringify({ message_id: MESSAGE, questions: ["Why above the optimum?"] }),
      }),
    );
    expect(shownAnswer(queryClient)?.follow_ups).toEqual(["Why above the optimum?"]);
  });

  it("ignores an announcement that is not in the expected shape", async () => {
    const { fake, queryClient } = await opened();
    act(() =>
      fake.activity.onEvent?.({
        event: "follow_ups",
        data: JSON.stringify({ message_id: MESSAGE, questions: "one" }),
      }),
    );
    expect(shownAnswer(queryClient)?.follow_ups).toEqual([]);
  });

  it("shows a rating at once and keeps the one the backend stored", async () => {
    const stored = {
      rating: "not_helpful",
      reasons: ["too_long"],
      note: null,
      updated_at: AT,
    };
    const { view, queryClient, fake } = await opened({
      [`PUT /v1/messages/${MESSAGE}/feedback`]: () => stored,
    });
    const saving = act(() =>
      view.result.current.feedback.mutateAsync({
        messageId: MESSAGE,
        input: { rating: "not_helpful", reasons: ["too_long"], note: null },
      }),
    );
    // Shown before the backend answers: the save waits only for reads it cancels.
    await expect.poll(() => shownAnswer(queryClient)?.feedback?.rating).toBe("not_helpful");
    await saving;
    expect(shownAnswer(queryClient)?.feedback).toEqual(stored);
    expect(fake.calls).toContain(`PUT /v1/messages/${MESSAGE}/feedback`);
  });

  it("saves one choice at a time and shows the newest while an earlier one answers", async () => {
    const answers: ((value: unknown) => void)[] = [];
    const { view, queryClient, fake } = await opened({
      [`PUT /v1/messages/${MESSAGE}/feedback`]: () =>
        new Promise((resolve) => {
          answers.push(resolve);
        }),
    });
    const put = `PUT /v1/messages/${MESSAGE}/feedback`;
    let helpful: Promise<unknown> = Promise.resolve();
    let notHelpful: Promise<unknown> = Promise.resolve();
    act(() => {
      helpful = view.result.current.feedback.mutateAsync({
        messageId: MESSAGE,
        input: { rating: "helpful", reasons: [], note: null },
      });
      notHelpful = view.result.current.feedback.mutateAsync({
        messageId: MESSAGE,
        input: { rating: "not_helpful", reasons: [], note: null },
      });
    });
    await expect.poll(() => answers.length).toBe(1);
    expect(shownAnswer(queryClient)?.feedback?.rating).toBe("not_helpful");
    // The first save answers; the second has not been sent, and the newest choice stays shown.
    await act(async () => {
      answers[0]?.({ rating: "helpful", reasons: [], note: null, updated_at: AT });
      await helpful;
    });
    expect(shownAnswer(queryClient)?.feedback?.rating).toBe("not_helpful");
    await expect.poll(() => answers.length).toBe(2);
    expect(fake.calls.filter((call) => call === put)).toHaveLength(2);
    await act(async () => {
      answers[1]?.({ rating: "not_helpful", reasons: [], note: null, updated_at: AT });
      await notHelpful;
    });
    expect(shownAnswer(queryClient)?.feedback?.rating).toBe("not_helpful");
  });

  it("puts back what the backend last held when the newest save fails", async () => {
    let calls = 0;
    const { view, queryClient } = await opened({
      [`PUT /v1/messages/${MESSAGE}/feedback`]: () => {
        calls += 1;
        if (calls === 1) return { rating: "helpful", reasons: [], note: null, updated_at: AT };
        throw new Error("refused");
      },
    });
    await act(() =>
      view.result.current.feedback.mutateAsync({
        messageId: MESSAGE,
        input: { rating: "helpful", reasons: [], note: null },
      }),
    );
    await act(() =>
      view.result.current.feedback
        .mutateAsync({
          messageId: MESSAGE,
          input: { rating: "not_helpful", reasons: [], note: null },
        })
        .catch(() => undefined),
    );
    expect(shownAnswer(queryClient)?.feedback?.rating).toBe("helpful");
  });

  it("puts the rating before back when saving fails", async () => {
    const { view, queryClient } = await opened();
    await act(() =>
      view.result.current.feedback
        .mutateAsync({ messageId: MESSAGE, input: { rating: "helpful", reasons: [], note: null } })
        .catch(() => undefined),
    );
    expect(shownAnswer(queryClient)?.feedback).toBeNull();
  });
});
