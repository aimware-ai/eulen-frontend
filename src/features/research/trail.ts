import type { ApiClient } from "../../lib/api";
import { logger } from "../../lib/log/log";
import { z } from "../../lib/api/zod";
import { researchRunSchema, type ResearchRun } from "./api";

/**
 * A Deep research run's activity trail, as `eulen-backend` serves it (PR #195, `eulen/agent/trail.py`):
 * the steps of the run's work in the student's terms, each with a position (`seq`) that only rises.
 * They arrive on the run's own stream (`research_trail`, `research_trail_reset`) and are kept, so a page
 * opened later reads the same steps (`GET /v1/deep-research/{id}/trail`) and picks the stream up after
 * them (20-chat.md §20). Its owner's alone: anyone else reads `404`.
 *
 * Everything here is pure, so the order, the dedupe, the rewind and the resume protocol are tested
 * without a stream (`trail.test.ts`).
 */

const log = logger("research", "trail");

/** Where a sub-question stands once a task that served it ended (`SubQuestionState`), or `other`. */
export type NoteState = "supported" | "open" | "unresolved" | "other";

interface StepBase {
  /** Stable for the step. */
  id: string;
  /** Its position in the run's trail: unique, one higher than every step or reset before it. */
  seq: number;
  round: number;
  /** The sub-question it served (`"1"`, `"2"`, … in plan order), or null for the question as a whole. */
  subQuestionId: string | null;
}

export type TrailStep =
  | (StepBase & { kind: "plan"; subQuestions: readonly { id: string; text: string }[] })
  | (StepBase & { kind: "searching"; query: string })
  | (StepBase & { kind: "source"; title: string })
  | (StepBase & {
      kind: "note";
      text: string | null;
      state: NoteState | null;
      /**
       * Where other sub-questions stand after this look, by id: a look at the question as a whole can
       * settle several (`states`, optional; announced with PR #195's review).
       */
      states: Readonly<Record<string, NoteState>>;
    })
  | (StepBase & { kind: "writing" });

const base = z.object({
  id: z.string(),
  seq: z.number().int(),
  round: z.number().int(),
  kind: z.string(),
  sub_question_id: z.string().nullable().default(null),
});

const KNOWN_STATES: ReadonlySet<string> = new Set(["supported", "open", "unresolved"]);

/** Each known kind's own fields. Unknown fields are dropped; the kinds and states may grow. */
function isNoteState(state: string): state is NoteState {
  return KNOWN_STATES.has(state);
}

/** A state as the backend names it; one this client does not know is kept as `other`. */
const noteState = z
  .string()
  .transform((state): NoteState => (isNoteState(state) ? state : "other"));

const kinds = {
  plan: z.object({
    sub_questions: z.array(z.object({ id: z.string(), text: z.string() })),
  }),
  searching: z.object({ query: z.string() }),
  source: z.object({ title: z.string() }),
  note: z.object({
    text: z.string().nullable().default(null),
    // A state this client does not know is still the end of a task's look: kept as `other`.
    state: noteState.nullable().default(null),
    states: z
      .record(z.string(), z.unknown())
      .nullable()
      .default(null)
      .transform((all) => {
        const known: Record<string, NoteState> = {};
        for (const [id, state] of Object.entries(all ?? {})) {
          const read = noteState.safeParse(state);
          if (read.success) known[id] = read.data;
        }
        return known;
      }),
  }),
  writing: z.object({}),
} as const;

type KnownKind = keyof typeof kinds;

function isKnownKind(kind: string): kind is KnownKind {
  return Object.hasOwn(kinds, kind);
}

/**
 * One step as the backend gives it: the step, `"unknown"` for a kind this client does not know (its
 * position still counts, so the resume protocol stays exact), or `null` for data not in a step's
 * shape at all.
 */
