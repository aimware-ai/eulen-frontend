import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

// The radio group decides which cue to ask for; the sound layer decides whether it plays.
const cues = vi.hoisted(() => [] as [string, Record<string, unknown> | undefined][]);
vi.mock("../../lib/sound/sound", () => ({
  cue: (name: string, options?: Record<string, unknown>) => cues.push([name, options]),
}));

const { Radio, RadioGroup } = await import("./Radio");

afterEach(() => {
  cues.length = 0;
});

function Lengths() {
  return (
    <>
      <Radio value="short" label="Short" description="A few sentences." />
      <Radio value="balanced" label="Balanced" description="The main points, with an example." />
      <Radio value="detailed" label="Detailed" description="Every step explained." />
    </>
  );
}

function Controlled() {
  const [value, setValue] = useState("short");
  return (
    <>
      <RadioGroup legend="Answer length" value={value} onValueChange={setValue}>
        <Lengths />
      </RadioGroup>
      <button type="button" onClick={() => setValue("detailed")}>
        Most detail
      </button>
    </>
  );
}

/** In the interface's language, as the app renders every control. */
function renderIn(ui: ReactNode) {
  return render(<I18nProvider locale="en">{ui}</I18nProvider>);
}

describe("RadioGroup", () => {
  it("is a radio group named by its legend, with each option named and described", () => {
    renderIn(
      <RadioGroup legend="Answer length" defaultValue="balanced">
        <Lengths />
      </RadioGroup>,
    );
    expect(screen.getByRole("radiogroup", { name: "Answer length" })).toBeInTheDocument();
    const balanced = screen.getByRole("radio", { name: "Balanced" });
    expect(balanced).toBeChecked();
    expect(balanced).toHaveAccessibleDescription("The main points, with an example.");
    expect(screen.getByRole("radio", { name: "Short" })).not.toBeChecked();
  });

  it("chooses with arrow keys, sounding forward or back by where the choice moved", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    renderIn(
      <RadioGroup legend="Answer length" defaultValue="short" onValueChange={onValueChange}>
        <Lengths />
      </RadioGroup>,
    );
    screen.getByRole("radio", { name: "Short" }).focus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: "Balanced" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Balanced" })).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("radio", { name: "Short" })).toBeChecked();
    expect(onValueChange.mock.calls.map(([value]) => value)).toEqual(["balanced", "short"]);
    expect(cues).toEqual([
      ["select", { direction: "forward" }],
      ["select", { direction: "back" }],
    ]);
  });

  it("chooses by a press anywhere on the row, and follows a controlled value", async () => {
    const user = userEvent.setup();
    renderIn(<Controlled />);
    await user.click(screen.getByText("The main points, with an example."));
    expect(screen.getByRole("radio", { name: "Balanced" })).toBeChecked();

    await user.click(screen.getByRole("button", { name: "Most detail" }));
    expect(screen.getByRole("radio", { name: "Detailed" })).toBeChecked();
    // A choice the page makes is not the student's, so it is not sounded; the next one moves back.
    await user.click(screen.getByRole("radio", { name: "Short" }));
    expect(cues.at(-1)).toEqual(["select", { direction: "back" }]);
  });

  it("is required and described by its error, and submits the chosen value with a form", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<(data: FormData) => void>();
    renderIn(
      <form
        aria-label="Quiz"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(new FormData(event.currentTarget));
        }}
      >
        <RadioGroup
          legend="Quiz difficulty"
          name="difficulty"
          required
          error="Choose a difficulty to start."
          orientation="horizontal"
        >
          <Radio value="easy" label="Easy" />
          <Radio value="hard" label="Hard" />
        </RadioGroup>
        <button type="submit">Start quiz</button>
      </form>,
    );
    const group = screen.getByRole("radiogroup", { name: "Quiz difficulty" });
    expect(group).toHaveAttribute("aria-required", "true");
    expect(group).toHaveAttribute("aria-invalid", "true");
    expect(group).toHaveAccessibleDescription("Choose a difficulty to start.");
    expect(group).toHaveAttribute("data-orientation", "horizontal");

    await user.click(screen.getByRole("radio", { name: "Hard" }));
    fireEvent.click(screen.getByRole("button", { name: "Start quiz" }));
    expect(onSubmit.mock.calls[0]?.[0].get("difficulty")).toBe("hard");
  });

  it("skips an unavailable option, and cannot be changed when disabled or read only", async () => {
    const user = userEvent.setup();
    renderIn(
      <>
        <RadioGroup legend="Length" defaultValue="short">
          <Radio value="short" label="Short" />
          <Radio value="balanced" label="Balanced" disabled />
          <Radio value="detailed" label="Detailed" />
        </RadioGroup>
        <RadioGroup legend="Locked" defaultValue="a" readOnly>
          <Radio value="a" label="First" />
          <Radio value="b" label="Second" />
        </RadioGroup>
        <RadioGroup legend="Off" defaultValue="a" disabled>
          <Radio value="a" label="One" />
          <Radio value="b" label="Two" />
        </RadioGroup>
      </>,
    );
    screen.getByRole("radio", { name: "Short" }).focus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: "Detailed" })).toBeChecked();

    await user.click(screen.getByRole("radio", { name: "Second" }));
    expect(screen.getByRole("radio", { name: "First" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "Two" }));
    expect(screen.getByRole("radio", { name: "One" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Two" })).toHaveAttribute("aria-disabled", "true");
  });

  it("draws cards and list rows from its variant, and passes its size to every radio", () => {
    renderIn(
      <>
        <RadioGroup legend="Study mode" variant="cards" size="sm">
          <Radio value="quiz" label="Practice quiz" />
        </RadioGroup>
        <RadioGroup legend="Reading view" variant="rows">
          <Radio value="focus" label="Focus" labelPosition="start" />
        </RadioGroup>
      </>,
    );
    const card = screen.getByRole("radio", { name: "Practice quiz" });
    expect(card).toHaveAttribute("data-size", "sm");
    expect(card.closest("label")).toHaveAttribute("data-layout", "card");
    const row = screen.getByRole("radio", { name: "Focus" }).closest("label");
    expect(row).toHaveAttribute("data-layout", "row");
    // The label position belongs to the inline layout; a row always ends with its radio.
    expect(row).not.toHaveAttribute("data-label-position");
    // Rows share the sliding highlight (09-motion.md §4.10); cards are separate controls, without it.
    expect(
      row?.closest(".eulen-choice-items")?.querySelector(".eulen-choice-highlight"),
    ).toHaveAttribute("aria-hidden", "true");
    expect(card.closest(".eulen-choice-items")?.querySelector(".eulen-highlight")).toBeNull();
  });
});
