import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

// The checkbox decides which cue to ask for; the sound layer decides whether it plays (15-sound.md §5).
const cues = vi.hoisted(() => [] as [string, Record<string, unknown> | undefined][]);
vi.mock("../../lib/sound/sound", () => ({
  cue: (name: string, options?: Record<string, unknown>) => cues.push([name, options]),
}));

const { Checkbox, CheckboxGroup } = await import("./Checkbox");

afterEach(() => {
  cues.length = 0;
});

function Chapters() {
  const [value, setValue] = useState<string[]>(["genetics"]);
  return (
    <CheckboxGroup
      legend="Chapters"
      value={value}
      onValueChange={setValue}
      allValues={["cells", "genetics"]}
    >
      <Checkbox parent label="All chapters" />
      <Checkbox value="cells" label="Cells" />
      <Checkbox value="genetics" label="Genetics" />
    </CheckboxGroup>
  );
}

/** In the interface's language, as the app renders every control. */
function renderIn(ui: ReactNode) {
  return render(<I18nProvider locale="en">{ui}</I18nProvider>);
}

describe("Checkbox", () => {
  it("is named by its label, described by its description, and toggled by its whole row", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn<(checked: boolean) => void>();
    renderIn(
      <Checkbox
        label="Remind me before each deadline"
        description="One day before, by email."
        onCheckedChange={onCheckedChange}
      />,
    );
    const box = screen.getByRole("checkbox", { name: "Remind me before each deadline" });
    expect(box).toHaveAccessibleDescription("One day before, by email.");
    expect(box).not.toBeChecked();

    // A press on the description is a press on the row.
    await user.click(screen.getByText("One day before, by email."));
    expect(box).toBeChecked();
    expect(onCheckedChange).toHaveBeenLastCalledWith(true, expect.anything());

    box.focus();
    await user.keyboard(" ");
    expect(box).not.toBeChecked();
    expect(cues).toEqual([
      ["toggle", { direction: "forward" }],
      ["toggle", { direction: "back" }],
    ]);
  });

  it("reads as mixed when indeterminate, and is named by aria-label when unlabeled", () => {
    renderIn(
      <>
        <Checkbox label="All chapters" indeterminate />
        <Checkbox aria-label="Select this note" />
      </>,
    );
    expect(screen.getByRole("checkbox", { name: "All chapters" })).toHaveAttribute(
      "aria-checked",
      "mixed",
    );
    const lone = screen.getByRole("checkbox", { name: "Select this note" });
    // An unlabeled box draws its own 44 px hit area.
    expect(lone).toHaveAttribute("data-standalone");
  });

  it("describes an error, and cannot be changed when disabled or read only", async () => {
    const user = userEvent.setup();
    renderIn(
      <>
        <Checkbox
          label="I’ve read the sharing guidelines"
          required
          error="Confirm you’ve read the guidelines to share."
        />
        <Checkbox label="Include page numbers" disabled />
        <Checkbox label="Weekly summary" defaultChecked readOnly />
      </>,
    );
    const invalid = screen.getByRole("checkbox", { name: "I’ve read the sharing guidelines" });
    expect(invalid).toHaveAttribute("aria-invalid", "true");
    expect(invalid).toHaveAccessibleDescription("Confirm you’ve read the guidelines to share.");
    expect(invalid).toHaveAttribute("aria-required", "true");

    const disabled = screen.getByRole("checkbox", { name: "Include page numbers" });
    await user.click(disabled);
    expect(disabled).not.toBeChecked();
    const readOnly = screen.getByRole("checkbox", { name: "Weekly summary" });
    await user.click(readOnly);
    expect(readOnly).toBeChecked();
    expect(cues).toEqual([]);
  });

  it("puts its label first when asked, and takes its size from its group", () => {
    renderIn(
      <CheckboxGroup aria-label="Options" size="sm">
        <Checkbox value="numbers" label="Include page numbers" labelPosition="start" />
      </CheckboxGroup>,
    );
    const box = screen.getByRole("checkbox", { name: "Include page numbers" });
    expect(box).toHaveAttribute("data-size", "sm");
    expect(box.closest("label")).toHaveAttribute("data-label-position", "start");
  });
});

describe("CheckboxGroup", () => {
  it("is a group named by its legend, and submits each ticked box under its name", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<(data: FormData) => void>();
    renderIn(
      <form
        aria-label="Reminders"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(new FormData(event.currentTarget));
        }}
      >
        <CheckboxGroup legend="Remind me about" name="reminders" defaultValue={["exams"]}>
          <Checkbox value="deadlines" label="Assignment deadlines" />
          <Checkbox value="reading" label="Reading goals" />
          <Checkbox value="exams" label="Exam dates" />
        </CheckboxGroup>
        <button type="submit">Save</button>
      </form>,
    );
    expect(screen.getByRole("group", { name: "Remind me about" })).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Assignment deadlines" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit.mock.calls[0]?.[0].getAll("reminders").toSorted()).toEqual([
      "deadlines",
      "exams",
    ]);
  });

  it("ticks or clears every box from its parent, which shows a dash for some", async () => {
    const user = userEvent.setup();
    renderIn(<Chapters />);
    const all = screen.getByRole("checkbox", { name: "All chapters" });
    expect(all).toHaveAttribute("aria-checked", "mixed");

    await user.click(all);
    expect(all).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Cells" })).toBeChecked();
    // One press, one sound: the boxes the parent ticks stay quiet.
    expect(cues).toEqual([["toggle", { direction: "forward" }]]);

    await user.click(screen.getByRole("checkbox", { name: "Genetics" }));
    expect(all).toHaveAttribute("aria-checked", "mixed");
  });

  it("keeps its own value when uncontrolled, for a parent box too", async () => {
    const user = userEvent.setup();
    renderIn(
      <CheckboxGroup legend="Chapters" allValues={["cells", "genetics"]}>
        <Checkbox parent label="All chapters" />
        <Checkbox value="cells" label="Cells" />
        <Checkbox value="genetics" label="Genetics" />
      </CheckboxGroup>,
    );
    await user.click(screen.getByRole("checkbox", { name: "Cells" }));
    expect(screen.getByRole("checkbox", { name: "All chapters" })).toHaveAttribute(
      "aria-checked",
      "mixed",
    );
  });

  it("describes its error on the group, and disables every box", () => {
    renderIn(
      <>
        <CheckboxGroup legend="Remind me about" error="Choose at least one reminder.">
          <Checkbox value="deadlines" label="Assignment deadlines" />
        </CheckboxGroup>
        <CheckboxGroup legend="Study days" disabled orientation="horizontal">
          <Checkbox value="mon" label="Mon" />
        </CheckboxGroup>
      </>,
    );
    const group = screen.getByRole("group", { name: "Remind me about" });
    expect(group).toHaveAccessibleDescription("Choose at least one reminder.");
    expect(group).toHaveAttribute("data-invalid");
    expect(screen.getByRole("checkbox", { name: "Mon" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("group", { name: "Study days" })).toHaveAttribute(
      "data-orientation",
      "horizontal",
    );
  });
});
