import {
  ApiError,
  type ApiClient,
  type EventStream,
  type StreamStatus,
  type StreamTarget,
} from "../../lib/api";
import { logger } from "../../lib/log/log";
import {
  type Budget,
  cancelGeneration,
  fetchTurnRequest,
  type InlineDiagram,
  readTurnEvent,
  TERMINAL_KINDS,
  type TurnEvent,
  type TurnKind,
  type TurnRequest,
  withdrawTurnRequest,
} from "./api";

/**
 * One turn, live: a submission followed from the moment it is sent to its terminal event, across
 * dropped connections (FRONTEND_TECH_STACK.md §4.2). The backend decides every state; this module only
 * records what its stream says, and decides where each reconnection goes so no submission is ever sent
 * twice and no word is ever shown twice.
 */

const log = logger("conversation");

/**
 * Where a turn stands, in the stream's own order:
 * - `submitting`: sent, and the backend has not yet said it has it;
 * - `waiting`: accepted, behind other turns in the thread (`position`);
 * - `preparing`: started, before the first word (reading attachments, finding sources);
 * - `answering`: words are arriving;
 * - `done`, `stopped`, `withdrawn`, `failed`: finished, each for its reason.
 */
export type TurnPhase =
  | "submitting"
  | "waiting"
  | "preparing"
  | "answering"
  | "done"
  | "stopped"
  | "withdrawn"
  | "failed";

const FINISHED: ReadonlySet<TurnPhase> = new Set(["done", "stopped", "withdrawn", "failed"]);

export function isFinished(phase: TurnPhase): boolean {
  return FINISHED.has(phase);
}

/**
 * Whether a submission ended with none of it sent: refused, or not reached, before the backend
 * accepted it; or accepted to wait behind a running turn and refused by the backend when its turn
 * came. Nothing of it was stored, so its words are still its sender's to send. A waiting submission
 * whose connection failed is not one: the backend holds it and may yet answer it.
 */
export function endedUnsent(turn: LiveTurn): boolean {
  if (turn.phase !== "failed") return false;
  if (turn.requestId === null) return true;
  return turn.generationId === null && turn.failure?.error === null;
}

/**
 * Why a turn failed: a stream `error` event's `code` and `details` (the stream carries no copy), or the
 * `ApiError` that refused the submission or ended the stream. The words come from `turnFailure`.
 */
export interface TurnFailure {
  code: string | null;
  details: Record<string, unknown> | null;
  error: ApiError | null;
}

export interface LiveTurn {
  /** The turn's identity on this client: its `Idempotency-Key`, or the request's id for a turn followed. */
  key: string;
  threadId: string;
  /** `send`, `edit` or `regenerate` (`TurnKind`), or a kind a followed submission names. */
  kind: TurnKind | (string & {});
  /** The words submitted. */
  content: string;
  /** Who sent it (`author_user_id`), once the backend has said; this tab's own sends start unknown. */
  authorId: string | null;
  /** The files sent with it, as this tab sent them, shown on the message until the thread holds it. */
  attachments: readonly SentAttachment[];
  phase: TurnPhase;
  /** Where the stream's connection stands. */
  connection: StreamStatus;
  requestId: string | null;
  generationId: string | null;
  /**
   * The student's message it wrote, once it has started. A regeneration writes one too, the same words
   * again; until then it is the message this tab asked again.
   */
  questionId: string | null;
  /** Place in the thread's queue, from 1, while `waiting`. */
  position: number | null;
  /** While `waiting` for its author's usage window (auto-resume), the instant it will start. */
  resumeAt: string | null;
  /** Attachments still being read before the answer can start. */
  attachmentsPending: number | null;
  skills: readonly string[];
  deepResearchSuggested: boolean;
  /** Sources the answer is drawn from. A grounded answer arrives whole, once it is checked. */
  passageCount: number | null;
  text: string;
  reasoning: string;
  diagrams: readonly InlineDiagram[];
  /** The account's allowance after this turn, for its author. */
  budget: Budget | null;
  /** The answer's message, once it has started: in the thread, but empty until the answer is stored. */
  messageId: string | null;
  /** Who stopped it, when someone did. */
  stoppedBy: string | null;
  /** The answer reached its length limit: it was delivered whole up to there. */
  truncated: boolean;
  /** Why it was withdrawn (`withdrawn_by_author`, `withdrawn_by_moderator`, `access_ended`). */
  withdrawnCode: string | null;
  failure: TurnFailure | null;
  /** The student asked to stop it; done as soon as the backend has said which turn it is. */
  stopRequested: boolean;
}

/** A file a submission carries, as the student chose it. */
export interface SentAttachment {
  id: string;
  filename: string;
  mime: string;
  bytes: number;
}

