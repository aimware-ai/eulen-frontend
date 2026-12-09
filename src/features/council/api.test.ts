import { describe, expect, it } from "vitest";
import { type CouncilTake, completedStage, stageOf } from "./api";

function take(stage: string, position = 0): CouncilTake {
  return { stage, position, agent_role: null, content: "", diagrams: [] };
}

describe("where a deliberation stands", () => {
  it("counts a stage over only when the rows prove it or an event says so", () => {
    expect(completedStage({ takes: [] })).toBeNull();
    // Takes are stored as each finishes: some takes do not end the stage.
    expect(completedStage({ takes: [take("take"), take("take", 1)] })).toBeNull();
    expect(completedStage({ takes: [take("take")] }, "take")).toBe("take");
    // A review exists only once every take is in.
    expect(completedStage({ takes: [take("take"), take("review")] })).toBe("take");
    expect(completedStage({ takes: [take("review"), take("synthesis")] })).toBe("synthesis");
  });

  it("never moves backwards when an older event arrives after newer rows", () => {
    expect(completedStage({ takes: [take("synthesis")] }, "take")).toBe("synthesis");
    expect(completedStage({ takes: [take("review")] }, "review")).toBe("review");
  });

  it("knows only the stages the backend names", () => {
    expect(stageOf("review")).toBe("review");
    expect(stageOf("vote")).toBeNull();
  });
});
