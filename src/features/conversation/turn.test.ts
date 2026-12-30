import { describe, expect, it } from "vitest";
import {
  ApiError,
  type ApiClient,
  type RequestOptions,
  type StreamStatus,
  type StreamTarget,
  type TurnStreamOptions,
} from "../../lib/api";
import type { z } from "../../lib/api/zod";
import { readTurnEvent, type TurnEvent, type TurnRequest } from "./api";
import {
  applyTurnEvent,
  endedUnsent,
  fateOf,
  followTurn,
  type LiveTurn,
  newTurn,
  turnOf,
} from "./turn";

const THREAD = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01";
const REQUEST = "1c9a8e2f-5c2b-4d4a-8b62-7e2a7a7a1b12";
const GENERATION = "2dab9f30-6d3c-4e5b-9c73-8f3b8b8b2c23";
const MESSAGE = "3ebca041-7e4d-4f6c-8d84-904c9c9c3d34";
const AUTHOR = "4fcdb152-8f5e-4a7d-9e95-a15dadad4e45";

function request(fields: Partial<TurnRequest> = {}): TurnRequest {
  return {
    id: REQUEST,
    thread_id: THREAD,
    author_user_id: AUTHOR,
    kind: "send",
    mode: "queue",
    status: "running",
    content: "What is entropy?",
    position: null,
    generation_id: GENERATION,
    question_message_id: null,
    answer_message_id: null,
    skills: [],
    refusal: null,
    resume_at: null,
    created_at: "2026-12-05T01:00:00.000000+00:00",
    ...fields,
  };
}

/** One event as the stream sends it, parsed as the engine parses it. */
function read(kind: string, data: unknown): TurnEvent {
  const parsed = readTurnEvent(kind, JSON.stringify(data));
  if (typeof parsed === "string") throw new Error(`${kind} did not parse: ${parsed}`);
  return parsed;
}

function play(turn: LiveTurn, ...events: TurnEvent[]): LiveTurn {
  return events.reduce(applyTurnEvent, turn);
}

const fresh = () => newTurn({ key: "key-1", threadId: THREAD, kind: "send", content: "Hi" });

describe("reading a turn's events", () => {
  it("ignores a kind it does not know, and refuses data not in its kind's shape", () => {
    expect(readTurnEvent("council_stage", "{}")).toBe("unknown");
    expect(readTurnEvent("delta", '{"words":"x"}')).toBe("invalid");
    expect(readTurnEvent("delta", "not json")).toBe("invalid");
    expect(readTurnEvent("delta", '{"text":"x"}')).toEqual({ kind: "delta", data: { text: "x" } });
  });
});

