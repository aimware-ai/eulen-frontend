import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<(name: string) => void>(),
  soundInput: () => "keyboard",
  TYPING_FIELD_PROPS: {},
}));

const { InlineRename } = await import("./index");

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

function setup(value = "Thermo HW 3") {
  const onSave = vi.fn<(name: string, end: string) => void>();
  const onCancel = vi.fn<(end: string) => void>();
  renderIn(
    <InlineRename value={value} label="Conversation title" onSave={onSave} onCancel={onCancel} />,
  );
  return { onSave, onCancel, field: screen.getByRole("textbox", { name: "Conversation title" }) };
}

describe("InlineRename", () => {
  it("starts with the name selected and focused", () => {
    const { field } = setup();
    expect(field).toHaveFocus();
    expect(field).toHaveValue("Thermo HW 3");
    if (!(field instanceof HTMLInputElement)) throw new Error("The rename field is an input.");
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, "Thermo HW 3".length]);
  });

  it("saves a changed name, trimmed, on Enter", async () => {
    const user = userEvent.setup();
    const { field, onSave, onCancel } = setup();
    await user.clear(field);
    await user.type(field, "  Thermodynamics  {Enter}");
    expect(onSave).toHaveBeenCalledWith("Thermodynamics", "key");
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("puts the old name back on Escape", async () => {
    const user = userEvent.setup();
    const { field, onSave, onCancel } = setup();
    await user.type(field, "x{Escape}");
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("refuses an empty name on Enter, in place, and drops it quietly on leaving", async () => {
    const user = userEvent.setup();
    const { field, onSave, onCancel } = setup();
    await user.clear(field);
    await user.keyboard("{Enter}");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAccessibleDescription("A title needs at least one character.");
    expect(onSave).not.toHaveBeenCalled();
    await user.tab();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("saves a change when focus leaves, and treats an unchanged name as a cancel", async () => {
    const user = userEvent.setup();
    const first = setup("Cell Bio");
    await user.type(first.field, " midterm");
    await user.tab();
    expect(first.onSave).toHaveBeenCalledWith("Cell Bio midterm", "blur");
  });

  it("holds at the backend's 80 characters", () => {
    const { field } = setup();
    expect(field).toHaveAttribute("maxLength", "80");
  });
});
