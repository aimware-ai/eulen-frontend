import { describe, expect, it } from "vitest";
import {
  applyResetEvent,
  applyStepEvent,
  EMPTY_TRAIL,
  fromSnapshot,
  readStep,
  stepsOf,
  type TrailState,
  trailView,
} from "./trail";

/** Steps as eulen-backend #195 sends them (`trail.py`, `DeepResearchTrailResponse.items`). */
let next = 0;
function step(seq: number, kind: string, fields: Record<string, unknown> = {}) {
  next += 1;
  return {
    id: `00000000-0000-4000-8000-${String(next).padStart(12, "0")}`,
    seq,
    round: 1,
    kind,
    sub_question_id: null,
    ...fields,
  };
}

const plan = (seq: number, ...texts: string[]) =>
  step(seq, "plan", {
    sub_questions: texts.map((text, index) => ({ id: String(index + 1), text })),
  });
const search = (seq: number, sub: string | null, query: string) =>
  step(seq, "searching", { sub_question_id: sub, query });
const source = (seq: number, sub: string | null, title: string) =>
  step(seq, "source", { sub_question_id: sub, title });
const note = (seq: number, sub: string | null, text: string | null, state: string | null) =>
  step(seq, "note", { sub_question_id: sub, text, state });

function apply(state: TrailState, events: readonly (readonly ["step" | "reset", unknown])[]) {
  return events.reduce(
    (held, [kind, data]) =>
      kind === "step" ? applyStepEvent(held, data) : applyResetEvent(held, data),
    state,
  );
}

const seqs = (state: TrailState) => state.steps.map((each) => each.seq);

describe("reading a step", () => {
  it("reads each kind's own fields and drops fields it does not know", () => {
    const read = readStep({ ...search(3, "1", "mitosis"), weight: 0.4 });
    expect(read).toEqual({
      seq: 3,
      step: expect.objectContaining({ kind: "searching", query: "mitosis", subQuestionId: "1" }),
    });
    expect(read?.step).not.toHaveProperty("weight");
  });

  it("keeps an unknown kind's position, and shows nothing for it", () => {
    expect(readStep(step(4, "verifying", { claim: "x" }))).toEqual({ seq: 4, step: null });
  });

  it("keeps a state it does not know as the end of a look", () => {
    expect(readStep(note(5, "1", null, "contested"))?.step).toMatchObject({ state: "other" });
  });

  it("reads a note's states map, keeping only states it can read", () => {
    const read = readStep({
      ...note(6, null, null, null),
      states: { "1": "supported", "2": 7, "3": "new_state" },
    });
    expect(read?.step).toMatchObject({ states: { "1": "supported", "3": "other" } });
  });

  it("refuses data that is not a step at all", () => {
    expect(readStep({ kind: "searching" })).toBeNull();
    expect(readStep("not json")).toBeNull();
  });

  it("orders a read's steps by position and leaves out unknown kinds", () => {
    const steps = stepsOf([search(3, "1", "b"), step(2, "future"), plan(1, "A")]);
    expect(steps.map((each) => each.seq)).toEqual([1, 3]);
  });
});

describe("the resume protocol", () => {
  it("ignores what the stream replays up to the read's last position, then applies the rest", () => {
    const snapshot = fromSnapshot({
      steps: stepsOf([plan(1, "A", "B"), search(2, "1", "a")]),
      lastSeq: 2,
    });
    const after = apply(snapshot, [
      ["step", plan(1, "A", "B")],
      ["step", search(2, "1", "a")],
      ["step", search(3, "2", "b")],
    ]);
    expect(seqs(after)).toEqual([1, 2, 3]);
  });

  it("treats the read's last position as covered even past its last step", () => {
    // `last_seq` may exceed the last item's position: a reset, or steps a resume dropped.
    const snapshot = fromSnapshot({ steps: stepsOf([plan(1, "A")]), lastSeq: 4 });
    const after = apply(snapshot, [
      ["step", search(2, "1", "dropped")],
      ["reset", { seq: 4, after_seq: 1 }],
      ["step", search(5, "1", "again")],
    ]);
    expect(seqs(after)).toEqual([1, 5]);
  });

  it("drops what a reset rewinds, and never applies the same reset twice", () => {
    const live = apply(EMPTY_TRAIL, [
      ["step", plan(1, "A")],
      ["step", search(2, "1", "first try")],
      ["step", source(3, "1", "Cell Biology")],
      ["reset", { seq: 4, after_seq: 1 }],
      ["step", search(5, "1", "second try")],
      // A replay of the reset, or a replaced executor's late step: both are behind the cursor.
      ["reset", { seq: 4, after_seq: 1 }],
      ["step", search(3, "1", "stale")],
    ]);
    expect(seqs(live)).toEqual([1, 5]);
    expect(live.cursor).toBe(5);
  });

  it("marks the trail stale when a position is skipped, and applies nothing until it is read again", () => {
    const live = apply(EMPTY_TRAIL, [
      ["step", plan(1, "A")],
      ["step", search(3, "1", "after a step never published")],
      ["step", search(4, "1", "still waiting for the read")],
    ]);
    expect(live).toMatchObject({ cursor: 1, stale: true });
    expect(seqs(live)).toEqual([1]);
    const reread = fromSnapshot({
      steps: stepsOf([plan(1, "A"), search(2, "1", "a"), search(3, "1", "b")]),
      lastSeq: 3,
    });
    expect(seqs(apply(reread, [["step", search(4, "1", "c")]]))).toEqual([1, 2, 3, 4]);
  });

  it("moves past an unknown kind without showing it", () => {
    const live = apply(EMPTY_TRAIL, [
      ["step", step(1, "future")],
      ["step", step(1, "future")],
    ]);
    expect(live).toEqual({ steps: [], cursor: 1, stale: false });
  });

  it("ignores a reset or step not in its shape", () => {
    const live = apply(EMPTY_TRAIL, [
      ["reset", { after_seq: 1 }],
      ["step", { seq: "x" }],
    ]);
    expect(live).toBe(EMPTY_TRAIL);
  });
});

