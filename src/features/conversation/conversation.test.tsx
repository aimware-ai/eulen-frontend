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
import type { ThreadDetail, TurnRequest } from "./api";
import { ConversationProvider, useConversation, useLiveTurns, useThread } from "./conversation";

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
  skills: [],
  refusal: null,
  created_at: AT,
};

function detail(running: TurnRequest | null): ThreadDetail {
  return {
    thread: {
      id: THREAD,
      title: null,
      creator_user_id: STUDENT,
      study_group_id: null,
      archived_at: null,
      created_at: AT,
    },
    messages: [],
    turns: { running, queue: [] },
  };
}

function fakeClient() {
  const streams: { options: TurnStreamOptions; closed: boolean }[] = [];
  const activity: { onEvent?: (event: { event: string; data: string }) => void } = {};
  /** What `GET /v1/threads/{id}` answers now. */
  const thread = { current: detail(null) };
  const client: ApiClient = {
    request: <Schema extends z.ZodType>(call: RequestOptions<Schema>) =>
      call.path === `/v1/threads/${THREAD}`
        ? Promise.resolve(call.schema.parse(thread.current))
        : Promise.reject(new Error(call.path)),
    requestBytes: () => Promise.reject(new Error("unused")),
    upload: () => Promise.reject(new Error("unused")),
    stream: (options) => {
      activity.onEvent = (event) => options.onEvent({ ...event, lastEventId: null });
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
  return { client, streams, activity, thread };
}

function setup({ open = false }: { open?: boolean } = {}) {
  const fake = fakeClient();
  const queryClient = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApiProvider client={fake.client} queryClient={queryClient}>
      <ConversationProvider>{children}</ConversationProvider>
    </ApiProvider>
  );
  const view = renderHook(
    () => {
      // The thread is open on screen, as a chat screen would hold it.
      const shown = open ? useThread(THREAD) : null;
      return { conversation: useConversation(), turns: useLiveTurns(THREAD), shown };
    },
    { wrapper },
  );
  return { fake, view };
}

function emit(options: TurnStreamOptions, kind: string, data: unknown) {
  act(() => options.onEvent({ event: kind, data: JSON.stringify(data), lastEventId: null }));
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
    act(() =>
      fake.activity.onEvent?.({
        event: "turns",
        data: JSON.stringify({ running: RUNNING, queue: [] }),
      }),
    );
    await expect.poll(() => fake.streams).toHaveLength(2);
    const [sent, seen] = fake.streams;
    if (sent === undefined || seen === undefined) throw new Error("Two streams were expected.");

    emit(sent.options, "accepted", { request: RUNNING });
    expect(seen.closed).toBe(true);
    expect(view.result.current.turns).toHaveLength(1);
    expect(view.result.current.turns[0]?.requestId).toBe(REQUEST);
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
