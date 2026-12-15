import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import {
  ApiProvider,
  type ApiClient,
  createQueryClient,
  type RequestOptions,
  type TurnStreamOptions,
} from "../../lib/api";
import type { z } from "../../lib/api/zod";
import { followSessionStore, useFollowSessions } from "./follow";
import { trailView } from "./trail";

/**
 * Council's follower is Deep research's engine (`features/run-trail/follow.ts`, covered whole by
 * `research/follow.test.tsx`); these check what is Council's own: its trail read, its stream, its event
 * names, and its answer revealed and ended.
 */

const SESSION = "6d1f0000-0000-4000-8000-0000000000c1";
const MESSAGE = "6d1f0000-0000-4000-8000-0000000000aa";

const reject = () => Promise.reject(new Error("unused"));

function follow(trail: () => unknown) {
  const streams: { options: TurnStreamOptions; closed: boolean }[] = [];
  const reads: string[] = [];
  const client: ApiClient = {
    request: <Schema extends z.ZodType>(call: RequestOptions<Schema>) => {
      reads.push(call.path);
      if (call.path !== `/v1/council/sessions/${SESSION}/trail`) {
        return Promise.reject(new Error(call.path));
      }
      return Promise.resolve(trail()).then((value) => call.schema.parse(value));
    },
    requestPage: reject,
    requestBytes: reject,
    upload: reject,
    putToStorage: reject,
    readFromStorage: reject,
    readFileFromStorage: reject,
    stream: () => ({ close: () => undefined, lastEventId: null }),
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
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApiProvider client={client} queryClient={createQueryClient()}>
      {children}
    </ApiProvider>
  );
  const hook = renderHook(({ ids }) => useFollowSessions(ids), {
    wrapper,
    initialProps: { ids: [SESSION] as readonly string[] },
  });
  return { streams, reads, hook };
}

const send = (streams: { options: TurnStreamOptions }[], event: string, data: unknown) =>
  act(() => {
    streams.at(-1)?.options.onEvent({ event, data: JSON.stringify(data), lastEventId: "1-0" });
  });

const convened = {
  id: "c",
  seq: 1,
  kind: "convened",
  perspectives: [
    { id: "p1", label: "precision" },
    { id: "p2", label: "skeptic" },
  ],
};

const session = () => followSessionStore.get().runs[SESSION];

afterEach(() => {
  followSessionStore.reset();
});

describe("following a Council session", () => {
  it("reads its trail, follows its own stream from the start, and applies its steps in order", async () => {
    const { streams } = follow(() => ({
      session_id: SESSION,
      status: "running",
      items: [convened],
      last_seq: 1,
    }));
    await waitFor(() => expect(streams).toHaveLength(1));
    expect(await streams[0]?.options.target()).toEqual({
      method: "GET",
      path: `/v1/council/sessions/${SESSION}/stream`,
    });
    // The replay of what the read held is ignored by position.
    send(streams, "council_trail", convened);
    send(streams, "council_trail", {
      id: "t",
      seq: 2,
      kind: "take",
      perspective_id: "p2",
      conclusion: "It depends.",
    });
    send(streams, "research_trail", { id: "x", seq: 3, kind: "writing" });
    const view = trailView(session()?.trail?.steps ?? []);
    expect(view.perspectives.map((each) => each.conclusion)).toEqual([null, "It depends."]);
    expect(session()?.trail?.cursor).toBe(2);
  });

  it("ignores a reset, reveals the answer, and ends on done with the stored message", async () => {
    const { streams, reads } = follow(() => ({
      session_id: SESSION,
      status: "running",
      items: [convened],
      last_seq: 1,
    }));
    await waitFor(() => expect(streams).toHaveLength(1));
    send(streams, "council_trail", {
      id: "t",
      seq: 2,
      kind: "take",
      perspective_id: "p1",
      conclusion: null,
    });
    // A reset is not Council's (its steps never rewind): it is passed over.
    send(streams, "council_trail_reset", { seq: 3, after_seq: 1 });
    expect(session()?.trail?.steps).toHaveLength(2);
    send(streams, "delta", { text: "Weighed, " });
    send(streams, "delta", { text: "the answer." });
    expect(session()?.report).toBe("Weighed, the answer.");
    send(streams, "done", { message_id: MESSAGE });
    expect(session()?.outcome).toEqual({ kind: "done", messageId: MESSAGE });
    // The trail as stored, once more at the end.
    await waitFor(() => expect(reads.filter((path) => path.endsWith("/trail"))).toHaveLength(2));
  });

  it("says its trail is settled only once the read at its end has answered", async () => {
    const { streams, reads } = follow(() => ({
      session_id: SESSION,
      status: "running",
      items: [convened],
      last_seq: 1,
    }));
    await waitFor(() => expect(streams).toHaveLength(1));
    expect(session()?.settled).toBe(false);
    send(streams, "done", { message_id: MESSAGE });
    await waitFor(() => expect(reads.filter((path) => path.endsWith("/trail"))).toHaveLength(2));
    await waitFor(() => expect(session()?.settled).toBe(true));
  });

  it("takes a done with no message yet as finished, its answer still to be delivered", async () => {
    const { streams } = follow(() => ({
      session_id: SESSION,
      status: "running",
      items: [convened],
      last_seq: 1,
    }));
    await waitFor(() => expect(streams).toHaveLength(1));
    // The backend's answer for a session completed but not yet delivered (its recovery delivers it).
    send(streams, "done", { message_id: "" });
    expect(session()?.outcome).toEqual({ kind: "done", messageId: null });
  });

  it("ends as stopped when the session is stopped", async () => {
    const { streams } = follow(() => ({
      session_id: SESSION,
      status: "running",
      items: [],
      last_seq: 0,
    }));
    await waitFor(() => expect(streams).toHaveLength(1));
    send(streams, "stopped", { message_id: "" });
    expect(session()?.outcome).toEqual({ kind: "stopped" });
  });
});
