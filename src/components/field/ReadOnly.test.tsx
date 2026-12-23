import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";

vi.mock("../../lib/sound/sound", () => ({
  cue: () => undefined,
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: { "data-cuelume-type": "" },
}));

const { Checkbox } = await import("../checkbox/Checkbox");
const { DatePicker } = await import("../date-picker/DatePicker");
const { Input } = await import("../input/Input");
const { NumberField } = await import("../number-field/NumberField");
const { Radio, RadioGroup } = await import("../radio/Radio");
const { Segment, SegmentedControl } = await import("../segmented-control/SegmentedControl");
const { Select } = await import("../select/Select");
const { Switch } = await import("../switch/Switch");
const { Textarea } = await import("../textarea/Textarea");

/**
 * One standard for every read-only control (docs/design/12-design-system.md §7, item 8):
 * the state is kept where the platform carries it, and controls whose read-only state browsers do not
 * announce say "Read only" in their description, in the interface's language. Text fields announce
 * it themselves and are not described twice.
 */

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

const NOTE = { en: "Read only", ar: "للقراءة فقط" } as const;

const OPTIONS = [
  { value: "mla", label: "MLA" },
  { value: "apa", label: "APA" },
];

/** Each control, read only or not, and how to find its focusable element. */
const CONTROLS: {
  name: string;
  render: (readOnly: boolean) => ReactNode;
  find: () => HTMLElement;
}[] = [
  {
    name: "Select",
    render: (readOnly) => (
      <Select
        label="Style"
        description="For the essay."
        options={OPTIONS}
        defaultValue="mla"
        readOnly={readOnly}
      />
    ),
    find: () => screen.getByRole("combobox"),
  },
  {
    name: "NumberField",
    render: (readOnly) => <NumberField label="Cards" defaultValue={20} readOnly={readOnly} />,
    find: () => screen.getByRole("spinbutton"),
  },
  {
    name: "Checkbox",
    render: (readOnly) => <Checkbox label="Page numbers" defaultChecked readOnly={readOnly} />,
    find: () => screen.getByRole("checkbox"),
  },
  {
    name: "Switch",
    render: (readOnly) => <Switch label="Reminders" readOnly={readOnly} />,
    find: () => screen.getByRole("switch"),
  },
  {
    name: "RadioGroup",
    render: (readOnly) => (
      <RadioGroup legend="Length" defaultValue="short" readOnly={readOnly}>
        <Radio value="short" label="Short" />
        <Radio value="long" label="Long" />
      </RadioGroup>
    ),
    find: () => screen.getByRole("radio", { name: "Long" }),
  },
  {
    name: "SegmentedControl",
    render: (readOnly) => (
      <SegmentedControl label="Order" defaultValue="new" readOnly={readOnly}>
        <Segment value="new">Newest</Segment>
        <Segment value="old">Oldest</Segment>
      </SegmentedControl>
    ),
    find: () => screen.getByRole("radio", { name: "Newest" }),
  },
  {
    name: "DatePicker",
    render: (readOnly) => (
      <DatePicker label="Exam day" defaultValue="2026-12-14" readOnly={readOnly} />
    ),
    find: () => screen.getByRole("button", { name: /Exam day|يوم/ }),
  },
];

describe("read only, across the form controls", () => {
  for (const control of CONTROLS) {
    it(`${control.name}: says "Read only" in its description in both languages, and only when it is`, () => {
      for (const locale of ["en", "ar"] as const) {
        const view = renderIn(control.render(true), locale);
        expect(control.find()).toHaveAccessibleDescription(expect.stringContaining(NOTE[locale]));
        view.unmount();
      }
      renderIn(control.render(false));
      expect(control.find()).not.toHaveAccessibleDescription(expect.stringContaining(NOTE.en));
    });
  }

  it("keeps a control's own hint first, then the note", () => {
    renderIn(<Select label="Style" description="For the essay." options={OPTIONS} readOnly />);
    expect(screen.getByRole("combobox")).toHaveAccessibleDescription("For the essay. Read only");
  });

  it("marks one radio read only on its own, and leaves the others", () => {
    renderIn(
      <RadioGroup legend="Length" defaultValue="short">
        <Radio value="short" label="Short" readOnly />
        <Radio value="long" label="Long" />
      </RadioGroup>,
    );
    expect(screen.getByRole("radio", { name: "Short" })).toHaveAccessibleDescription("Read only");
    expect(screen.getByRole("radio", { name: "Long" })).not.toHaveAccessibleDescription(
      expect.stringContaining("Read only"),
    );
  });

  it("does not describe text fields, which announce read only themselves", () => {
    renderIn(
      <>
        <Input label="Course" defaultValue="BIO 101" readOnly />
        <Textarea label="Summary" defaultValue="Mitosis" readOnly />
      </>,
    );
    for (const field of screen.getAllByRole("textbox")) {
      expect(field).toHaveAttribute("readonly");
      expect(field).not.toHaveAccessibleDescription(expect.stringContaining("Read only"));
    }
  });

  it("keeps read-only controls in the tab order, so their values can be reached and read", async () => {
    const user = userEvent.setup();
    renderIn(
      <>
        <Checkbox label="Page numbers" readOnly />
        <DatePicker label="Exam day" defaultValue="2026-12-14" readOnly />
      </>,
    );
    await user.tab();
    expect(screen.getByRole("checkbox")).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: /Exam day/ })).toHaveFocus();
  });
});