describe("a turn's state", () => {
  it("learns its messages as it starts, and keeps them however it ends", () => {
    const QUESTION = "5fdec263-9f6f-4b8e-8fa6-b26ebebe5f56";
    const pending = request({ status: "pending", position: 1, generation_id: null });
    const waiting = play(fresh(), read("accepted", { request: pending }));
    expect(waiting).toMatchObject({ phase: "waiting", questionId: null, messageId: null });

    // Accepted again as it starts (eulen-backend #241).
    const running = request({ question_message_id: QUESTION, answer_message_id: MESSAGE });
    const named = { questionId: QUESTION, messageId: MESSAGE };
    const started = play(waiting, read("accepted", { request: running }));
    expect(started).toMatchObject({ phase: "preparing", position: null, ...named });
    for (const end of [
      read("error", { code: "output_truncated" }),
      read("error", { code: "provider_unavailable" }),
      read("stopped", { message_id: "", by: "" }),
    ])
      expect(play(started, end)).toMatchObject(named);
  });

  it("knows when a turn waiting for its author's allowance will start, until it starts", () => {
    const at = "2026-12-14T18:30:00+00:00";
    const pending = request({ status: "pending", position: 1, generation_id: null, resume_at: at });
    const accepted = play(fresh(), read("accepted", { request: pending }));
    expect(accepted).toMatchObject({ phase: "waiting", resumeAt: at });

    // The stream's own word replaces the record's; a wait for the queue alone names no instant.
    const later = "2026-12-14T19:00:00+00:00";
    expect(play(accepted, read("waiting", { position: 1, resume_at: later })).resumeAt).toBe(later);
    expect(play(accepted, read("waiting", { position: 2 })).resumeAt).toBeNull();
    expect(play(accepted, read("queued", {}))).toMatchObject({
      phase: "preparing",
      resumeAt: null,
    });
  });

  it("follows a queued turn from waiting through its sources to its answer", () => {
    const pending = request({ status: "pending", position: 2, generation_id: null });
    const turn = play(
      fresh(),
      read("accepted", { request: pending }),
      read("waiting", { position: 1 }),
    );
    expect(turn).toMatchObject({ phase: "waiting", position: 1, requestId: REQUEST });

    const answered = play(
      turn,
      read("queued", {}),
      read("skills", { skills: ["explain"] }),
      read("grounding", { passage_count: 4 }),
      read("delta", { text: "Entropy " }),
      read("delta", { text: "measures disorder." }),
      read("done", { message_id: MESSAGE }),
    );
    expect(answered).toMatchObject({
      phase: "done",
      position: null,
      skills: ["explain"],
      passageCount: 4,
      text: "Entropy measures disorder.",
      messageId: MESSAGE,
      truncated: false,
    });
  });

  it("takes a length-capped answer as done, and any other error as a failure with its code", () => {
    const truncated = play(fresh(), read("error", { code: "output_truncated" }));
    expect(truncated).toMatchObject({ phase: "done", truncated: true, failure: null });

    const failed = play(
      fresh(),
      read("error", { code: "window_exhausted", details: { reset_at: "2026-12-05T06:00:00Z" } }),
    );
    expect(failed.phase).toBe("failed");
    expect(failed.failure).toEqual({
      code: "window_exhausted",
      details: { reset_at: "2026-12-05T06:00:00Z" },
      error: null,
    });
  });

  it("records a stop and who made it, and changes nothing once finished", () => {
    const stopped = play(fresh(), read("stopped", { message_id: MESSAGE, by: AUTHOR }));
    expect(stopped).toMatchObject({ phase: "stopped", messageId: MESSAGE, stoppedBy: AUTHOR });
    expect(applyTurnEvent(stopped, read("delta", { text: "late" }))).toBe(stopped);
  });
});

// ---------------------------------------------------------------------------- following ---

interface Fake {
  client: ApiClient;
  options: () => TurnStreamOptions;
  requests: { method: string; path: string }[];
}

/** A client whose turn stream the test drives, and whose requests answer from `answers`. */
function fakeClient(answers: Record<string, () => unknown>): Fake {
  let options: TurnStreamOptions | null = null;
  const requests: Fake["requests"] = [];
  const client: ApiClient = {
    request: <Schema extends z.ZodType>(call: RequestOptions<Schema>) => {
      requests.push({ method: call.method, path: call.path });
      const answer = answers[`${call.method} ${call.path}`];
      if (answer === undefined) return Promise.reject(new Error(`${call.method} ${call.path}`));
      try {
        return Promise.resolve(call.schema.parse(answer()));
      } catch (error) {
        return Promise.reject(error);
      }
    },
    requestPage: () => Promise.reject(new Error("unused")),
    requestBytes: () => Promise.reject(new Error("unused")),
    upload: () => Promise.reject(new Error("unused")),
    putToStorage: () => Promise.reject(new Error("unused")),
    readFromStorage: () => Promise.reject(new Error("unused")),
    readFileFromStorage: () => Promise.reject(new Error("unused")),
    stream: () => {
      throw new Error("unused");
    },
    turnStream: (given) => {
      options = given;
      return { close: () => undefined, lastEventId: null };
    },
  };
  return {
    client,
    requests,
    options: () => {
      if (options === null) throw new Error("No turn stream was opened.");
      return options;
    },
  };
}

const SUBMISSION: StreamTarget = {
  method: "POST",
  path: `/v1/threads/${THREAD}/messages`,
  body: { content: "Hi" },
  idempotencyKey: "key-1",
};

function emit(options: TurnStreamOptions, kind: string, data: unknown) {
  options.onEvent({ event: kind, data: JSON.stringify(data), lastEventId: null });
}

function follow(
  fake: Fake,
  initial: LiveTurn = fresh(),
  submission: StreamTarget | null = SUBMISSION,
) {
  const states: LiveTurn[] = [];
  const handle = followTurn(fake.client, initial, submission, (turn) => states.push(turn));
  return { handle, latest: () => states.at(-1) ?? initial };
}

const generationStream = { method: "GET", path: `/v1/generations/${GENERATION}/stream` };

