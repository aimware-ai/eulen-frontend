/**
 * Builds a run's and a session's steps in the shape the backend streams them, so the app's own trail
 * code (features/research/trail.ts, features/council/trail.ts) reads a scenario exactly as it reads a
 * real run: a Deep Research run (eulen-backend #195), a Council session (#198).
 */

export interface ResearchPart {
  text: string;
  query: string;
  sources: readonly string[];
  note: string | null;
  state: "supported" | "open" | "unresolved";
}

function id(seq: number): string {
  return `00000000-0000-4000-8000-${String(seq).padStart(12, "0")}`;
}

/**
 * A run of one round: the plan, then the parts looked into side by side, as a run interleaves them,
 * each with its search, its sources and its note, then the writing.
 */
export function researchSteps(parts: readonly ResearchPart[]): unknown[] {
  const steps: unknown[] = [];
  let seq = 0;
  const push = (kind: string, sub: string | null, fields: Record<string, unknown> = {}) => {
    seq += 1;
    steps.push({ id: id(seq), seq, round: 1, kind, sub_question_id: sub, ...fields });
  };
  push("plan", null, {
    sub_questions: parts.map((part, index) => ({ id: String(index + 1), text: part.text })),
  });
  // Two parts at a time, as a run looks into them: a search each, their sources, then their notes.
  for (let start = 0; start < parts.length; start += 2) {
    const pair = parts.slice(start, start + 2).map((part, offset) => ({
      part,
      sub: String(start + offset + 1),
    }));
    for (const { part, sub } of pair) push("searching", sub, { query: part.query });
    for (const { part, sub } of pair) {
      for (const title of part.sources) push("source", sub, { title });
    }
    for (const { part, sub } of pair) push("note", sub, { text: part.note, state: part.state });
  }
  push("writing", null);
  return steps;
}

export type Perspective = "precision" | "lateral" | "practical" | "skeptic";

/** A session: convened with its four views, each view's conclusion, their reviews, the writing. */
export function councilSteps(
  takes: readonly { perspective: Perspective; conclusion: string }[],
  reviews: readonly { perspective: Perspective; note: string | null }[],
): unknown[] {
  const order: Perspective[] = ["precision", "lateral", "practical", "skeptic"];
  const of = (perspective: Perspective) => `p${order.indexOf(perspective) + 1}`;
  let seq = 1;
  const steps: unknown[] = [
    {
      id: "s1",
      seq: 1,
      kind: "convened",
      perspectives: order.map((label, index) => ({ id: `p${index + 1}`, label })),
    },
  ];
  for (const take of takes) {
    seq += 1;
    steps.push({
      id: `s${seq}`,
      seq,
      kind: "take",
      perspective_id: of(take.perspective),
      conclusion: take.conclusion,
    });
  }
  for (const review of reviews) {
    seq += 1;
    steps.push({
      id: `s${seq}`,
      seq,
      kind: "review",
      perspective_id: of(review.perspective),
      note: review.note,
    });
  }
  seq += 1;
  steps.push({ id: `s${seq}`, seq, kind: "writing" });
  return steps;
}
