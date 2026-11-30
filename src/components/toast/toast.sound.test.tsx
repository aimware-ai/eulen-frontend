import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

// The toast decides which sound to ask for; the sound layer decides whether it plays. These tests
// record what the toast asks for, with a real toaster mounted so closing behaves as in the app.
const cues = vi.hoisted(() => [] as string[]);
vi.mock("../../lib/sound/sound", () => ({
  cue: (name: string) => cues.push(name),
  soundInput: () => "mouse",
}));

const { toast } = await import("./toast");
const { Toaster } = await import("./Toaster");

beforeEach(() => {
  cues.length = 0;
  render(
    <I18nProvider locale="en">
      <Toaster />
    </I18nProvider>,
  );
});

afterEach(() => {
  act(() => toast.dismiss());
});

describe("toast sounds", () => {
  it("asks for loading when work starts and success when it settles", () => {
    let id = "";
    act(() => {
      id = toast.pending("Exporting your summary");
    });
    expect(cues).toEqual(["loading"]);
    act(() => toast.update(id, { status: "success", title: "Summary exported" }));
    expect(cues).toEqual(["loading", "success"]);
  });

  it("asks for the error cue when a toast fails", () => {
    act(() => {
      toast({ status: "failure", title: "Couldn’t export your summary" });
    });
    expect(cues).toEqual(["error"]);
  });

  it("adds no sound to an idle toast", () => {
    act(() => {
      toast("Link copied");
    });
    expect(cues).toEqual([]);
  });

  it("never sounds twice for the same outcome, including when the same failure is shown again", () => {
    act(() => {
      toast({ id: "export-1", status: "failure", title: "Couldn’t export" });
      toast({ id: "export-1", status: "failure", title: "Couldn’t export" });
      toast.update("export-1", { status: "failure", title: "Couldn’t export" });
    });
    expect(cues).toEqual(["error"]);
  });

  it("sounds for each new outcome of the same toast: a failure, then a successful retry", () => {
    act(() => {
      toast({ id: "export-2", status: "failure", title: "Couldn’t export" });
      toast.update("export-2", { status: "pending", title: "Exporting" });
      toast.update("export-2", { status: "success", title: "Exported" });
    });
    expect(cues).toEqual(["error", "loading", "success"]);
  });

  it("stays silent when the caller asks for silence", () => {
    act(() => {
      toast({ status: "failure", title: "Couldn’t save", sound: "silent" });
      const id = toast.pending({ title: "Saving", sound: "silent" });
      toast.update(id, { status: "success", title: "Saved", sound: "silent" });
    });
    expect(cues).toEqual([]);
  });

  it("carries a promise toast's sound choice to its outcome", async () => {
    await act(async () => {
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
    });
    expect(cues).toEqual(["loading", "success"]);
  });

  it("makes no sound for an outcome whose toast the student already closed", () => {
    act(() => {
      toast.pending({ id: "export-3", title: "Exporting" });
    });
    act(() => toast.dismiss("export-3"));
    act(() => toast.update("export-3", { status: "success", title: "Exported" }));
    expect(cues).toEqual(["loading"]);
  });

  it("sounds again for a fresh toast that reuses the id of one that was closed", () => {
    act(() => {
      toast({ id: "export-4", status: "failure", title: "Couldn’t export" });
    });
    act(() => toast.dismiss("export-4"));
    act(() => {
      toast({ id: "export-4", status: "failure", title: "Couldn’t export" });
    });
    expect(cues).toEqual(["error", "error"]);
  });
});
