import { describe, expect, it } from "vitest";
import { type FollowedRun, newRun, settledTrail } from "./follow-store";

type Step = { id: string; seq: number };

const finished = (fields: Partial<FollowedRun<Step>>): FollowedRun<Step> => ({
  ...newRun<Step>(),
  trail: { steps: [{ id: "a", seq: 1 }], cursor: 2, stale: false },
  outcome: { kind: "done", messageId: "m" },
  settled: true,
  ...fields,
});

describe("a finished job's trail kept for its stored answer (Deep research and Council alike)", () => {
  it("is kept once the read at its end has answered, with the position it accounts for", () => {
    expect(settledTrail(finished({}))).toEqual({ steps: [{ id: "a", seq: 1 }], lastSeq: 2 });
  });

  it("is not kept while that read has not answered, nor with a gap open, nor before the end", () => {
    expect(settledTrail(finished({ settled: false }))).toBeNull();
    expect(settledTrail(finished({ trail: { steps: [], cursor: 1, stale: true } }))).toBeNull();
    expect(settledTrail(finished({ outcome: null }))).toBeNull();
    expect(settledTrail(finished({ outcome: { kind: "stopped" } }))).toBeNull();
    expect(settledTrail(undefined)).toBeNull();
  });
});
