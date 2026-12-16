import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

vi.mock("../../lib/sound/sound", () => ({
  cue: () => undefined,
  TYPING_FIELD_PROPS: { "data-cuelume-type": "" },
}));

const { Textarea } = await import("./Textarea");

function renderIn(ui: ReactNode) {
  return render(<I18nProvider locale="en">{ui}</I18nProvider>);
}

/**
 * jsdom lays nothing out, so the fields that grow get a layout: 20 px lines and 16 px of padding (from
 * their style, which jsdom computes), and a content height of one line per line of text.
 */
const LAID_OUT = { lineHeight: "20px", paddingTop: "8px", paddingBottom: "8px" };

function layOut() {
  const height = vi
    .spyOn(HTMLTextAreaElement.prototype, "scrollHeight", "get")
    .mockImplementation(function (this: HTMLTextAreaElement) {
      return this.value.split("\n").length * 20 + 16;
    });
  return () => height.mockRestore();
}

let restore: (() => void) | undefined;
afterEach(() => {
  restore?.();
  restore = undefined;
});

describe("Textarea", () => {
  it("is a multi-line text box named by its label, with three lines and a grip by default", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    renderIn(
      <Textarea
        label="Notes"
        description="Only you can see these."
        onValueChange={onValueChange}
      />,
    );
    const textarea = screen.getByRole("textbox", { name: "Notes" });
    expect(textarea.tagName).toBe("TEXTAREA");
    expect(textarea).toHaveAttribute("rows", "3");
    expect(textarea).toHaveAttribute("data-resize", "vertical");
    expect(textarea).toHaveAttribute("data-cuelume-type");
    expect(textarea).toHaveAccessibleDescription("Only you can see these.");

    await user.type(textarea, "Cells{Enter}divide");
    expect(textarea).toHaveValue("Cells\ndivide");
    expect(onValueChange).toHaveBeenLastCalledWith("Cells\ndivide");
  });

  it("keeps a fixed height when asked, and in read-only and disabled states", () => {
    renderIn(
      <>
        <Textarea label="Abstract" rows={4} resize="none" />
        <Textarea label="Summary" readOnly defaultValue="Mitosis" />
        <Textarea label="Feedback" disabled />
      </>,
    );
    const fixed = screen.getByRole("textbox", { name: "Abstract" });
    expect(fixed).toHaveAttribute("rows", "4");
    expect(fixed).toHaveAttribute("data-resize", "none");
    expect(screen.getByRole("textbox", { name: "Summary" }).parentElement).toHaveAttribute(
      "data-readonly",
    );
    expect(screen.getByRole("textbox", { name: "Feedback" })).toBeDisabled();
  });

  it("grows a line at a time up to its most lines, then scrolls, and shrinks again", async () => {
    restore = layOut();
    const user = userEvent.setup();
    renderIn(<Textarea label="Question" rows={1} maxRows={3} autoResize style={LAID_OUT} />);
    const textarea = screen.getByRole("textbox", { name: "Question" });
    expect(textarea).toHaveAttribute("data-resize", "none");
    expect(textarea.style.blockSize).toBe("36px");
    expect(textarea.style.overflowY).toBe("hidden");

    await user.type(textarea, "a{Enter}b");
    expect(textarea.style.blockSize).toBe("56px");

    await user.type(textarea, "{Enter}c{Enter}d");
    expect(textarea.style.blockSize).toBe("76px");
    expect(textarea.style.overflowY).toBe("auto");

    await user.clear(textarea);
    expect(textarea.style.blockSize).toBe("36px");
    expect(textarea.style.overflowY).toBe("hidden");
  });

  it("fits a controlled value, and hands the height back when growth is turned off", () => {
    restore = layOut();
    const { rerender } = renderIn(
      <Textarea
        label="Question"
        rows={1}
        autoResize
        style={LAID_OUT}
        value={"a\nb"}
        onValueChange={() => undefined}
      />,
    );
    const textarea = screen.getByRole("textbox", { name: "Question" });
    expect(textarea.style.blockSize).toBe("56px");
    rerender(
      <I18nProvider locale="en">
        <Textarea
          label="Question"
          rows={1}
          style={LAID_OUT}
          value={"a\nb"}
          onValueChange={() => undefined}
        />
      </I18nProvider>,
    );
    expect(textarea.style.blockSize).toBe("");
    expect(textarea.style.overflowY).toBe("");
  });

  it("submits under its name, counts toward its limit, and clears with its form", async () => {
    const onSubmit = vi.fn<(data: FormData) => void>();
    renderIn(
      <form
        aria-label="Suggestion"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(new FormData(event.currentTarget));
        }}
      >
        <Textarea label="Suggestion" name="suggestion" maxLength={20} error="Too short." />
        <button type="submit">Send</button>
        <button type="reset">Clear</button>
      </form>,
    );
    const user = userEvent.setup();
    const textarea = screen.getByRole("textbox", { name: "Suggestion" });
    expect(textarea).toHaveAttribute("aria-invalid", "true");
    expect(textarea).toHaveAccessibleDescription("Too short. 0 of 20 characters");

    await user.type(textarea, "Add a diagram");
    expect(screen.getByText("13/20")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onSubmit.mock.calls[0]?.[0].get("suggestion")).toBe("Add a diagram");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(textarea).toHaveValue("");
    await waitFor(() => expect(screen.getByText("0/20")).toBeInTheDocument());
  });

  it("focuses when its shell is pressed", () => {
    renderIn(<Textarea label="Notes" />);
    const textarea = screen.getByRole("textbox", { name: "Notes" });
    const shell = textarea.parentElement;
    if (!shell) throw new Error("The textarea has no shell");
    fireEvent.mouseDown(shell);
    expect(textarea).toHaveFocus();
  });

  it("is marked as written to Eulen only when asked, for the 2 px edge", () => {
    renderIn(
      <>
        <Textarea label="What should change?" prompt />
        <Textarea label="Notes" />
      </>,
    );
    expect(
      screen.getByRole("textbox", { name: "What should change?" }).parentElement,
    ).toHaveAttribute("data-prompt");
    expect(screen.getByRole("textbox", { name: "Notes" }).parentElement).not.toHaveAttribute(
      "data-prompt",
    );
  });
});