export function newTurn(
  fields: Pick<LiveTurn, "key" | "threadId" | "kind" | "content"> &
    Partial<Pick<LiveTurn, "attachments" | "questionId">>,
): LiveTurn {
  return {
    attachments: [],
    authorId: null,
    questionId: null,
    ...fields,
    phase: "submitting",
    connection: "connecting",
    requestId: null,
    generationId: null,
    position: null,
    resumeAt: null,
    attachmentsPending: null,
    skills: [],
    deepResearchSuggested: false,
    passageCount: null,
    text: "",
    reasoning: "",
    diagrams: [],
    budget: null,
    messageId: null,
    stoppedBy: null,
    truncated: false,
    withdrawnCode: null,
    failure: null,
    stopRequested: false,
  };
}

/** A turn already submitted (by this student elsewhere, or by another member), to be followed. */
export function turnOf(request: TurnRequest): LiveTurn {
  return applyRequest(
    newTurn({
      key: request.id,
      threadId: request.thread_id,
      kind: request.kind,
      content: request.content,
    }),
    request,
  );
}

/**
 * What became of a submission nobody here is following, read from its record: the turn as it would
 * have ended where the backend refused it before it started, `"waiting"` while it still waits, and
 * `null` for any other end (it started, or was withdrawn).
 */
export function fateOf(request: TurnRequest): LiveTurn | "waiting" | null {
  if (request.status === "pending") return "waiting";
  if (request.status !== "refused" || request.refusal === null) return null;
  if (request.generation_id !== null) return null;
  return {
    ...turnOf(request),
    phase: "failed",
    failure: { code: request.refusal.code, details: request.refusal.details ?? null, error: null },
  };
}

/** What a submission's record says: its id, its answer once started, and its place while waiting. */
export function applyRequest(turn: LiveTurn, request: TurnRequest): LiveTurn {
  const next: LiveTurn = {
    ...turn,
    requestId: request.id,
    authorId: request.author_user_id,
    content: request.content,
    generationId: request.generation_id ?? turn.generationId,
    questionId: request.question_message_id ?? turn.questionId,
    messageId: request.answer_message_id ?? turn.messageId,
    position: request.status === "pending" ? request.position : null,
    resumeAt: request.status === "pending" ? request.resume_at : null,
  };
  if (isFinished(turn.phase)) return next;
  if (request.status === "pending") return { ...next, phase: "waiting" };
  if (request.generation_id !== null && turn.phase !== "answering") {
    return { ...next, phase: "preparing" };
  }
  return next;
}

/** The started phase a pre-answer event leaves a turn in: never back from `answering`. */
function started(turn: LiveTurn): TurnPhase {
  return turn.phase === "answering" ? "answering" : "preparing";
}

/**
 * The state after one event. Pure: what a reconnection replays is never applied twice, because a
 * reconnection resumes after the last event seen (`followTurn`).
 */
export function applyTurnEvent(turn: LiveTurn, event: TurnEvent): LiveTurn {
  if (isFinished(turn.phase)) return turn;
  switch (event.kind) {
    case "accepted":
      return applyRequest(turn, event.data.request);
    case "waiting":
      return {
        ...turn,
        phase: "waiting",
        position: event.data.position,
        resumeAt: event.data.resume_at ?? null,
      };
    case "queued":
      return { ...turn, phase: started(turn), position: null, resumeAt: null };
    case "attachments_pending":
      return { ...turn, phase: started(turn), attachmentsPending: event.data.count };
    case "skills":
      return { ...turn, phase: started(turn), skills: event.data.skills };
    case "deep_research_suggested":
      return { ...turn, phase: started(turn), deepResearchSuggested: true };
    case "grounding":
      return { ...turn, phase: started(turn), passageCount: event.data.passage_count };
    case "delta":
      return {
        ...turn,
        phase: "answering",
        position: null,
        attachmentsPending: null,
        text: turn.text + event.data.text,
      };
    case "reasoning":
      return { ...turn, phase: started(turn), reasoning: turn.reasoning + event.data.text };
    case "usage":
      // Token counts are the backend's accounting, not something the student reads.
      return turn;
    case "diagrams":
      return { ...turn, diagrams: event.data.diagrams };
    case "budget":
      return { ...turn, budget: event.data };
    case "done":
      return { ...turn, phase: "done", messageId: event.data.message_id };
    case "stopped":
      return {
        ...turn,
        phase: "stopped",
        messageId: event.data.message_id === "" ? turn.messageId : event.data.message_id,
        stoppedBy: event.data.by === "" ? null : event.data.by,
      };
    case "withdrawn":
      return { ...turn, phase: "withdrawn", withdrawnCode: event.data.code };
    case "error":
      // A length-capped answer ends with an `error`, but it was delivered: it is done, cut short.
      if (event.data.code === "output_truncated")
        return { ...turn, phase: "done", truncated: true };
      return {
        ...turn,
        phase: "failed",
        failure: { code: event.data.code, details: event.data.details ?? null, error: null },
      };
    default: {
      const unhandled: never = event;
      return unhandled;
    }
  }
}

function generationTarget(generationId: string): StreamTarget {
  return { method: "GET", path: `/v1/generations/${encodeURIComponent(generationId)}/stream` };
}

