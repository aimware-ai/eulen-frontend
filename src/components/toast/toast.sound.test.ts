import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The toast decides which sound to ask for; the sound layer decides whether it plays. These tests
// record what the toast asks for.
const cues = vi.hoisted(() => [] as string[]);
vi.mock("../../lib/sound/sound", () => ({ cue: (name: string) => cues.push(name) }));

const { toast } = await import("./toast");

beforeEach(() => {
  cues.length = 0;
});

afterEach(() => {
  toast.dismiss();
});

describe("toast sounds", () => {
  it("asks for the success sound when a toast settles successfully", () => {
    const id = toast.pending("Exporting your summary");
    expect(cues).toEqual([]);
    toast.update(id, { status: "success", title: "Summary exported" });
    expect(cues).toEqual(["success"]);
  });

  it("asks for the failure sound when a toast fails", () => {
    toast({ status: "failure", title: "Couldn’t export your summary" });
    expect(cues).toEqual(["failure"]);
  });

  it("makes no sound for idle or pending toasts", () => {
    toast("Link copied");
    toast.pending("Saving your notes");
    expect(cues).toEqual([]);
  });

  it("never sounds twice for the same outcome, including when the same failure is shown again", () => {
    toast({ id: "export-1", status: "failure", title: "Couldn’t export" });
    toast({ id: "export-1", status: "failure", title: "Couldn’t export" });
    toast.update("export-1", { status: "failure", title: "Couldn’t export" });
    expect(cues).toEqual(["failure"]);
  });

  it("sounds for each new outcome of the same toast: a failure, then a successful retry", () => {
    toast({ id: "export-2", status: "failure", title: "Couldn’t export" });
    toast.update("export-2", { status: "pending", title: "Exporting" });
    toast.update("export-2", { status: "success", title: "Exported" });
    expect(cues).toEqual(["failure", "success"]);
  });

  it("stays silent when the caller asks for silence", () => {
    toast({ status: "failure", title: "Couldn’t save", sound: "silent" });
    const id = toast.pending("Saving");
    toast.update(id, { status: "success", title: "Saved", sound: "silent" });
    expect(cues).toEqual([]);
  });

  it("carries a promise toast's sound choice to its outcome", async () => {
    await toast.promise(Promise.resolve(), {
      pending: { title: "Saving your notes", sound: "silent" },
      success: () => ({ title: "Notes saved" }),
      failure: () => ({ title: "Couldn’t save your notes" }),
    });
    await toast.promise(Promise.resolve(), {
      pending: { title: "Exporting" },
      success: () => ({ title: "Exported" }),
      failure: () => ({ title: "Couldn’t export" }),
    });
    expect(cues).toEqual(["success"]);
  });
});
