import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  ApiProvider,
  type ApiClient,
  createQueryClient,
  type RequestOptions,
  type TurnStreamOptions,
} from "../../lib/api";
import type { z } from "../../lib/api/zod";
import { followStore, revealDuration, revealedText, useFollowRuns } from "./follow";

const RUN = "6d1f0000-0000-4000-8000-000000000001";
const MESSAGE = "6d1f0000-0000-4000-8000-0000000000aa";

const reject = () => Promise.reject(new Error("unused"));

function fakeClient(trail: () => unknown) {
  const streams: { options: TurnStreamOptions; closed: boolean }[] = [];
  const client: ApiClient = {
    request: <Schema extends z.ZodType>(call: RequestOptions<Schema>) => {
      if (call.path !== `/v1/deep-research/${RUN}/trail`)
        return Promise.reject(new Error(call.path));
      try {
        // An answer held back by the test arrives when it resolves.
        return Promise.resolve(trail()).then((value) => call.schema.parse(value));
      } catch (error) {
        return Promise.reject(error instanceof Error ? error : new Error("trail"));
      }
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
  return { client, streams };
}

function follow(trail: () => unknown) {
  const fake = fakeClient(trail);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApiProvider client={fake.client} queryClient={createQueryClient()}>
      {children}
    </ApiProvider>
  );
  const hook = renderHook(({ ids }) => useFollowRuns(ids), {
    wrapper,
    initialProps: { ids: [RUN] as readonly string[] },
  });
  return { ...fake, hook };
}

const send = (streams: { options: TurnStreamOptions }[], event: string, data: unknown) =>
  act(() => {
    streams[0]?.options.onEvent({ event, data: JSON.stringify(data), lastEventId: "1-0" });
  });

const step = (seq: number, kind: string, fields: Record<string, unknown> = {}) => ({
  id: `00000000-0000-4000-8000-${String(seq).padStart(12, "0")}`,
  seq,
  round: 1,
  kind,
  sub_question_id: "1",
  ...fields,
});

const run = () => followStore.get().runs[RUN];

afterEach(() => {
  followStore.reset();
  vi.useRealTimers();
});

describe("following a run", () => {
  it("reads the trail, then follows the stream from its start, ignoring what the read holds", async () => {
    const { streams } = follow(() => ({
      run_id: RUN,
      status: "running",
      items: [step(1, "plan", { sub_question_id: null, sub_questions: [{ id: "1", text: "A" }] })],
      last_seq: 2,
    }));
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    const target = await streams[0]?.options.target();
    expect(target).toEqual({ method: "GET", path: `/v1/deep-research/${RUN}/stream` });
    send(streams, "research_trail", step(1, "plan", { sub_questions: [] }));
    send(streams, "research_trail", step(2, "searching", { query: "dropped by a resume" }));
    send(streams, "research_trail", step(3, "searching", { query: "osmosis" }));
    send(streams, "research_trail_reset", { seq: 4, after_seq: 1 });
    send(streams, "research_trail", step(5, "searching", { query: "osmosis again" }));
    send(streams, "research_progress", { run_id: RUN, batches_completed: 1, status: "running" });
    send(streams, "keep_calm", {});
    expect(run()?.trail?.steps.map((each) => each.seq)).toEqual([1, 5]);
  });

  it("reads the trail again when the stream skips a position, then goes on from the read", async () => {
    let reads = 0;
    const { streams } = follow(() => {
      reads += 1;
      return {
        run_id: RUN,
        status: "running",
        items:
          reads === 1
            ? []
            : [step(1, "searching", { query: "a" }), step(2, "searching", { query: "b" })],
        last_seq: reads === 1 ? 0 : 2,
      };
    });
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    send(streams, "research_trail", step(2, "searching", { query: "b" }));
    await vi.waitFor(() => expect(reads).toBe(2));
    await vi.waitFor(() => expect(run()?.trail?.cursor).toBe(2));
    send(streams, "research_trail", step(3, "searching", { query: "c" }));
    expect(run()?.trail?.steps.map((each) => each.seq)).toEqual([1, 2, 3]);
  });

  it("holds what arrives while it reads again, then applies it by position against the read", async () => {
    let reads = 0;
    let answer: ((value: unknown) => void) | null = null;
    const { streams } = follow(() => {
      reads += 1;
      if (reads === 1) {
        return {
          run_id: RUN,
          status: "running",
          items: [step(1, "searching", { query: "q" })],
          last_seq: 1,
        };
      }
      return new Promise((resolve) => {
        answer = resolve;
      });
    });
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    // 2 was never published: 3 is a gap, and the trail is read again.
    send(streams, "research_trail", step(3, "searching", { query: "c" }));
    await vi.waitFor(() => expect(reads).toBe(2));
    // Meanwhile 4 and a reset at 5 arrive: held, not dropped.
    send(streams, "research_trail", step(4, "searching", { query: "d" }));
    send(streams, "research_trail_reset", { seq: 5, after_seq: 3 });
    send(streams, "research_trail", step(6, "searching", { query: "f" }));
    expect(run()?.trail?.cursor).toBe(1);
    await act(async () => {
      answer?.({
        run_id: RUN,
        status: "running",
        items: [
          step(1, "searching", { query: "q" }),
          step(2, "searching", { query: "q" }),
          step(3, "searching", { query: "q" }),
        ],
        last_seq: 3,
      });
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(run()?.trail?.cursor).toBe(6));
    // 4 applied, then the reset at 5 dropped it, then 6.
    expect(run()?.trail?.steps.map((each) => each.seq)).toEqual([1, 2, 3, 6]);
  });

  it("reads the trail once more when the run ends, so a last step lost in a gap is there", async () => {
    let reads = 0;
    const { streams } = follow(() => {
      reads += 1;
      return {
        run_id: RUN,
        status: reads === 1 ? "running" : "completed",
        items: reads === 1 ? [] : [step(1, "writing", { sub_question_id: null })],
        last_seq: reads === 1 ? 0 : 1,
      };
    });
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    send(streams, "done", { message_id: MESSAGE });
    await vi.waitFor(() => expect(reads).toBe(2));
    await vi.waitFor(() =>
      expect(run()?.trail?.steps.map((each) => each.kind)).toEqual(["writing"]),
    );
  });

  it("says its trail is settled only once the read at its end has answered", async () => {
    let answer: ((value: unknown) => void) | null = null;
    let reads = 0;
    const { streams } = follow(() => {
      reads += 1;
      if (reads === 1) return { run_id: RUN, status: "running", items: [], last_seq: 0 };
      return new Promise((resolve) => {
        answer = resolve;
      });
    });
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    send(streams, "done", { message_id: MESSAGE });
    await vi.waitFor(() => expect(reads).toBe(2));
    // Until it answers, the trail may still miss a last step: it is not kept as the stored one.
    expect(run()?.settled).toBe(false);
    act(() => answer?.({ run_id: RUN, status: "completed", items: [], last_seq: 0 }));
    await vi.waitFor(() => expect(run()?.settled).toBe(true));
  });

  it("still reads the trail at the run's end when a read after a gap was under way and failed for good", async () => {
    let reads = 0;
    const pending: { fail?: (error: unknown) => void } = {};
    const { streams } = follow(() => {
      reads += 1;
      if (reads === 1) return { run_id: RUN, status: "running", items: [], last_seq: 0 };
      if (reads === 2) {
        return new Promise((_resolve, refuse) => {
          pending.fail = refuse;
        });
      }
      return {
        run_id: RUN,
        status: "completed",
        items: [step(1, "writing", { sub_question_id: null })],
        last_seq: 1,
      };
    });
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    send(streams, "research_trail", step(2, "searching", { query: "gap" }));
    await vi.waitFor(() => expect(reads).toBe(2));
    // The run ends while that read is under way; then it is refused for good.
    send(streams, "done", { message_id: MESSAGE });
    await act(async () => {
      pending.fail?.(
        new ApiError("refused", { kind: "http", status: 403, code: "forbidden", retryable: false }),
      );
      await Promise.resolve();
    });
    // The end's read still happens, and the trail ends with its last step.
    await vi.waitFor(() => expect(reads).toBe(3));
    await vi.waitFor(() =>
      expect(run()?.trail?.steps.map((each) => each.kind)).toEqual(["writing"]),
    );
  });

  it("follows again after a backoff when the stream is lost for a reason that can clear", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    let reads = 0;
    const { streams } = follow(() => {
      reads += 1;
      return { run_id: RUN, status: "running", items: [], last_seq: 0 };
    });
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    send(streams, "delta", { text: "Partial " });
    act(() =>
      streams[0]?.options.onStatus?.(
        "closed",
        new ApiError("busy", { kind: "http", status: 503, code: null, retryable: true }),
      ),
    );
    // Not given up on: reconnecting, what is shown of the report kept (the replay is matched to it).
    expect(run()).toMatchObject({
      connection: "reconnecting",
      unavailable: false,
      report: "Partial ",
    });
    expect(streams[0]?.closed).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    // The trail read first, then the stream from its start.
    await vi.waitFor(() => expect(streams).toHaveLength(2));
    expect(reads).toBe(2);
  });

  it("keeps the report shown when the stream drops before its end, revealing on from where it was", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "performance"] });
    const { streams } = follow(() => ({ run_id: RUN, status: "running", items: [], last_seq: 0 }));
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    send(streams, "delta", { text: "Mitosis separates " });
    const revealFrom = run()?.revealFrom;
    act(() => {
      vi.advanceTimersByTime(400);
    });
    act(() =>
      streams[0]?.options.onStatus?.(
        "closed",
        new ApiError("busy", { kind: "http", status: 503, code: null, retryable: true }),
      ),
    );
    expect(run()).toMatchObject({ report: "Mitosis separates ", revealFrom });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    await vi.waitFor(() => expect(streams).toHaveLength(2));
    const replay = (data: unknown) =>
      act(() => {
        streams[1]?.options.onEvent({
          event: "delta",
          data: JSON.stringify(data),
          lastEventId: "1",
        });
      });
    // The replay's words up to what is shown change nothing: it neither goes nor starts again.
    replay({ text: "Mitosis " });
    expect(run()).toMatchObject({ report: "Mitosis separates ", revealFrom });
    // Past it, the rest is added, revealed on from the same start.
    replay({ text: "separates the chromosomes." });
    expect(run()).toMatchObject({ report: "Mitosis separates the chromosomes.", revealFrom });
    act(() => {
      streams[1]?.options.onEvent({
        event: "done",
        data: JSON.stringify({ message_id: MESSAGE }),
        lastEventId: "2",
      });
    });
    expect(run()?.outcome).toEqual({ kind: "done", messageId: MESSAGE });
  });

  it("reveals a replay that differs from what was shown from its start", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "performance"] });
    const { streams } = follow(() => ({ run_id: RUN, status: "running", items: [], last_seq: 0 }));
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    send(streams, "delta", { text: "Mitosis separates " });
    const revealFrom = run()?.revealFrom ?? 0;
    act(() =>
      streams[0]?.options.onStatus?.(
        "closed",
        new ApiError("busy", { kind: "http", status: 503, code: null, retryable: true }),
      ),
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    await vi.waitFor(() => expect(streams).toHaveLength(2));
    act(() => {
      streams[1]?.options.onEvent({
        event: "delta",
        data: JSON.stringify({ text: "Meiosis halves them." }),
        lastEventId: "1",
      });
    });
    expect(run()?.report).toBe("Meiosis halves them.");
    expect(run()?.revealFrom).toBeGreaterThan(revealFrom);
  });

  it("follows again at once when the device comes back online", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    const { streams } = follow(() => ({ run_id: RUN, status: "running", items: [], last_seq: 0 }));
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    act(() =>
      streams[0]?.options.onStatus?.(
        "closed",
        new ApiError("offline", { kind: "network", retryable: true }),
      ),
    );
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await vi.waitFor(() => expect(streams).toHaveLength(2));
  });

  it("reveals the report, then lets the stored message take over once its time is up", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "performance"] });
    const { streams } = follow(() => ({ run_id: RUN, status: "running", items: [], last_seq: 0 }));
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    send(streams, "delta", { text: "Mitosis separates " });
    send(streams, "delta", { text: "the chromosomes." });
    send(streams, "done", { message_id: MESSAGE });
    expect(run()).toMatchObject({
      report: "Mitosis separates the chromosomes.",
      outcome: { kind: "done", messageId: MESSAGE },
      revealed: false,
      revealFor: 1_200,
    });
    act(() => {
      vi.advanceTimersByTime(1_200);
    });
    expect(run()?.revealed).toBe(true);
  });

  it("has nothing to reveal when the stream ends without the report (an expired buffer)", async () => {
    const { streams } = follow(() => ({
      run_id: RUN,
      status: "completed",
      items: [],
      last_seq: 9,
    }));
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    send(streams, "done", { message_id: MESSAGE });
    expect(run()).toMatchObject({ report: "", revealed: true });
  });

  it("knows a stop and a failure", async () => {
    const { streams } = follow(() => ({ run_id: RUN, status: "running", items: [], last_seq: 0 }));
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    send(streams, "error", { code: "provider_unavailable" });
    expect(run()?.outcome).toEqual({ kind: "failed" });
    send(streams, "stopped", { message_id: "", by: RUN });
    expect(run()?.outcome).toEqual({ kind: "stopped" });
  });

  it("shows the run as its progress only when its trail cannot be read", async () => {
    const { streams } = follow(() => {
      throw new ApiError("not found", {
        kind: "http",
        status: 404,
        code: "not_found",
        retryable: false,
      });
    });
    await vi.waitFor(() => expect(run()?.unavailable).toBe(true));
    expect(streams).toHaveLength(0);
  });

  it("tries a read that failed for want of a connection again, saying it reconnects meanwhile", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    let reads = 0;
    const { streams } = follow(() => {
      reads += 1;
      if (reads === 1) throw new ApiError("offline", { kind: "network", retryable: true });
      return { run_id: RUN, status: "running", items: [], last_seq: 0 };
    });
    await vi.waitFor(() => expect(run()?.connection).toBe("reconnecting"));
    expect(run()?.unavailable).toBe(false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    await vi.waitFor(() => expect(streams).toHaveLength(1));
  });

  it("says when the connection is being made again, and gives up only for good", async () => {
    const { streams } = follow(() => ({ run_id: RUN, status: "running", items: [], last_seq: 0 }));
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    act(() => streams[0]?.options.onStatus?.("reconnecting", null));
    expect(run()).toMatchObject({ connection: "reconnecting", unavailable: false });
    act(() =>
      streams[0]?.options.onStatus?.(
        "closed",
        new ApiError("signed out", { kind: "signed_out", status: 401, retryable: false }),
      ),
    );
    expect(run()?.unavailable).toBe(true);
  });

  it("keeps following a run when another joins the list, never replaying it", async () => {
    const { streams, hook } = follow(() => ({
      run_id: RUN,
      status: "running",
      items: [],
      last_seq: 0,
    }));
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    hook.rerender({ ids: [RUN, "6d1f0000-0000-4000-8000-000000000002"] });
    expect(streams[0]?.closed).toBe(false);
    expect(run()).toBeDefined();
  });

  it("stops following a run that leaves the list, and forgets it", async () => {
    const { streams, hook } = follow(() => ({
      run_id: RUN,
      status: "running",
      items: [],
      last_seq: 0,
    }));
    await vi.waitFor(() => expect(streams).toHaveLength(1));
    hook.rerender({ ids: [] });
    expect(streams[0]?.closed).toBe(true);
    expect(run()).toBeUndefined();
  });
});

describe("revealing a report", () => {
  it("takes about as long as its first lines take to read, and nothing when motion is reduced", () => {
    expect(revealDuration(100, false, false)).toBe(1_200);
    expect(revealDuration(8_000, false, false)).toBe(2_800);
    expect(revealDuration(80_000, false, false)).toBe(4_000);
    expect(revealDuration(8_000, true, false)).toBe(0);
    expect(revealDuration(8_000, false, true)).toBe(0);
  });

  it("ends at a word's end, never inside one", () => {
    const text = "يفصل الانقسام المتساوي الكروموسومات";
    for (let elapsed = 0; elapsed <= 1_000; elapsed += 50) {
      const shown = revealedText(text, elapsed, 1_000);
      expect(text.startsWith(shown)).toBe(true);
      expect(shown === text || shown === "" || text[shown.length] === " ").toBe(true);
    }
    expect(revealedText(text, 1_000, 1_000)).toBe(text);
    expect(revealedText(text, 10, 0)).toBe(text);
  });
});
