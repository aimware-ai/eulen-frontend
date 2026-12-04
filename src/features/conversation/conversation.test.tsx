import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import {
  type ApiClient,
  ApiProvider,
  createQueryClient,
  type TurnStreamOptions,
} from "../../lib/api";
import { ConversationProvider, useConversation, useLiveTurns } from "./conversation";

const THREAD = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01";
const MESSAGE = "3ebca041-7e4d-4f6c-8d84-904c9c9c3d34";

function fakeClient() {
  const streams: { options: TurnStreamOptions; closed: boolean }[] = [];
  const client: ApiClient = {
    request: () => Promise.reject(new Error("unused")),
    requestBytes: () => Promise.reject(new Error("unused")),
    upload: () => Promise.reject(new Error("unused")),
    stream: () => {
      throw new Error("unused");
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
  return { client, streams };
}

function setup() {
  const fake = fakeClient();
  const queryClient = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApiProvider client={fake.client} queryClient={queryClient}>
      <ConversationProvider>{children}</ConversationProvider>
    </ApiProvider>
  );
  const view = renderHook(
    () => ({ conversation: useConversation(), turns: useLiveTurns(THREAD) }),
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
});
