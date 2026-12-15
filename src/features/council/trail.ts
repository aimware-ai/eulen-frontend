import type { ApiClient } from "../../lib/api";
import { z } from "../../lib/api/zod";
import { inlineDiagramSchema } from "../conversation/api";
import {
  applyReset,
  applyStep,
  emptyTrail,
  fromSnapshot as sharedFromSnapshot,
  stepsOf as sharedStepsOf,
  type TrailState as SharedTrailState,
} from "../run-trail/reducer";
import { councilSessionSchema, councilTrailPath, sessionPath } from "./api";

/**
 * A Council session's activity trail, as `eulen-backend` serves it (D40): the deliberation in the
 * student's terms, each step with a position (`seq`) that only rises. The steps arrive on the session's
 * own stream (`council_trail`, `council_trail_reset`) and are kept, so a page opened later reads the same
 * steps (`GET /v1/council/sessions/{id}/trail`) and picks the stream up after them (20-chat.md §21). Its
 * owner's alone. The order, the dedupe and the rewind are Deep research's (`features/run-trail`).
 *
 * A step names a perspective by its label and carries at most one sentence the backend chose to show:
 * never a prompt, a role instruction or a model's reasoning (CLAUDE.md §6 item 1).
 */

/** The perspectives the client has words for; another label is shown by its place alone. */
export type PerspectiveLabel = "precision" | "lateral" | "practical" | "skeptic";

const LABELS: ReadonlySet<string> = new Set(["precision", "lateral", "practical", "skeptic"]);

function isLabel(label: string): label is PerspectiveLabel {
  return LABELS.has(label);
}

interface StepBase {
  /** Stable for the step. */
  id: string;
  /** Its position in the session's trail: unique, one higher than every step or reset before it. */
  seq: number;
}

export type CouncilStep =
  | (StepBase & {
      kind: "convened";
      perspectives: readonly { id: string; label: PerspectiveLabel | null }[];
    })
  /** One perspective formed its view: its conclusion in one sentence, or null where withheld. */
  | (StepBase & { kind: "take"; perspectiveId: string; conclusion: string | null })
  /** One perspective reviewed the others: its note in one sentence, or null where withheld. */
  | (StepBase & { kind: "review"; perspectiveId: string; note: string | null })
  | (StepBase & { kind: "writing" });

const base = z.object({ id: z.string(), seq: z.number().int(), kind: z.string() });

/** Each known kind's own fields. Unknown fields are dropped; the kinds may grow. */
const kinds = {
  convened: z.object({
    perspectives: z.array(z.object({ id: z.string(), label: z.string().nullable().default(null) })),
  }),
  take: z.object({
    perspective_id: z.string(),
    conclusion: z.string().nullable().default(null),
  }),
  review: z.object({
    perspective_id: z.string(),
    note: z.string().nullable().default(null),
  }),
  writing: z.object({}),
} as const;

type KnownKind = keyof typeof kinds;

function isKnownKind(kind: string): kind is KnownKind {
  return Object.hasOwn(kinds, kind);
}

/** A sentence that says something, or null: an empty one is as good as withheld. */
function sentence(text: string | null): string | null {
  return text === null || text.trim() === "" ? null : text.trim();
}

/**
 * One step as the backend gives it: the step, a null step for a kind this client does not know (its
 * position still counts), or null for data not in a step's shape at all.
 */
export function readStep(payload: unknown): { seq: number; step: CouncilStep | null } | null {
  const head = base.safeParse(payload);
  if (!head.success) return null;
  const { id, seq, kind } = head.data;
  if (!isKnownKind(kind)) return { seq, step: null };
  switch (kind) {
    case "convened": {
      const own = kinds.convened.safeParse(payload);
      if (!own.success) return { seq, step: null };
      const perspectives = own.data.perspectives.map((each) => ({
        id: each.id,
        label: each.label !== null && isLabel(each.label) ? each.label : null,
      }));
      return { seq, step: { id, seq, kind, perspectives } };
    }
    case "take": {
      const own = kinds.take.safeParse(payload);
      return {
        seq,
        step: own.success
          ? {
              id,
              seq,
              kind,
              perspectiveId: own.data.perspective_id,
              conclusion: sentence(own.data.conclusion),
            }
          : null,
      };
    }
    case "review": {
      const own = kinds.review.safeParse(payload);
      return {
        seq,
        step: own.success
          ? { id, seq, kind, perspectiveId: own.data.perspective_id, note: sentence(own.data.note) }
          : null,
      };
    }
    case "writing":
      return { seq, step: { id, seq, kind } };
    default:
      return { seq, step: null };
  }
}

/** The trail so far, in order, and the position it accounts for. */
const trailResponseSchema = z.object({
  session_id: z.uuid(),
  status: z.string(),
  items: z.array(z.unknown()),
  last_seq: z.number().int().nonnegative(),
});

export interface TrailSnapshot {
  sessionId: string;
  status: string;
  steps: CouncilStep[];
  lastSeq: number;
}

/** The steps of a read, in position order, without the kinds this client does not know. */
export function stepsOf(items: readonly unknown[]): CouncilStep[] {
  return sharedStepsOf(readStep, items, "council");
}

/** Reads a session's trail so far. Its student's alone: anyone else gets `404 not_found`. */
export async function fetchTrail(
  client: ApiClient,
  sessionId: string,
  signal?: AbortSignal,
): Promise<TrailSnapshot> {
  const read = await client.request({
    method: "GET",
    path: councilTrailPath(sessionId),
    schema: trailResponseSchema,
    ...(signal === undefined ? {} : { signal }),
  });
  return {
    sessionId: read.session_id,
    status: read.status,
    steps: stepsOf(read.items),
    lastSeq: read.last_seq,
  };
}