describe("the view", () => {
  it("groups by sub-question in plan order, with the latest search and each look's end", () => {
    const view = trailView(
      stepsOf([
        plan(1, "What mitosis separates", "How the nuclei form"),
        search(2, "2", "nuclear envelope reform"),
        search(3, "1", "chromosome separation"),
        source(4, "1", "Introduction to Cell Biology"),
        search(5, "1", "anaphase"),
        note(6, "2", null, "open"),
      ]),
    );
    expect(view.planned).toBe(true);
    expect(view.questions).toEqual([
      {
        id: "1",
        text: "What mitosis separates",
        state: "working",
        query: "anaphase",
        sources: ["Introduction to Cell Biology"],
        note: null,
      },
      {
        id: "2",
        text: "How the nuclei form",
        state: "open",
        query: null,
        sources: [],
        note: null,
      },
    ]);
    expect(view.sources).toBe(1);
    expect(view.milestones).toBe(2);
  });

  it("adds the parts a later plan adds, after the first, and takes a part up again", () => {
    const view = trailView(
      stepsOf([
        plan(1, "A"),
        note(2, "1", null, "open"),
        { ...plan(3, "B"), sub_questions: [{ id: "2", text: "B" }], round: 2 },
        search(4, "1", "again"),
      ]),
    );
    expect(view.questions.map((each) => [each.id, each.state])).toEqual([
      ["1", "working"],
      ["2", "waiting"],
    ]);
  });

  it("shows an unplanned run as the question as a whole", () => {
    const view = trailView(
      stepsOf([search(1, null, "photosynthesis"), note(2, null, "It makes sugar.", null)]),
    );
    expect(view.planned).toBe(false);
    expect(view.questions).toEqual([
      expect.objectContaining({ id: null, text: null, state: "settled", note: "It makes sugar." }),
    ]);
  });

  it("keeps a whole-question look apart from the planned parts, and sets every part it lists", () => {
    const view = trailView(
      stepsOf([
        plan(1, "A", "B", "C"),
        search(2, "3", "c"),
        {
          ...note(3, null, null, null),
          states: { "1": "supported", "3": "unresolved", "9": "open" },
        },
      ]),
    );
    expect(view.questions.map((each) => [each.id, each.state])).toEqual([
      ["1", "supported"],
      ["2", "waiting"],
      // Every row the map names is set from it, a part still searched included (#195: one round's
      // notes are counted together).
      ["3", "unresolved"],
      [null, "settled"],
    ]);
  });

  it("knows when the report is being written", () => {
    expect(trailView(stepsOf([plan(1, "A"), step(2, "writing")])).writing).toBe(true);
    expect(trailView([]).milestones).toBe(0);
  });

  it("counts progress that only rises: a part searching again after its look does not lower it", () => {
    const before = trailView(
      stepsOf([plan(1, "A"), search(2, "1", "a"), note(3, "1", null, "open")]),
    );
    const again = trailView(
      stepsOf([plan(1, "A"), search(2, "1", "a"), note(3, "1", null, "open"), search(4, "1", "b")]),
    );
    expect(again.questions[0]?.state).toBe("working");
    expect(again.milestones).toBe(before.milestones);
  });
});
