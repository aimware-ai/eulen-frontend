import { describe, expect, it } from "vitest";
import { type Capabilities, capabilitiesSchema } from "./api";
import { surfaceAccess } from "./surfaces";

const matrix = (overrides: Record<string, unknown> = {}) => ({
  reasoning_levels: ["low"],
  deep_research: "none",
  council: false,
  agent_tasks: false,
  study_groups: false,
  study_group_membership: false,
  dashboard: "none",
  writer: "document",
  ...overrides,
});

function capabilities(overrides: Record<string, unknown>): Capabilities {
  return capabilitiesSchema.parse({
    tier: "idle",
    held_tier: "idle",
    status: "active",
    dormant: false,
    capabilities: matrix(),
    reasoning: { levels: ["low"], default: "low" },
    tiers: { idle: matrix(), max: matrix({ council: true, agent_tasks: true }) },
    plans: [],
    default_interval: "year",
    ...overrides,
  });
}

describe("a Max surface's place (30-council-and-tasks.md K1)", () => {
  it("is the student's on a plan that includes it", () => {
    const max = capabilities({
      tier: "max",
      held_tier: "max",
      capabilities: matrix({ council: true, agent_tasks: true }),
    });
    expect(surfaceAccess(max, "council")).toBe("entitled");
    expect(surfaceAccess(max, "agent_tasks")).toBe("entitled");
  });

  it("is paused, not gone, while the account is dormant on a plan that includes it", () => {
    const paused = capabilities({ held_tier: "max", status: "paused", dormant: true });
    expect(surfaceAccess(paused, "council")).toBe("dormant");
  });

  it("is absent on any other plan, and unknown until the plan is read", () => {
    expect(surfaceAccess(capabilities({}), "agent_tasks")).toBe("none");
    expect(surfaceAccess(undefined, "council")).toBeUndefined();
  });
});
