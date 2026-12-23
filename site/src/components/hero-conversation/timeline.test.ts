import { describe, expect, it } from "vitest";
import type { Scenario } from "./scenario";
import { citationMarkers } from "./scenario";
import { frameAt, planOf, TIMING } from "./timeline";

/** Whether each value is at least the one before it. */
function rises(values: readonly number[]): boolean {
  return values.every((value, i) => i === 0 || value >= values[i - 1]!);
}

const chat: Scenario = {
  id: "chat",
  mode: "chat",
  question: "What is a p-value, really?",
  files: [{ name: "Lecture 7.pdf", size: 2_400_000 }],
  status: ["files", "sources"],
  answer: "A p-value is a probability [1]. It is not the chance you are wrong [2].",
  citations: [],
};

const research: Scenario = {
  id: "research",
  mode: "research",
  question: "How strong is the evidence?",
  steps: [
    { kind: "plan" },
    { kind: "searching" },
    { kind: "source" },
    { kind: "note" },
    { kind: "writing" },
  ],
  answer: "The evidence is limited [1].",
  citations: [],
};

describe("planOf and frameAt", () => {
  it("types the question character by character, then sends it and clears the composer", () => {
    const plan = planOf(chat);
    expect(frameAt(plan, 0).draft).toBe("");
    expect(frameAt(plan, plan.keys[4]!).draft).toBe(chat.question.slice(0, 5));
    expect(frameAt(plan, plan.typedAt).draft).toBe(chat.question);
    const sent = frameAt(plan, plan.sentAt);
    expect(sent.sent).toBe(true);
    expect(sent.draft).toBe("");
    expect(sent.upload).toBeNull();
  });

  it("uploads the attached file before typing", () => {
    const plan = planOf(chat);
    expect(frameAt(plan, plan.attachAt! - 1).upload).toBeNull();
    expect(frameAt(plan, plan.attachAt! + TIMING.attach / 2).upload).toBeCloseTo(0.5, 5);
    expect(frameAt(plan, plan.keys[0]!).upload).toBe(1);
    expect(plan.keys[0]!).toBeGreaterThan(plan.attachAt! + TIMING.attach);
  });

  it("says each status in turn, then streams the answer at word ends only", () => {
    const plan = planOf(chat);
    expect(frameAt(plan, plan.sentAt + 10).status).toBe("files");
    expect(frameAt(plan, plan.sentAt + TIMING.status + 10).status).toBe("sources");
    const midway = frameAt(plan, (plan.answerAt + plan.answeredAt) / 2);
    expect(midway.status).toBeNull();
    expect(midway.shown).toBeGreaterThan(0);
    expect(midway.shown).toBeLessThan(chat.answer.length);
    const next = chat.answer[midway.shown];
    expect(next === undefined || /\s/.test(next)).toBe(true);
    expect(frameAt(plan, plan.answeredAt).shown).toBe(chat.answer.length);
    expect(frameAt(plan, plan.end).done).toBe(true);
    expect(frameAt(plan, plan.end - 1).done).toBe(false);
  });

  it("only ever moves forward: everything shown grows with time", () => {
    const plan = planOf(chat);
    const frames = Array.from({ length: Math.ceil(plan.end / 37) + 1 }, (_, i) =>
      frameAt(plan, i * 37),
    );
    expect(rises(frames.map((f) => f.shown))).toBe(true);
    expect(rises(frames.map((f) => Number(f.sent)))).toBe(true);
    expect(rises(frames.filter((f) => !f.sent).map((f) => f.draft.length))).toBe(true);
  });

  it("chooses Deep research with the cursor, presses Send, and confirms with Start", () => {
    const plan = planOf(research);
    const { toggleAt, sendAt, confirm } = plan;
    expect(toggleAt).not.toBeNull();
    expect(confirm).not.toBeNull();
    expect(frameAt(plan, plan.typedAt).cursor).toBeNull();
    expect(frameAt(plan, toggleAt!.arrive - 50).cursor).toEqual({
      target: "toggle",
      pressing: false,
    });
    expect(frameAt(plan, toggleAt!.arrive + 10).cursor?.pressing).toBe(true);
    expect(frameAt(plan, toggleAt!.at).toggled).toBe(true);
    expect(frameAt(plan, sendAt!.arrive + 10).cursor).toEqual({ target: "send", pressing: true });
    expect(frameAt(plan, confirm!.open).confirming).toBe(true);
    expect(frameAt(plan, confirm!.arrive + 10).cursor).toEqual({ target: "start", pressing: true });
    const after = frameAt(plan, confirm!.close);
    expect(after.confirming).toBe(false);
    expect(after.sent).toBe(true);
    expect(after.cursor).toBeNull();
  });

  it("runs the steps one after another, then completes the run and reveals the report", () => {
    const plan = planOf(research);
    expect(frameAt(plan, plan.sentAt).run).toBe("queued");
    expect(frameAt(plan, plan.runningAt!).run).toBe("running");
    expect(frameAt(plan, plan.stepTimes[0]! - 1).steps).toBe(0);
    expect(frameAt(plan, plan.stepTimes[2]!).steps).toBe(3);
    expect(frameAt(plan, plan.answerAt - 1).run).toBe("running");
    const end = frameAt(plan, plan.end);
    expect(end.run).toBe("completed");
    expect(end.steps).toBe(5);
    expect(end.shown).toBe(research.answer.length);
  });

  it("plays each scenario in a lively but followable time", () => {
    const plan = planOf(chat);
    expect(plan.end).toBeGreaterThan(5_000);
    expect(plan.end).toBeLessThan(20_000);
  });
});

describe("citationMarkers", () => {
  it("finds each [n] and keeps only those inside what is shown", () => {
    const answer = "One [1] and two [2].";
    expect(citationMarkers(answer)).toEqual([
      { start: 4, end: 7, citation_ids: ["c1"] },
      { start: 16, end: 19, citation_ids: ["c2"] },
    ]);
    expect(citationMarkers(answer, 10)).toHaveLength(1);
  });
});