export function readStep(payload: unknown): { seq: number; step: TrailStep | null } | null {
  const head = base.safeParse(payload);
  if (!head.success) return null;
  const { id, seq, round, kind, sub_question_id: subQuestionId } = head.data;
  if (!isKnownKind(kind)) return { seq, step: null };
  const common = { id, seq, round, subQuestionId };
  switch (kind) {
    case "plan": {
      const own = kinds.plan.safeParse(payload);
      if (!own.success) return { seq, step: null };
      return { seq, step: { ...common, kind, subQuestions: own.data.sub_questions } };
    }
    case "searching": {
      const own = kinds.searching.safeParse(payload);
      return { seq, step: own.success ? { ...common, kind, query: own.data.query } : null };
    }
    case "source": {
      const own = kinds.source.safeParse(payload);
      return { seq, step: own.success ? { ...common, kind, title: own.data.title } : null };
    }
    case "note": {
      const own = kinds.note.safeParse(payload);
      return {
        seq,
        step: own.success
          ? { ...common, kind, text: own.data.text, state: own.data.state, states: own.data.states }
          : null,
      };
    }
    case "writing":
      return { seq, step: { ...common, kind } };
    default:
      return { seq, step: null };
  }
}

/** `research_trail_reset`: drop every step after `after_seq`. */
const resetSchema = z.object({ seq: z.number().int(), after_seq: z.number().int() });

/** `DeepResearchTrailResponse`: the trail so far, in order, and the position it accounts for. */
const trailResponseSchema = z.object({
  run_id: z.uuid(),
  status: z.string(),
  items: z.array(z.unknown()),
  last_seq: z.number().int().nonnegative(),
});

export interface TrailSnapshot {
  runId: string;
  status: string;
  steps: TrailStep[];
  lastSeq: number;
}

/** Reads a run's trail so far. Its student's alone: anyone else gets `404 not_found`. */
export async function fetchTrail(
  client: ApiClient,
  runId: string,
  signal?: AbortSignal,
): Promise<TrailSnapshot> {
  const read = await client.request({
    method: "GET",
    path: `/v1/deep-research/${encodeURIComponent(runId)}/trail`,
    schema: trailResponseSchema,
    ...(signal === undefined ? {} : { signal }),
  });
  return {
    runId: read.run_id,
    status: read.status,
    steps: stepsOf(read.items),
    lastSeq: read.last_seq,
  };
}