/** `CouncilTakeResponse`: one perspective's take or review, or the answer. */
const takeSchema = z.object({
  stage: z.string(),
  position: z.number().int().nonnegative(),
  /** The perspective's label, or null. */
  agent_role: z.string().nullable(),
  content: z.string(),
  diagrams: z.array(inlineDiagramSchema).default([]),
});
export type CouncilTake = z.output<typeof takeSchema>;

const councilDetailSchema = councilSessionSchema.extend({
  takes: z.array(takeSchema).default([]),
});
export type CouncilDetail = z.output<typeof councilDetailSchema>;

/** Reads a session whole, its takes and reviews with it. Its student's alone. */
export function fetchCouncil(
  client: ApiClient,
  sessionId: string,
  signal?: AbortSignal,
): Promise<CouncilDetail> {
  return client.request({
    method: "GET",
    path: sessionPath(sessionId),
    schema: councilDetailSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

// --------------------------------------------------------------------------- the reducer ---

export type TrailState = SharedTrailState<CouncilStep>;

export const EMPTY_TRAIL: TrailState = emptyTrail<CouncilStep>();

export function fromSnapshot(snapshot: Pick<TrailSnapshot, "steps" | "lastSeq">): TrailState {
  return sharedFromSnapshot(snapshot);
}

/** One `council_trail` event's data. */
export function applyStepEvent(state: TrailState, payload: unknown): TrailState {
  return applyStep(readStep, state, payload, "council");
}

/** One `council_trail_reset` event's data: a resumed session is redoing what came after `after_seq`. */
export function applyResetEvent(state: TrailState, payload: unknown): TrailState {
  return applyReset(state, payload, "council");
}

// ------------------------------------------------------------------------------- the view ---

/** Where the deliberation is, as the student reads it. */
export type CouncilPhase = "starting" | "forming" | "reviewing" | "writing";

export interface TrailPerspective {
  id: string;
  /** The label the client has words for, or null: shown by its place then. */
  label: PerspectiveLabel | null;
  /** Its place among the perspectives, from 1. */
  position: number;
  /** It formed its view. */
  formed: boolean;
  /** Its view in one sentence, or null (not formed yet, or withheld). */
  conclusion: string | null;
  /** It reviewed the others. */
  reviewed: boolean;
  /** Its review in one sentence, or null. */
  note: string | null;
}

export interface CouncilTrailView {
  phase: CouncilPhase;
  perspectives: readonly TrailPerspective[];
  /** Views formed so far. */
  formed: number;
  /** Reviews written so far. */
  reviewed: number;
  /**
   * Steps of real progress taken: the convening, each view, each review and the writing. Only ever
   * rises within a session's life (a reset is handled by the card's peak), so the working light laps
   * on it alone (D8).
   */
  milestones: number;
}

/**
 * The trail as the student reads it: one row per perspective, in the order they were convened, each
 * with its view's sentence and, later, its review's. Perspectives work at once, so their steps
 * interleave in time; grouping by perspective keeps parallel work calm to read (T1).
 */
export function trailView(steps: readonly CouncilStep[]): CouncilTrailView {
  const byId = new Map<string, TrailPerspective>();
  const order: string[] = [];
  let writing = false;
  let convened = false;
  const perspective = (id: string): TrailPerspective => {
    const found = byId.get(id);
    if (found !== undefined) return found;
    // A perspective no convening named (a step from a session that convened differently): its place.
    const made: TrailPerspective = {
      id,
      label: null,
      position: order.length + 1,
      formed: false,
      conclusion: null,
      reviewed: false,
      note: null,
    };
    byId.set(id, made);
    order.push(id);
    return made;
  };
  for (const step of steps) {
    switch (step.kind) {
      case "convened":
        convened = true;
        for (const each of step.perspectives) {
          const known = perspective(each.id);
          byId.set(each.id, { ...known, label: each.label ?? known.label });
        }
        break;
      case "take":
        byId.set(step.perspectiveId, {
          ...perspective(step.perspectiveId),
          formed: true,
          conclusion: step.conclusion,
        });
        break;
      case "review":
        byId.set(step.perspectiveId, {
          ...perspective(step.perspectiveId),
          reviewed: true,
          note: step.note,
        });
        break;
      case "writing":
        writing = true;
        break;
    }
  }
  const perspectives = order.map((id) => byId.get(id)).filter((each) => each !== undefined);
  const formed = perspectives.filter((each) => each.formed).length;
  const reviewed = perspectives.filter((each) => each.reviewed).length;
  let phase: CouncilPhase;
  if (writing) phase = "writing";
  // Every convened view formed: review is what follows. Without the convening, how many views there
  // are is not known, so it is not inferred.
  else if (reviewed > 0 || (convened && formed === perspectives.length)) phase = "reviewing";
  else if (convened || perspectives.length > 0) phase = "forming";
  else phase = "starting";
  return {
    phase,
    perspectives,
    formed,
    reviewed,
    milestones: (convened ? 1 : 0) + formed + reviewed + (writing ? 1 : 0),
  };
}

/** The cache of a session's trail read, for its stored answer (20-chat.md §21). */
export function trailKey(sessionId: string) {
  return ["council", "trail", sessionId] as const;
}

/** The cache of a session's whole read: its question and its perspectives' full takes. */
export function detailKey(sessionId: string) {
  return ["council", "detail", sessionId] as const;
}
