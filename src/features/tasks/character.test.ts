import { describe, expect, it } from "vitest";
import { taskCharacter } from "./character";

const task = (status: string, consecutive_failures = 0) => ({ status, consecutive_failures });

describe("Eulen on a task's page", () => {
  it("works while a run is under way, whatever else holds", () => {
    expect(taskCharacter(task("active"), { status: "running" }, false)).toBe("working");
    expect(taskCharacter(task("active", 2), { status: "running" }, false)).toBe("working");
  });

  it("shows a problem when the task could not run lately, or its failures paused it", () => {
    expect(taskCharacter(task("active", 1), { status: "failed" }, false)).toBe("failed");
    expect(taskCharacter(task("paused", 3), { status: "failed" }, false)).toBe("failed");
  });

  it("rests while the student or the plan has paused it", () => {
    expect(taskCharacter(task("paused"), { status: "succeeded" }, false)).toBe("sleeping");
    expect(taskCharacter(task("active"), undefined, true)).toBe("sleeping");
  });

  it("is ready between runs, done when the task finished, and idle once ended", () => {
    expect(taskCharacter(task("active"), { status: "succeeded" }, false)).toBe("idle");
    expect(taskCharacter(task("active"), undefined, false)).toBe("idle");
    expect(taskCharacter(task("completed"), { status: "succeeded" }, false)).toBe("completed");
    expect(taskCharacter(task("cancelled"), undefined, false)).toBe("idle");
  });

  it("never reads a status it does not know as work", () => {
    expect(taskCharacter(task("archived"), undefined, false)).toBe("idle");
    expect(taskCharacter(task("active"), { status: "queued_somewhere" }, false)).toBe("idle");
  });
});
