import { logger } from "../../lib/log/log";
import { z } from "../../lib/api/zod";

/**
 * The activity trail of a long job, as `eulen-backend` keeps one for Deep research (#195) and for
 * Council (D40): steps in the student's terms, each with a position (`seq`) that only rises, contiguous
 * across steps and resets. Each job reads its own steps (`readStep`); the order, the dedupe and the
 * rewind are this module's, the same for both, so they are tested once without a stream.
 *
 * Only the event at the next position is applied: one at or below `cursor` the client already has (in a
 * read, or seen on this stream), or is a late copy from an executor that has since lost the job, and is
 * ignored, so a replayed reset never drops what replaced what it dropped; one past the next position
 * means a step was never published, and the trail is `stale` until it is read again (`fromSnapshot`).
 */

const log = logger("trail");

/** What every step has: an id stable for the step, and its position in the job's trail. */
export interface PositionedStep {
  id: string;
  seq: number;
}

export interface TrailState<Step extends PositionedStep> {
  steps: readonly Step[];
  /** The position everything held accounts for. */
  cursor: number;
  /** A position was skipped: read the trail again, and apply nothing until then. */
  stale: boolean;
}

/**
 * One step as the backend gives it: the step, `null` for a kind this client does not know (its position
 * still counts, so the resume protocol stays exact); or, for the whole read, `null` for data not in a
 * step's shape at all.
 */
export type StepReader<Step extends PositionedStep> = (
  payload: unknown,
) => { seq: number; step: Step | null } | null;

export function emptyTrail<Step extends PositionedStep>(): TrailState<Step> {
  return { steps: [], cursor: 0, stale: false };
}

/** The trail from a read: what the stream then replays up to `lastSeq` is ignored. */
export function fromSnapshot<Step extends PositionedStep>(snapshot: {
  steps: readonly Step[];
  lastSeq: number;
}): TrailState<Step> {
  const last = snapshot.steps.at(-1)?.seq ?? 0;
  return { steps: snapshot.steps, cursor: Math.max(snapshot.lastSeq, last), stale: false };
}

/** The steps of a read, in position order, without the kinds this client does not know. */
export function stepsOf<Step extends PositionedStep>(
  readStep: StepReader<Step>,
  items: readonly unknown[],
  job: string,
): Step[] {
  const steps: Step[] = [];
  for (const item of items) {
    const read = readStep(item);
    if (read === null) {
      log.warn("A step of a {job} trail was not in the expected shape", { job });
      continue;
    }
    if (read.step !== null) steps.push(read.step);
  }
  return steps.toSorted((a, b) => a.seq - b.seq);
}

/** Whether an event at `seq` is the next to apply; marks the trail stale when one was skipped. */
function next(state: TrailState<PositionedStep>, seq: number): "apply" | "ignore" | "gap" {
  if (state.stale || seq <= state.cursor) return "ignore";
  return seq === state.cursor + 1 ? "apply" : "gap";
}

/** One step event's data. */
export function applyStep<Step extends PositionedStep>(
  readStep: StepReader<Step>,
  state: TrailState<Step>,
  payload: unknown,
  job: string,
): TrailState<Step> {
  const read = readStep(payload);
  if (read === null) {
    log.warn("A {job} trail step was not in the expected shape", { job });
    return state;
  }
  switch (next(state, read.seq)) {
    case "ignore":
      return state;
    case "gap":
      return { ...state, stale: true };
    default:
      return {
        steps: read.step === null ? state.steps : [...state.steps, read.step],
        cursor: read.seq,
        stale: false,
      };
  }
}

/** A reset event: a resumed job is redoing what came after `after_seq`. */
const resetSchema = z.object({ seq: z.number().int(), after_seq: z.number().int() });

/** One reset event's data: every step after `after_seq` is dropped. */
export function applyReset<Step extends PositionedStep>(
  state: TrailState<Step>,
  payload: unknown,
  job: string,
): TrailState<Step> {
  const read = resetSchema.safeParse(payload);
  if (!read.success) {
    log.warn("A {job} trail reset was not in the expected shape", { job });
    return state;
  }
  switch (next(state, read.data.seq)) {
    case "ignore":
      return state;
    case "gap":
      return { ...state, stale: true };
    default:
      return {
        steps: state.steps.filter((step) => step.seq <= read.data.after_seq),
        cursor: read.data.seq,
        stale: false,
      };
  }
}
