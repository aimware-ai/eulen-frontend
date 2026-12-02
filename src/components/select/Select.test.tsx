import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

// The Select decides which cue to ask for; the sound layer decides whether it plays (15-sound.md §5).
const cues = vi.hoisted(() => [] as [string, Record<string, unknown> | undefined][]);
vi.mock("../../lib/sound/sound", () => ({
  cue: (name: string, options?: Record<string, unknown>) => cues.push([name, options]),
  soundInput: () => "mouse",
}));

const { Select } = await import("./Select");

afterEach(() => {
  cues.length = 0;
});

const STYLES = [
  { value: "apa", label: "APA" },
  { value: "mla", label: "MLA" },
  { value: "chicago", label: "Chicago", disabled: true },
  { value: "harvard", label: "Harvard" },
];

/**
 * Opens the list from the keyboard. jsdom lays nothing out, so a list opened by a click would sit on
 * top of its trigger, and the click's release would land on an option.
 */
async function openFromKeyboard(user: ReturnType<typeof userEvent.setup>, trigger: HTMLElement) {
  trigger.focus();
  await user.keyboard("{ArrowDown}");
  return screen.findByRole("listbox");
}

/** In the interface's language, as the app renders every control. */
function renderIn(ui: ReactNode) {
  return render(<I18nProvider locale="en">{ui}</I18nProvider>);
}

describe("Select", () => {
  it("is a combobox named by its visible label, showing the placeholder until a choice", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string | null) => void>();
    renderIn(
      <Select
        label="Citation style"
        placeholder="Choose a style"
        description="Used for every reference."
        options={STYLES}
        onValueChange={onValueChange}
      />,
    );
    const trigger = screen.getByRole("combobox", { name: "Citation style" });
    expect(trigger).toHaveTextContent("Choose a style");
    expect(trigger).toHaveAccessibleDescription("Used for every reference.");
    expect(trigger).not.toHaveAttribute("aria-invalid");

    const list = await openFromKeyboard(user, trigger);
    expect(cues.map(([name]) => name)).toEqual(["select"]);
    expect(within(list).getAllByRole("option")).toHaveLength(4);
    expect(within(list).getByRole("option", { name: "Chicago" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );

    await user.click(within(list).getByRole("option", { name: "Harvard" }));
    expect(onValueChange).toHaveBeenCalledWith("harvard", expect.anything());
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
    expect(trigger).toHaveTextContent("Harvard");
    // The pick plays `select`; the close that follows is outranked in the sound layer.
    expect(cues.map(([name]) => name)).toEqual(["select", "select", "close"]);
  });

  it("checks the current value, and chooses by keyboard with typeahead", async () => {
    const user = userEvent.setup();
    renderIn(<Select aria-label="Citation style" options={STYLES} defaultValue="mla" />);
    const trigger = screen.getByRole("combobox", { name: "Citation style" });
    expect(trigger).toHaveTextContent("MLA");
    const list = await openFromKeyboard(user, trigger);
    const mla = within(list).getByRole("option", { name: "MLA" });
    expect(mla).toHaveAttribute("aria-selected", "true");
    expect(mla.querySelector(".eulen-menu-check")).not.toBeNull();

    await user.keyboard("h");
    await waitFor(() =>
      expect(within(list).getByRole("option", { name: "Harvard" })).toHaveAttribute(
        "data-highlighted",
      ),
    );
    await user.keyboard("{Enter}");
    await waitFor(() => expect(trigger).toHaveTextContent("Harvard"));
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("shows groups under their headings, divided by a hairline", async () => {
    const user = userEvent.setup();
    renderIn(
      <Select
        aria-label="Course"
        options={[
          { label: "Autumn term", options: [{ value: "biology", label: "Cell Biology" }] },
          { label: "Spring term", options: [{ value: "history", label: "Modern History" }] },
        ]}
      />,
    );
    const list = await openFromKeyboard(user, screen.getByRole("combobox", { name: "Course" }));
    expect(within(list).getByRole("group", { name: "Autumn term" })).toBeInTheDocument();
    expect(within(list).getByRole("group", { name: "Spring term" })).toBeInTheDocument();
    expect(list.querySelectorAll(".eulen-menu-separator")).toHaveLength(1);
  });

  it("describes an error, marks the field invalid, and submits its value with a form", () => {
    const { container } = renderIn(
      <form>
        <Select
          label="Citation style"
          name="citation-style"
          required
          options={STYLES}
          defaultValue="apa"
          error="Choose a citation style to save."
        />
      </form>,
    );
    const trigger = screen.getByRole("combobox", { name: "Citation style" });
    expect(trigger).toHaveAttribute("aria-invalid", "true");
    expect(trigger).toHaveAttribute("aria-required", "true");
    expect(trigger).toHaveAccessibleDescription("Choose a citation style to save.");
    const form = container.querySelector("form");
    if (!form) throw new Error("no form");
    expect(new FormData(form).get("citation-style")).toBe("apa");
  });

  it("does not open when disabled or read only, and keeps its size and variant", async () => {
    const user = userEvent.setup();
    renderIn(
      <>
        <Select aria-label="Disabled" options={STYLES} defaultValue="apa" disabled />
        <Select
          aria-label="Read only"
          options={STYLES}
          defaultValue="apa"
          readOnly
          size="lg"
          variant="ghost"
        />
      </>,
    );
    const disabled = screen.getByRole("combobox", { name: "Disabled" });
    expect(disabled).toHaveAttribute("data-disabled");
    await user.click(disabled);
    const readOnly = screen.getByRole("combobox", { name: "Read only" });
    expect(readOnly).toHaveAttribute("data-size", "lg");
    expect(readOnly).toHaveAttribute("data-variant", "ghost");
    readOnly.focus();
    await user.keyboard("{ArrowDown}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(cues).toEqual([]);
  });
});
