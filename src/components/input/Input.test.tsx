import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";

vi.mock("../../lib/sound/sound", () => ({
  cue: () => undefined,
  TYPING_FIELD_PROPS: { "data-cuelume-type": "" },
}));

const { Input } = await import("./Input");

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

describe("Input", () => {
  it("is a text box named by its label, described by its hint, and typed into", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    renderIn(
      <Input
        label="Email"
        type="email"
        description="Your study reminders are sent here."
        onValueChange={onValueChange}
      />,
    );
    const input = screen.getByRole("textbox", { name: "Email" });
    expect(input).toHaveAttribute("type", "email");
    expect(input).toHaveAccessibleDescription("Your study reminders are sent here.");
    expect(input).not.toHaveAttribute("aria-invalid");
    // Keystrokes sound through the sound layer's typing hook, and the text follows its own direction.
    expect(input).toHaveAttribute("data-cuelume-type");
    expect(input).toHaveAttribute("dir", "auto");

    await user.type(input, "a@b.co");
    expect(input).toHaveValue("a@b.co");
    expect(onValueChange).toHaveBeenLastCalledWith("a@b.co", expect.anything());
  });

  it("is named by aria-label when the context labels it, and passes its ref to the input", () => {
    let element: HTMLInputElement | null = null;
    renderIn(
      <Input
        aria-label="Search your notes"
        type="search"
        ref={(node) => {
          element = node;
        }}
      />,
    );
    const input = screen.getByRole("searchbox", { name: "Search your notes" });
    expect(element).toBe(input);
  });

  it("reads its fixed text with it, and focuses when its shell is pressed", () => {
    renderIn(<Input label="Source link" prefix="https://" suffix=".pdf" leadingIcon={<svg />} />);
    const input = screen.getByRole("textbox", { name: "Source link" });
    expect(input).toHaveAccessibleDescription("https:// .pdf");
    const shell = input.parentElement;
    if (!shell) throw new Error("The input has no shell");
    fireEvent.mouseDown(shell);
    expect(input).toHaveFocus();
  });

  it("describes an error and marks itself invalid, in a form that submits its value", () => {
    const onSubmit = vi.fn<(data: FormData) => void>();
    renderIn(
      <form
        aria-label="Reminder email"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(new FormData(event.currentTarget));
        }}
      >
        <Input
          label="Email"
          name="email"
          defaultValue="name@"
          error="Enter an email address like name@example.com."
        />
        <button type="submit">Save</button>
      </form>,
    );
    const input = screen.getByRole("textbox", { name: "Email" });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Enter an email address like name@example.com.");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit.mock.calls[0]?.[0].get("email")).toBe("name@");
  });

  it("counts toward its limit, says so once when reached, and resets with its form", async () => {
    const user = userEvent.setup();
    renderIn(
      <form aria-label="Deck">
        <Input label="Deck name" maxLength={5} defaultValue="Bio" />
        <button type="reset">Clear</button>
      </form>,
    );
    const input = screen.getByRole("textbox", { name: "Deck name" });
    expect(input).toHaveAccessibleDescription("3 of 5 characters");
    expect(screen.getByText("3/5")).toBeInTheDocument();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    await user.type(input, "lo");
    expect(input).toHaveAccessibleDescription("5 of 5 characters");
    expect(screen.getByText("5/5").closest("[data-state]")).toHaveAttribute("data-state", "limit");
    expect(screen.getByRole("status")).toHaveTextContent(
      "You’ve reached the limit of 5 characters.",
    );

    await user.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(input).toHaveAccessibleDescription("3 of 5 characters"));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("counts without a limit when asked, and in Arabic digits in Arabic", () => {
    renderIn(
      <Input label="Deck name" showCount value="خلية" onValueChange={() => undefined} />,
      "ar",
    );
    const input = screen.getByRole("textbox", { name: "Deck name" });
    expect(screen.getByText("٤")).toBeInTheDocument();
    expect(input).toHaveAccessibleDescription("٤ أحرف");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("marks its shell for each state and size", () => {
    renderIn(
      <>
        <Input label="Course" size="lg" disabled defaultValue="Biology 101" />
        <Input label="Code" size="sm" readOnly defaultValue="BIO 101" />
      </>,
    );
    const disabled = screen.getByRole("textbox", { name: "Course" });
    expect(disabled).toBeDisabled();
    expect(disabled.parentElement).toHaveAttribute("data-size", "lg");
    expect(disabled.parentElement).toHaveAttribute("data-disabled");
    const readOnly = screen.getByRole("textbox", { name: "Code" });
    expect(readOnly).toHaveAttribute("readonly");
    expect(readOnly.parentElement).toHaveAttribute("data-size", "sm");
    expect(readOnly.parentElement).toHaveAttribute("data-readonly");
  });
});
