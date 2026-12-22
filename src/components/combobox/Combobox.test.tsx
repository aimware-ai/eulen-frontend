import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { ComboboxOption } from "./Combobox";

const cue = vi.fn<(name: string) => void>();
vi.mock("../../lib/sound/sound", () => ({
  cue,
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { Combobox } = await import("./Combobox");

/** Made-up universities: test data, never real ones. */
const OPTIONS: ComboboxOption[] = [
  { value: "n", label: "Northfield University", keywords: ["جامعة نورثفيلد"] },
  {
    value: "s",
    label: "Southvale College",
    keywords: ["كلية ساوثفيل"],
    description: "Faculty of Science",
  },
];

function Picker({
  onChange = vi.fn<(value: string | null) => void>(),
  error,
}: {
  onChange?: (value: string | null) => void;
  error?: string;
}) {
  const [value, setValue] = useState<string | null>(null);
  return (
    <I18nProvider locale="en">
      <Combobox
        label="University"
        options={OPTIONS}
        value={value}
        onValueChange={(next) => {
          onChange(next);
          setValue(next);
        }}
        empty="No university matches."
        clearLabel="Clear university"
        description="Pick yours."
        {...(error === undefined ? {} : { error })}
      />
    </I18nProvider>
  );
}

/** The field with Northfield chosen, over whatever options it has so far. */
const chosenAmong = (options: ComboboxOption[]) => (
  <I18nProvider locale="en">
    <Combobox
      label="University"
      options={options}
      value="n"
      onValueChange={vi.fn<(value: string | null) => void>()}
      empty="No university matches."
    />
  </I18nProvider>
);

beforeEach(() => cue.mockClear());

describe("Combobox", () => {
  it("is named by its label and described by its hint, open or closed", async () => {
    render(<Picker />);
    const input = screen.getByRole("combobox", { name: "University" });
    expect(input).toHaveAccessibleDescription("Pick yours.");
    await userEvent.type(input, "north");
    expect(screen.getByRole("combobox", { name: "University" })).toBe(input);
  });

  it("finds an option by every word typed, in either language, and chooses it", async () => {
    const onChange = vi.fn<(value: string | null) => void>();
    render(<Picker onChange={onChange} />);
    const input = screen.getByRole("combobox", { name: "University" });
    await userEvent.type(input, "كلية");
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Southvale CollegeFaculty of Science",
    ]);
    await userEvent.click(screen.getByRole("option", { name: /Southvale College/ }));
    expect(onChange).toHaveBeenLastCalledWith("s");
    expect(input).toHaveValue("Southvale College");
    expect(cue).toHaveBeenCalledWith("select");
  });

  it("says when nothing matches", async () => {
    render(<Picker />);
    await userEvent.type(screen.getByRole("combobox", { name: "University" }), "zzz");
    expect(await screen.findByText("No university matches.")).toBeVisible();
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });

  it("chooses by keyboard, and clears the choice", async () => {
    const onChange = vi.fn<(value: string | null) => void>();
    render(<Picker onChange={onChange} />);
    const input = screen.getByRole("combobox", { name: "University" });
    await userEvent.type(input, "north{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenLastCalledWith("n");
    await userEvent.click(screen.getByRole("button", { name: "Clear university" }));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("keeps what is being typed when the options arrive after it", async () => {
    // Until the list is read, the field holds only the saved choice, under its name.
    const { rerender } = render(chosenAmong([{ value: "n", label: "Northfield University" }]));
    const input = screen.getByRole("combobox", { name: "University" });
    await userEvent.clear(input);
    await userEvent.type(input, "south");
    rerender(chosenAmong(OPTIONS));
    expect(input).toHaveValue("south");
    expect(await screen.findByRole("option", { name: /Southvale College/ })).toBeVisible();
  });

  it("marks the field invalid and reads what is wrong", () => {
    render(<Picker error="Choose a university from the list." />);
    const input = screen.getByRole("combobox", { name: "University" });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Pick yours. Choose a university from the list.");
  });
});