/** Reads a run: its question and how it stands. Its student's alone. */
export function fetchResearchRun(
  client: ApiClient,
  runId: string,
  signal?: AbortSignal,
): Promise<ResearchRun> {
  return client.request({
    method: "GET",
    path: `/v1/deep-research/${encodeURIComponent(runId)}`,
    schema: researchRunSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

/** The steps of a read, in position order, without the kinds this client does not know. */
export function stepsOf(items: readonly unknown[]): TrailStep[] {
  const steps: TrailStep[] = [];
  for (const item of items) {
    const read = readStep(item);
    if (read === null) {
      log.warn("A step of a research trail was not in the expected shape");
      continue;
    }
    if (read.step !== null) steps.push(read.step);
  }
  return steps.toSorted((a, b) => a.seq - b.seq);
}

// --------------------------------------------------------------------------- the reducer ---

/**
 * The trail held for one run: its steps in position order, and the position everything held accounts
 * for. Positions are contiguous across steps and resets (eulen-backend #195,
 * `DeepResearchTrailResponse`), so only the event at the next position is applied: one at or below
 * `cursor` the client already has (in a read, or seen on this stream), or is a late copy from an
 * executor that has since lost the run, and is ignored, so a replayed reset never drops what replaced
 * what it dropped; one past the next position means a step was never published, and the trail is
 * `stale` until it is read again (`fromSnapshot`).
 */
export interface TrailState {
  steps: readonly TrailStep[];
  cursor: number;
  /** A position was skipped: read the trail again, and apply nothing until then. */
  stale: boolean;
}

export const EMPTY_TRAIL: TrailState = { steps: [], cursor: 0, stale: false };

/** The trail from a read: what the stream then replays up to `lastSeq` is ignored. */
export function fromSnapshot(snapshot: Pick<TrailSnapshot, "steps" | "lastSeq">): TrailState {
  const last = snapshot.steps.at(-1)?.seq ?? 0;
  return { steps: snapshot.steps, cursor: Math.max(snapshot.lastSeq, last), stale: false };
}

/** Whether an event at `seq` is the next to apply; marks the trail stale when one was skipped. */
function next(state: TrailState, seq: number): "apply" | "ignore" | "gap" {
  if (state.stale || seq <= state.cursor) return "ignore";
  return seq === state.cursor + 1 ? "apply" : "gap";
}

/** One `research_trail` event's data. */
export function applyStepEvent(state: TrailState, payload: unknown): TrailState {
  const read = readStep(payload);
  if (read === null) {
    log.warn("A research trail step was not in the expected shape");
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

/** One `research_trail_reset` event's data: a resumed run is redoing what came after `after_seq`. */
export function applyResetEvent(state: TrailState, payload: unknown): TrailState {
  const read = resetSchema.safeParse(payload);
  if (!read.success) {
    log.warn("A research trail reset was not in the expected shape");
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

// ------------------------------------------------------------------------------- the view ---

/** Where one sub-question stands now, from the last step that served it. */
export type QuestionState = "waiting" | "working" | NoteState | "settled";

export interface TrailQuestion {
  /** The sub-question's id, or null for the question as a whole. */
  id: string | null;
  /** The plan's words for it, or null where no plan named it (the question as a whole). */
  text: string | null;
  state: QuestionState;
  /** The search it is making now, while it works; null otherwise. */
  query: string | null;
  /** The titles of the sources read for it, in the order they were read. */
  sources: readonly string[];
  /** The sentence its last look ended with, or null (the client's own words then). */
  note: string | null;
}

export interface TrailView {
  /** The run set sub-questions (a plan step arrived). */
  planned: boolean;
  /** Grouped by sub-question: planned ones in plan order, then any other, as each first appeared. */
  questions: readonly TrailQuestion[];
  /** The report is being written. */
  writing: boolean;
  /** Sources read in all. */
  sources: number;
  /**
   * Steps of real progress taken: each plan, each look's end and the writing. Only ever rises (a part
   * searching again does not lower it), so the working light laps on it alone (D8).
   */
  milestones: number;
}

/**
 * The trail grouped by sub-question, which is how the student reads it: never a log of every query,
 * but each sub-question with where it stands, the search it is making now, the sources read for it,
 * and how its last look ended. Tasks run at once, so their steps interleave in time; grouping is
 * what keeps parallel work calm to read.
 */
/** A group's key: its sub-question's id, or "" for the question as a whole. */
function key(id: string | null): string {
  return id ?? "";
}

export function trailView(steps: readonly TrailStep[]): TrailView {
  const byId = new Map<string, TrailQuestion>();
  const order: string[] = [];
  let planned = false;
  let writing = false;
  let sources = 0;
  const group = (id: string | null): TrailQuestion => {
    const found = byId.get(key(id));
    if (found !== undefined) return found;
    const made: TrailQuestion = {
      id,
      text: null,
      state: "waiting",
      query: null,
      sources: [],
      note: null,
    };
    byId.set(key(id), made);
    order.push(key(id));
    return made;
  };
  const update = (id: string | null, change: Partial<TrailQuestion>) => {
    byId.set(key(id), { ...group(id), ...change });
  };

  for (const step of steps) {
    switch (step.kind) {
      case "plan":
        planned = true;
        for (const question of step.subQuestions) {
          const known = byId.get(question.id);
          if (known === undefined) update(question.id, { text: question.text });
        }
        break;
      case "searching":
        update(step.subQuestionId, { state: "working", query: step.query });
        break;
      case "source": {
        sources += 1;
        const current = group(step.subQuestionId);
        update(step.subQuestionId, {
          sources: [...current.sources, step.title],
          state: current.state === "waiting" ? "working" : current.state,
        });
        break;
      }
      case "note":
        update(step.subQuestionId, {
          state: step.state ?? "settled",
          query: null,
          note: step.text,
        });
        // Where every listed part stands once this round is counted: a look at the question as a
        // whole can move any of them, and nothing else would say so (#195, `NoteStep.states`).
        for (const [id, state] of Object.entries(step.states)) {
          if (id === step.subQuestionId || !byId.has(id)) continue;
          update(id, { state, query: null });
        }
        break;
      case "writing":
        writing = true;
        break;
    }
  }
  const questions = order.map((id) => byId.get(id)).filter((each) => each !== undefined);
  const milestones = steps.filter(
    (step) => step.kind === "plan" || step.kind === "note" || step.kind === "writing",
  ).length;
  return { planned, questions, writing, sources, milestones };
}

/** The cache of a run's trail read, for its stored report (20-chat.md §20). */
export function trailKey(runId: string) {
  return ["research", "trail", runId] as const;
}

/** The cache of a run's own read, for its stored report's heading. */
export function runKey(runId: string) {
  return ["research", "run", runId] as const;
}
