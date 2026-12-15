import { describe, expect, it } from "vitest";
import {
  applyResetEvent,
  applyStepEvent,
  type CouncilStep,
  EMPTY_TRAIL,
  fromSnapshot,
  readStep,
  stepsOf,
  trailView,
} from "./trail";

const convened = {
  id: "s1",
  seq: 1,
  kind: "convened",
  perspectives: [
    { id: "p1", label: "precision" },
    { id: "p2", label: "lateral" },
    { id: "p3", label: "practical" },
    { id: "p4", label: "skeptic" },
  ],
};
const take = (seq: number, perspective: string, conclusion: string | null) => ({
  id: `t${seq}`,
  seq,
  kind: "take",
  perspective_id: perspective,
  conclusion,
});
const review = (seq: number, perspective: string, note: string | null) => ({
  id: `r${seq}`,
  seq,
  kind: "review",
  perspective_id: perspective,
  note,
});

function stepsFrom(...payloads: unknown[]): CouncilStep[] {
  return payloads.map((payload) => {
    const step = readStep(payload)?.step;
    if (step === null || step === undefined) throw new Error("not a step");
    return step;
  });
}

describe("Council's trail steps", () => {
  it("reads each known kind, keeping only labels it has words for", () => {
    expect(readStep({ ...convened, perspectives: [{ id: "p1", label: "oracle" }] })).toEqual({
      seq: 1,
      step: { id: "s1", seq: 1, kind: "convened", perspectives: [{ id: "p1", label: null }] },
    });
    expect(readStep(take(2, "p1", "  It holds.  "))?.step).toMatchObject({
      kind: "take",
      perspectiveId: "p1",
      conclusion: "It holds.",
    });
    expect(readStep(review(3, "p1", ""))?.step).toMatchObject({ kind: "review", note: null });
    expect(readStep({ id: "w", seq: 4, kind: "writing", extra: true })?.step).toEqual({
      id: "w",
      seq: 4,
      kind: "writing",
    });
  });

  it("keeps an unknown kind's position, and refuses data not in a step's shape", () => {
    expect(readStep({ id: "x", seq: 5, kind: "tea_break" })).toEqual({ seq: 5, step: null });
    expect(readStep({ id: "x", seq: 6, kind: "take" })).toEqual({ seq: 6, step: null });
    expect(readStep({ kind: "take" })).toBeNull();
    expect(stepsOf([take(3, "p1", null), convened, { nonsense: true }]).map((s) => s.seq)).toEqual([
      1, 3,
    ]);
  });

  it("applies only the next position, marks a gap stale, and ignores a replay", () => {
    let state = applyStepEvent(EMPTY_TRAIL, convened);
    state = applyStepEvent(state, convened);
    expect(state.steps).toHaveLength(1);
    state = applyStepEvent(state, take(3, "p1", "A"));
    expect(state.stale).toBe(true);
    expect(state.cursor).toBe(1);
    const read = fromSnapshot({ steps: stepsFrom(convened, take(2, "p1", "A")), lastSeq: 3 });
    expect(read).toMatchObject({ cursor: 3, stale: false });
    expect(applyStepEvent(read, take(3, "p2", "B"))).toBe(read);
  });

  it("drops what a resumed session redoes", () => {
    let state = fromSnapshot({ steps: stepsFrom(convened, take(2, "p1", "A")), lastSeq: 2 });
    state = applyResetEvent(state, { seq: 3, after_seq: 1 });
    expect(state.steps.map((step) => step.seq)).toEqual([1]);
    expect(state.cursor).toBe(3);
    state = applyStepEvent(state, take(4, "p1", "A again"));
    expect(trailView(state.steps).perspectives[0]?.conclusion).toBe("A again");
  });
});

describe("Council's trail as the student reads it", () => {
  it("starts with no perspectives", () => {
    expect(trailView([])).toEqual({
      phase: "starting",
      perspectives: [],
      formed: 0,
      reviewed: 0,
      milestones: 0,
    });
  });

  it("forms views one by one, in the order convened", () => {
    const view = trailView(
      stepsFrom(convened, take(2, "p3", "Practically, yes."), take(3, "p1", null)),
    );
    expect(view.phase).toBe("forming");
    expect(view.perspectives.map((each) => [each.label, each.formed, each.conclusion])).toEqual([
      ["precision", true, null],
      ["lateral", false, null],
      ["practical", true, "Practically, yes."],
      ["skeptic", false, null],
    ]);
    expect(view.formed).toBe(2);
    expect(view.milestones).toBe(3);
  });

  it("moves to review once every view is formed, attaches each note, then writes", () => {
    const formed = [
      convened,
      take(2, "p1", "A"),
      take(3, "p2", "B"),
      take(4, "p3", "C"),
      take(5, "p4", "D"),
    ];
    expect(trailView(stepsFrom(...formed)).phase).toBe("reviewing");
    const reviewed = trailView(stepsFrom(...formed, review(6, "p4", "B overreaches.")));
    expect(reviewed.perspectives[3]).toMatchObject({ reviewed: true, note: "B overreaches." });
    expect(reviewed.reviewed).toBe(1);
    const writing = trailView(
      stepsFrom(...formed, review(6, "p4", null), { id: "w", seq: 7, kind: "writing" }),
    );
    expect(writing.phase).toBe("writing");
    expect(writing.milestones).toBe(7);
  });

  it("places a view no convening named by its order, without a label", () => {
    const view = trailView(stepsFrom(take(1, "px", "Alone.")));
    expect(view.perspectives).toEqual([
      {
        id: "px",
        label: null,
        position: 1,
        formed: true,
        conclusion: "Alone.",
        reviewed: false,
        note: null,
      },
    ]);
    expect(view.phase).toBe("forming");
  });
});