export interface TurnHandle {
  /**
   * Stops the turn: its answer is cancelled once it has started, or the submission withdrawn while it
   * waits. Rejects with the `ApiError` when the backend could not be told; the stream reports the result.
   */
  stop(): Promise<void>;
  /**
   * Takes the words a waiting submission was reworded to. The backend says them again only when the
   * turn starts (`accepted`), so one refused when its turn comes would end with the words it was
   * first sent with.
   */
  reworded(content: string): void;
  /** Stops following the turn, for good. The turn itself goes on. */
  close(): void;
}

/**
 * Follows a turn to its end, telling `onChange` each new state.
 *
 * `submission` is the request that submits it — a `POST` or `PATCH` with its `Idempotency-Key` — or
 * `null` for a turn already submitted whose answer has started (`turnOf`). Every reconnection goes:
 * - to the answer's own stream, after the last event seen, once the answer's id is known;
 * - else, once the backend has said which submission this is, to that answer if the submission's record
 *   now names one (it can start while the connection is down);
 * - else to the same submission, with the same key, which the backend treats as the same submission
 *   and follows again from `accepted`. No answer event has been seen at that point, so none repeats.
 */
export function followTurn(
  client: ApiClient,
  initial: LiveTurn,
  submission: StreamTarget | null,
  onChange: (turn: LiveTurn) => void,
): TurnHandle {
  let turn = initial;
  let stopping: Promise<void> | null = null;

  const update = (next: LiveTurn) => {
    if (next === turn) return;
    turn = next;
    onChange(turn);
  };

  async function target(): Promise<StreamTarget> {
    if (turn.generationId !== null) return generationTarget(turn.generationId);
    if (turn.requestId !== null) {
      update(applyRequest(turn, await fetchTurnRequest(client, turn.requestId)));
      if (turn.generationId !== null) return generationTarget(turn.generationId);
    }
    if (submission === null) {
      throw new ApiError("A turn followed without its submission has no answer to follow", {
        kind: "invalid_response",
        retryable: false,
      });
    }
    return submission;
  }

  async function cancel(): Promise<void> {
    if (turn.generationId === null && turn.requestId !== null) {
      update(applyRequest(turn, await fetchTurnRequest(client, turn.requestId)));
    }
    if (isFinished(turn.phase)) return;
    if (turn.generationId !== null) {
      await cancelGeneration(client, turn.generationId);
      return;
    }
    if (turn.requestId === null) return;
    try {
      await withdrawTurnRequest(client, turn.requestId);
    } catch (error) {
      // It started between the look and the withdrawal: stop its answer instead.
      if (!(error instanceof ApiError) || error.code !== "turn_already_started") throw error;
      update(applyRequest(turn, await fetchTurnRequest(client, turn.requestId)));
      if (turn.generationId !== null) await cancelGeneration(client, turn.generationId);
    }
  }

  function stopOnce(): Promise<void> {
    stopping ??= cancel()
      .catch((error: unknown) => {
        // Not stopped: the student may ask again.
        if (!isFinished(turn.phase)) update({ ...turn, stopRequested: false });
        throw error;
      })
      .finally(() => {
        stopping = null;
      });
    return stopping;
  }

  const stream: EventStream = client.turnStream({
    target,
    isTerminal: (event) => TERMINAL_KINDS.has(event.event),
    onEvent: ({ event, data }) => {
      const read = readTurnEvent(event, data);
      if (read === "unknown") {
        log.info("Ignored an unknown turn event: {event}", { event });
        return;
      }
      if (read === "invalid") {
        log.warn("A turn event was not in the expected shape: {event}", { event });
        return;
      }
      const waitedToStop = turn.stopRequested && turn.requestId === null;
      update(applyTurnEvent(turn, read));
      // A stop asked for before the backend named the turn is carried out as soon as it has.
      if (waitedToStop && turn.requestId !== null) {
        stopOnce().catch((error: unknown) => {
          log.warn("A stop asked for while submitting could not be carried out: {error}", {
            error,
          });
        });
      }
    },
    onStatus: (status, error) => {
      if (status === "closed" && error !== null && !isFinished(turn.phase)) {
        update({
          ...turn,
          connection: status,
          phase: "failed",
          failure: { code: error.code, details: error.details, error },
        });
        return;
      }
      update({ ...turn, connection: status });
    },
  });

  return {
    stop: () => {
      if (isFinished(turn.phase)) return Promise.resolve();
      update({ ...turn, stopRequested: true });
      // Before the backend has said which turn this is, there is nothing to name yet: the stop is
      // carried out the moment it does (`onEvent`).
      if (turn.requestId === null && turn.generationId === null) return Promise.resolve();
      return stopOnce();
    },
    reworded: (content) => {
      if (!isFinished(turn.phase) && content !== turn.content) update({ ...turn, content });
    },
    close: () => stream.close(),
  };
}
