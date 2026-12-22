import { describe, expect, it, vi } from "vitest";
import type { DraftScope } from "../drafts";
import {
  courseOfRun,
  type MadeThread,
  type OpenThread,
  type RunThreadSteps,
  threadForRun,
} from "./run-thread";

const CELLS = "c1";
const OPTICS = "c2";
const COURSE: DraftScope = { kind: "course", items: [{ id: CELLS, label: "Cell biology" }] };
const open = (overrides: Partial<OpenThread> = {}): OpenThread => ({
  id: "t1",
  course: null,
  own: true,
  ...overrides,
});

function steps() {
  return {
    createThread: vi.fn<RunThreadSteps["createThread"]>(() => Promise.resolve({ id: "made" })),
    fileThread: vi.fn<RunThreadSteps["fileThread"]>(() => Promise.resolve()),
  };
}

describe("the course a run is about", () => {
  it("is the one chosen, in a new chat, an unfiled conversation of theirs or one already filed there", () => {
    expect(courseOfRun(COURSE, null)).toBe(CELLS);
    expect(courseOfRun(COURSE, open())).toBe(CELLS);
    expect(courseOfRun(COURSE, open({ course: CELLS, own: false }))).toBe(CELLS);
  });

  it("is not carried into a shared conversation or one about another course", () => {
    expect(courseOfRun(COURSE, open({ own: false }))).toBeNull();
    expect(courseOfRun(COURSE, open({ course: OPTICS }))).toBeNull();
  });

  it("is none for files, documents or no choice", () => {
    expect(courseOfRun(null, null)).toBeNull();
    expect(
      courseOfRun({ kind: "document", items: [{ id: "d1", label: "Essay" }] }, null),
    ).toBeNull();
  });
});

describe("the conversation a run goes in", () => {
  it("is made under the course, once, and filed again only if the course changed before Try again", async () => {
    const state: MadeThread = { made: null };
    const taken = steps();
    await expect(threadForRun(state, taken, null, CELLS)).resolves.toBe("made");
    expect(taken.createThread).toHaveBeenCalledExactlyOnceWith(CELLS);
    await threadForRun(state, taken, null, CELLS);
    expect(taken.fileThread).not.toHaveBeenCalled();
    await threadForRun(state, taken, null, OPTICS);
    expect(taken.fileThread).toHaveBeenCalledExactlyOnceWith("made", OPTICS);
    expect(taken.createThread).toHaveBeenCalledOnce();
  });

  it("is the one on screen, filed first where the course is new to it", async () => {
    const taken = steps();
    await expect(threadForRun({ made: null }, taken, open(), CELLS)).resolves.toBe("t1");
    expect(taken.fileThread).toHaveBeenCalledExactlyOnceWith("t1", CELLS);
    await threadForRun({ made: null }, taken, open({ course: CELLS }), CELLS);
    await threadForRun({ made: null }, taken, open(), null);
    expect(taken.fileThread).toHaveBeenCalledOnce();
    expect(taken.createThread).not.toHaveBeenCalled();
  });
});
