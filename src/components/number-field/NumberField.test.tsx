import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";

const cue = vi.fn<(name: string, options?: { direction?: string; emphasis?: string }) => void>();
vi.mock("../../lib/sound/sound", () => ({
  cue,
  TYPING_FIELD_PROPS: { "data-cuelume-type": "" },
}));

const { NumberField } = await import("./NumberField");

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

async function typeAndLeave(field: HTMLElement, text: string) {
  const user = userEvent.setup();
  await user.click(field);
  await user.type(field, text);
  await user.tab();
}

beforeEach(() => {
  cue.mockClear();
});

describe("NumberField", () => {
  it("is a spin button named by its label and described by its hint, with its value and range", () => {
    renderIn(
      <NumberField
        label="Cards per session"
        description="From 5 to 50."
        defaultValue={20}
        min={5}
        max={50}
      />,
    );
    const field = screen.getByRole("spinbutton", { name: "Cards per session" });
    expect(field).toHaveAccessibleDescription("From 5 to 50.");
    expect(field).toHaveValue("20");
    expect(field).toHaveAttribute("aria-valuenow", "20");
    expect(field).toHaveAttribute("aria-valuetext", "20");
    expect(field).toHaveAttribute("aria-valuemin", "5");
    expect(field).toHaveAttribute("aria-valuemax", "50");
    expect(field).not.toHaveAttribute("aria-roledescription");
    expect(field).toHaveAttribute("inputmode");
    // Keystrokes sound through the sound layer's typing hook.
    expect(field).toHaveAttribute("data-cuelume-type");
    expect(screen.getByRole("button", { name: "Increase" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Decrease" })).toBeInTheDocument();
  });

  it("names its buttons and states its value in Arabic, in Arabic-Indic digits", () => {
    renderIn(<NumberField label="عدد البطاقات" defaultValue={1234} />, "ar");
    const field = screen.getByRole("spinbutton", { name: "عدد البطاقات" });
    expect(field).toHaveValue("١٬٢٣٤");
    expect(field).toHaveAttribute("aria-valuenow", "1234");
    expect(field).toHaveAttribute("aria-valuetext", "١٬٢٣٤");
    expect(screen.getByRole("button", { name: "زيادة" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "إنقاص" })).toBeInTheDocument();
  });

  it("reads Western digits in Arabic and shows them in Arabic-Indic once left", async () => {
    const onValueChange = vi.fn<(value: number | null) => void>();
    renderIn(<NumberField label="ساعات" step={0.5} onValueChange={onValueChange} />, "ar");
    const field = screen.getByRole("spinbutton");
    await typeAndLeave(field, "12.5");
    expect(onValueChange).toHaveBeenLastCalledWith(12.5, expect.anything());
    expect(field).toHaveValue("١٢٫٥");
    expect(field).toHaveAttribute("aria-valuetext", "١٢٫٥");
  });

  it("reads Arabic-Indic digits in English and shows them in Western digits once left", async () => {
    const onValueChange = vi.fn<(value: number | null) => void>();
    renderIn(<NumberField label="Hours" step={0.5} onValueChange={onValueChange} />);
    const field = screen.getByRole("spinbutton");
    await typeAndLeave(field, "١٢٫٥");
    expect(onValueChange).toHaveBeenLastCalledWith(12.5, expect.anything());
    expect(field).toHaveValue("12.5");
  });

  it("reads a Western comma as thousands in Arabic, as in English", async () => {
    const onValueChange = vi.fn<(value: number | null) => void>();
    renderIn(
      <NumberField label="عدد" step={0.1} max={1_000_000} onValueChange={onValueChange} />,
      "ar",
    );
    const field = screen.getByRole("spinbutton");
    await typeAndLeave(field, "1,234.5");
    expect(onValueChange).toHaveBeenLastCalledWith(1234.5, expect.anything());
    expect(field).toHaveValue("١٬٢٣٤٫٥");
  });

  it("takes a pasted number in either form", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: number | null) => void>();
    renderIn(<NumberField label="عدد" step={0.1} onValueChange={onValueChange} />, "ar");
    const field = screen.getByRole("spinbutton");
    await user.click(field);
    await user.paste("1,234.5");
    expect(onValueChange).toHaveBeenLastCalledWith(1234.5, expect.anything());
    await user.tab();
    expect(field).toHaveValue("١٬٢٣٤٫٥");
  });

  it("refuses a second decimal mark, and any in a field for whole numbers", async () => {
    renderIn(
      <>
        <NumberField label="Hours" step={0.5} />
        <NumberField label="Cards" />
      </>,
    );
    const user = userEvent.setup();
    const hours = screen.getByRole("spinbutton", { name: "Hours" });
    await user.type(hours, "1.2.");
    expect(hours).toHaveValue("1.2");
    const cards = screen.getByRole("spinbutton", { name: "Cards" });
    await user.type(cards, "12.5");
    expect(cards).toHaveValue("125");
    // One digit after the mark for a step of 0.5: a second is refused, never rounded away.
    await user.clear(hours);
    await user.type(hours, "6.25");
    expect(hours).toHaveValue("6.2");
  });

  it("refuses letters, and leaves the field empty when it is cleared", async () => {
    const onValueChange = vi.fn<(value: number | null) => void>();
    renderIn(<NumberField label="Cards" defaultValue={12} onValueChange={onValueChange} />);
    const user = userEvent.setup();
    const field = screen.getByRole("spinbutton");
    await user.type(field, "abc");
    expect(field).toHaveValue("12");
    await user.clear(field);
    await user.tab();
    expect(onValueChange).toHaveBeenLastCalledWith(null, expect.anything());
    expect(field).toHaveValue("");
    expect(field).not.toHaveAttribute("aria-valuenow");
    expect(field).not.toHaveAttribute("aria-valuetext");
  });

  it("steps with its buttons, sounding count forward and back, once per press", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: number | null) => void>();
    renderIn(<NumberField label="Cards" defaultValue={5} onValueChange={onValueChange} />);
    await user.click(screen.getByRole("button", { name: "Increase" }));
    expect(onValueChange).toHaveBeenLastCalledWith(6, expect.anything());
    expect(cue).toHaveBeenLastCalledWith("count", { emphasis: "subtle", direction: "forward" });
    await user.click(screen.getByRole("button", { name: "Decrease" }));
    expect(onValueChange).toHaveBeenLastCalledWith(5, expect.anything());
    expect(cue).toHaveBeenLastCalledWith("count", { emphasis: "subtle", direction: "back" });
    expect(cue).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("spinbutton")).toHaveAttribute("aria-valuenow", "5");
  });

  it("steps with the arrow keys, by ten with Shift, to the ends with Home and End", async () => {
    const user = userEvent.setup();
    renderIn(<NumberField label="Cards" defaultValue={20} min={5} max={50} />);
    const field = screen.getByRole("spinbutton");
    await user.click(field);
    await user.keyboard("{ArrowUp}");
    expect(field).toHaveValue("21");
    expect(cue).toHaveBeenLastCalledWith("count", { emphasis: "subtle", direction: "forward" });
    await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
    expect(field).toHaveValue("11");
    expect(cue).toHaveBeenLastCalledWith("count", { emphasis: "subtle", direction: "back" });
    await user.keyboard("{End}");
    expect(field).toHaveValue("50");
    await user.keyboard("{Home}");
    expect(field).toHaveValue("5");
    expect(cue).toHaveBeenLastCalledWith("count", { emphasis: "subtle", direction: "back" });
  });

  it("sounds a held arrow key once, however many steps it takes", () => {
    renderIn(<NumberField label="Cards" defaultValue={1} />);
    const field = screen.getByRole("spinbutton");
    fireEvent.keyDown(field, { key: "ArrowUp" });
    fireEvent.keyDown(field, { key: "ArrowUp", repeat: true });
    fireEvent.keyDown(field, { key: "ArrowUp", repeat: true });
    expect(field).toHaveValue("4");
    expect(cue).toHaveBeenCalledTimes(1);
  });

  it("brings a number outside its range to the nearest end when left, and says so", async () => {
    const onValueChange = vi.fn<(value: number | null) => void>();
    renderIn(<NumberField label="Cards" min={5} max={50} onValueChange={onValueChange} />);
    const field = screen.getByRole("spinbutton");
    await typeAndLeave(field, "500");
    expect(onValueChange).toHaveBeenLastCalledWith(50, expect.anything());
    expect(field).toHaveValue("50");
    expect(screen.getByRole("status")).toHaveTextContent("Changed to 50, the most allowed.");

    await userEvent.setup().clear(field);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await typeAndLeave(field, "2");
    expect(field).toHaveValue("5");
    expect(screen.getByRole("status")).toHaveTextContent("Changed to 5, the least allowed.");
  });

  it("says so in Arabic too, in Arabic-Indic digits", async () => {
    renderIn(<NumberField label="عدد" max={50} />, "ar");
    await typeAndLeave(screen.getByRole("spinbutton"), "٥٠٠");
    expect(screen.getByRole("status")).toHaveTextContent("تغيّر إلى ٥٠، وهو الحد الأقصى المسموح.");
  });

  it("rests a button at the end of the range", () => {
    renderIn(<NumberField label="Cards" defaultValue={50} max={50} />);
    expect(screen.getByRole("button", { name: "Increase" })).toHaveAttribute("data-disabled");
    expect(screen.getByRole("button", { name: "Decrease" })).not.toHaveAttribute("data-disabled");
  });

  it("follows the page's number when the page holds it", () => {
    const view = renderIn(<NumberField label="Questions" value={10} />);
    const field = screen.getByRole("spinbutton");
    expect(field).toHaveValue("10");
    view.rerender(
      <I18nProvider locale="en">
        <NumberField label="Questions" value={12} />
      </I18nProvider>,
    );
    expect(field).toHaveValue("12");
    expect(field).toHaveAttribute("aria-valuenow", "12");
  });

  it("submits its number under its name, and marks an error", async () => {
    let submitted: FormData | null = null;
    renderIn(
      <form
        aria-label="Goal"
        onSubmit={(event) => {
          event.preventDefault();
          submitted = new FormData(event.currentTarget);
        }}
      >
        <NumberField
          label="Minutes"
          name="minutes"
          required
          error="Enter how many minutes."
          defaultValue={30}
        />
        <button type="submit">Save</button>
      </form>,
    );
    const field = screen.getByRole("spinbutton", { name: "Minutes" });
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAccessibleDescription("Enter how many minutes.");
    expect(field).toBeRequired();
    await userEvent.setup().click(screen.getByRole("button", { name: "Save" }));
    expect(submitted).not.toBeNull();
    expect(submitted!.get("minutes")).toBe("30");
  });

  it("can be read but not changed when read-only, and is out of reach when disabled", async () => {
    const user = userEvent.setup();
    renderIn(
      <>
        <NumberField label="Read" defaultValue={3} readOnly />
        <NumberField label="Off" defaultValue={3} disabled />
      </>,
    );
    const read = screen.getByRole("spinbutton", { name: "Read" });
    expect(read).toHaveAttribute("readonly");
    await user.click(read);
    await user.keyboard("{ArrowUp}");
    expect(read).toHaveValue("3");
    expect(screen.getByRole("spinbutton", { name: "Off" })).toBeDisabled();
    const [readIncrease, offIncrease] = screen.getAllByRole("button", { name: "Increase" });
    expect(readIncrease).toHaveAttribute("data-readonly");
    expect(readIncrease).toHaveAttribute("aria-disabled", "true");
    expect(offIncrease).toBeDisabled();
    expect(cue).not.toHaveBeenCalled();
  });

  it("leaves out its buttons when asked, and still steps by keyboard", async () => {
    const user = userEvent.setup();
    renderIn(<NumberField aria-label="Page" defaultValue={3} steppers={false} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    const field = screen.getByRole("spinbutton", { name: "Page" });
    await user.click(field);
    await user.keyboard("{ArrowUp}");
    expect(field).toHaveValue("4");
  });

  it("marks its size, and focuses the number from a press on its shell", () => {
    const { container } = renderIn(<NumberField label="Cards" size="lg" steppers={false} />);
    const shell = container.querySelector(".eulen-number-field");
    expect(shell).toHaveAttribute("data-size", "lg");
    expect(shell).not.toHaveAttribute("data-steppers");
    if (!shell) throw new Error("no shell");
    fireEvent.mouseDown(shell);
    expect(screen.getByRole("spinbutton")).toHaveFocus();
  });
});