describe("following a turn", () => {
  it("submits first, and reconnects to its answer once the backend has named it", async () => {
    const fake = fakeClient({});
    follow(fake);
    expect(await fake.options().target()).toBe(SUBMISSION);

    emit(fake.options(), "accepted", { request: request() });
    expect(await fake.options().target()).toEqual(generationStream);
    expect(fake.requests).toEqual([]);
  });

  it("looks up a queued submission's answer before reconnecting, and re-sends it while it still waits", async () => {
    let record = request({ status: "pending", position: 1, generation_id: null });
    const fake = fakeClient({ [`GET /v1/turn-requests/${REQUEST}`]: () => record });
    const { latest } = follow(fake);
    emit(fake.options(), "accepted", { request: record });

    expect(await fake.options().target()).toBe(SUBMISSION);
    expect(latest().phase).toBe("waiting");

    // It started on the same stream, which never says so: the record does.
    record = request();
    expect(await fake.options().target()).toEqual(generationStream);
    expect(latest().generationId).toBe(GENERATION);
  });

  it("fails with the refusal that closed the stream, keeping its reference", () => {
    const fake = fakeClient({});
    const { latest } = follow(fake);
    const refusal = new ApiError("refused", {
      kind: "http",
      status: 409,
      code: "queue_full",
      correlationId: "ref-1",
      retryable: false,
    });
    fake.options().onStatus?.("closed" satisfies StreamStatus, refusal);
    expect(latest()).toMatchObject({ phase: "failed", connection: "closed" });
    expect(latest().failure).toEqual({ code: "queue_full", details: null, error: refusal });
  });

  it("reads from a submission's record whether it still waits, was refused before it started, or ended another way", () => {
    const waiting = request({ status: "pending", position: 1, generation_id: null });
    expect(fateOf(waiting)).toBe("waiting");

    // Refused when its turn came: the turn as following it would have ended, with the record's words.
    const refused = fateOf(
      request({
        status: "refused",
        generation_id: null,
        content: "Reworded while it waited",
        refusal: { code: "free_allowance_exhausted", details: { pool: "general" } },
      }),
    );
    expect(refused).toMatchObject({
      phase: "failed",
      requestId: REQUEST,
      generationId: null,
      content: "Reworded while it waited",
      failure: { code: "free_allowance_exhausted", details: { pool: "general" }, error: null },
    });
    expect(refused !== null && refused !== "waiting" && endedUnsent(refused)).toBe(true);
    // Details are its author's alone: another reader's record has none.
    expect(
      fateOf(request({ status: "refused", generation_id: null, refusal: { code: "queue_full" } })),
    ).toMatchObject({ failure: { code: "queue_full", details: null, error: null } });

    // Started, finished or taken back: nothing to put back.
    expect(fateOf(request({ status: "running" }))).toBeNull();
    expect(fateOf(request({ status: "done" }))).toBeNull();
    expect(fateOf(request({ status: "withdrawn", generation_id: null }))).toBeNull();
    // A refusal recorded on a turn that had started is that turn's failure, not unsent words.
    expect(fateOf(request({ status: "refused", refusal: { code: "queue_full" } }))).toBeNull();
  });

  it("counts as unsent what was refused before it was accepted or when its turn came, and nothing the backend still holds or began", () => {
    const refusal = new ApiError("refused", {
      kind: "http",
      status: 402,
      code: "free_allowance_exhausted",
      retryable: false,
    });
    const exhausted = read("error", { code: "free_allowance_exhausted", details: {} });
    const waiting = read("accepted", {
      request: request({ status: "pending", position: 1, generation_id: null }),
    });

    // Refused before the backend accepted it: the stream closes with the refusal.
    const upFront = fakeClient({});
    const sent = follow(upFront);
    upFront.options().onStatus?.("closed" satisfies StreamStatus, refusal);
    expect(endedUnsent(sent.latest())).toBe(true);

    // Accepted to wait behind a running turn, and refused by the backend when its turn came.
    const refusedLater = play(fresh(), waiting, exhausted);
    expect(refusedLater).toMatchObject({ phase: "failed", requestId: REQUEST, generationId: null });
    expect(endedUnsent(refusedLater)).toBe(true);

    // Still waiting, with its connection lost for good: the backend holds it and may answer it.
    const dropped = fakeClient({});
    const held = follow(dropped);
    emit(dropped.options(), "accepted", {
      request: request({ status: "pending", position: 1, generation_id: null }),
    });
    dropped.options().onStatus?.("closed" satisfies StreamStatus, refusal);
    expect(held.latest()).toMatchObject({ phase: "failed", requestId: REQUEST });
    expect(endedUnsent(held.latest())).toBe(false);

    // An answer that began and then failed has its message stored: it is asked again where it stands.
    const began = play(fresh(), read("accepted", { request: request() }), exhausted);
    expect(began).toMatchObject({ phase: "failed", generationId: GENERATION });
    expect(endedUnsent(began)).toBe(false);

    // Anything not failed is not a refusal at all, named by the backend or not.
    expect(endedUnsent(play(fresh(), read("done", { message_id: MESSAGE })))).toBe(false);
    expect(endedUnsent(play(fresh(), waiting))).toBe(false);
    expect(
      endedUnsent(play(fresh(), waiting, read("withdrawn", { code: "withdrawn_by_author" }))),
    ).toBe(false);
  });

  it("ends a reworded waiting submission with the words it was reworded to", () => {
    const pending = request({ status: "pending", position: 1, generation_id: null });
    const fake = fakeClient({});
    const { handle, latest } = follow(fake);
    emit(fake.options(), "accepted", { request: pending });
    expect(latest().content).toBe(pending.content);

    handle.reworded("What is enthalpy?");
    expect(latest()).toMatchObject({ phase: "waiting", content: "What is enthalpy?" });
    emit(fake.options(), "error", { code: "free_allowance_exhausted", details: {} });
    expect(latest()).toMatchObject({ phase: "failed", content: "What is enthalpy?" });
    expect(endedUnsent(latest())).toBe(true);

    // Once it has ended, its words are what it ended with.
    handle.reworded("Too late");
    expect(latest().content).toBe("What is enthalpy?");
  });

  it("cancels a started answer, and withdraws a submission that still waits", async () => {
    const running = fakeClient({
      [`POST /v1/generations/${GENERATION}/cancel`]: () => ({
        id: GENERATION,
        message_id: MESSAGE,
        status: "streaming",
        created_at: "2026-12-05T01:00:00Z",
      }),
    });
    const one = follow(running);
    emit(running.options(), "accepted", { request: request() });
    await one.handle.stop();
    expect(running.requests).toEqual([
      { method: "POST", path: `/v1/generations/${GENERATION}/cancel` },
    ]);
    expect(one.latest().stopRequested).toBe(true);

    const waiting = request({ status: "pending", position: 3, generation_id: null });
    const queued = fakeClient({
      [`GET /v1/turn-requests/${REQUEST}`]: () => waiting,
      [`DELETE /v1/turn-requests/${REQUEST}`]: () => undefined,
    });
    const two = follow(queued);
    emit(queued.options(), "accepted", { request: waiting });
    await two.handle.stop();
    expect(queued.requests.map((each) => each.method)).toEqual(["GET", "DELETE"]);
  });

  it("offers the stop again when it could not be carried out", async () => {
    let failing = true;
    const fake = fakeClient({
      [`POST /v1/generations/${GENERATION}/cancel`]: () => {
        if (failing) throw new Error("offline");
        return {
          id: GENERATION,
          message_id: MESSAGE,
          status: "streaming",
          created_at: "2026-12-05T01:00:00Z",
        };
      },
    });
    const { handle, latest } = follow(fake);
    emit(fake.options(), "accepted", { request: request() });
    await expect(handle.stop()).rejects.toThrow("offline");
    expect(latest().stopRequested).toBe(false);

    failing = false;
    await handle.stop();
    expect(latest().stopRequested).toBe(true);
    expect(fake.requests).toHaveLength(2);
  });

  it("carries out a stop asked for before the backend named the turn, once it has", async () => {
    const fake = fakeClient({
      [`POST /v1/generations/${GENERATION}/cancel`]: () => ({
        id: GENERATION,
        message_id: MESSAGE,
        status: "streaming",
        created_at: "2026-12-05T01:00:00Z",
      }),
    });
    const { handle } = follow(fake);
    await handle.stop();
    expect(fake.requests).toEqual([]);

    emit(fake.options(), "accepted", { request: request() });
    await expect
      .poll(() => fake.requests)
      .toEqual([{ method: "POST", path: `/v1/generations/${GENERATION}/cancel` }]);
  });

  it("follows a turn already started straight to its answer, never submitting it", async () => {
    const fake = fakeClient({});
    follow(fake, turnOf(request()), null);
    expect(await fake.options().target()).toEqual(generationStream);
  });
});
