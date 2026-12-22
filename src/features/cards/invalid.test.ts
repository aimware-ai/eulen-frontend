import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { focusFirstInvalid } from "./invalid";

describe("focusFirstInvalid", () => {
  let frame: FrameRequestCallback = () => undefined;

  beforeEach(() => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      frame = callback;
      return 1;
    });
    document.body.innerHTML =
      '<form><input name="title"><input name="answer"><button type="button">Save</button></form>';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  const field = (selector: string) => {
    const found = document.querySelector<HTMLElement>(selector);
    if (found === null) throw new Error(`No ${selector}`);
    return found;
  };

  it("goes to the first field whose error was drawn after the save", () => {
    field("button").focus();
    focusFirstInvalid(field("form"));
    field("[name=title]").setAttribute("aria-invalid", "true");
    field("[name=answer]").setAttribute("aria-invalid", "true");
    frame(0);
    expect(field("[name=title]")).toHaveFocus();
  });

  it("leaves focus in the field the student has already moved on to", () => {
    field("button").focus();
    focusFirstInvalid(field("form"));
    field("[name=title]").setAttribute("aria-invalid", "true");
    field("[name=answer]").focus();
    frame(0);
    expect(field("[name=answer]")).toHaveFocus();
  });
});
