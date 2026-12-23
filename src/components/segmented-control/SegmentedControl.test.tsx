import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "../../lib/i18n/locales";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

// The control decides which cue to ask for; the sound layer decides whether it plays.
const cues = vi.hoisted(() => [] as [string, Record<string, unknown> | undefined][]);
vi.mock("../../lib/sound/sound", () => ({
  cue: (name: string, options?: Record<string, unknown>) => cues.push([name, options]),
}));

const { Segment, SegmentedControl } = await import("./SegmentedControl");

afterEach(() => {
  cues.length = 0;
});

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(
    <I18nProvider locale={locale}>
      <div lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
        {ui}
      </div>
    </I18nProvider>,
  );
}

function Periods(props: { defaultValue?: string; onValueChange?: (value: string) => void }) {
  return (
    <SegmentedControl aria-label="Billing period" {...props}>
      <Segment value="year">Yearly</Segment>
      <Segment value="month">Monthly</Segment>
      <Segment value="week">Weekly</Segment>
    </SegmentedControl>
  );
}

function Controlled() {
  const [value, setValue] = useState("year");
  return (
    <>
      <SegmentedControl aria-label="Billing period" value={value} onValueChange={setValue}>
        <Segment value="year">Yearly</Segment>
        <Segment value="month">Monthly</Segment>
        <Segment value="week">Weekly</Segment>
      </SegmentedControl>
      <button type="button" onClick={() => setValue("week")}>
        Weekly from elsewhere
      </button>
    </>
  );
}

describe("SegmentedControl", () => {
  it("is a radio group of named segments, one of them chosen, and one tab stop", async () => {
    const user = userEvent.setup();
    renderIn(<Periods defaultValue="month" />);
    const group = screen.getByRole("radiogroup", { name: "Billing period" });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Monthly" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Yearly" })).not.toBeChecked();
    // Tab reaches the chosen segment, and the next Tab leaves the control.
    await user.tab();
    expect(screen.getByRole("radio", { name: "Monthly" })).toHaveFocus();
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it("is named by a visible label when it has one", () => {
    renderIn(
      <SegmentedControl label="Order" defaultValue="new">
        <Segment value="new">Newest</Segment>
        <Segment value="old">Oldest</Segment>
      </SegmentedControl>,
    );
    expect(screen.getByRole("radiogroup", { name: "Order" })).toBeInTheDocument();
  });

  it("chooses by a press, sounding select forward or back by where the choice moved", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    renderIn(<Periods defaultValue="year" onValueChange={onValueChange} />);
    await user.click(screen.getByRole("radio", { name: "Weekly" }));
    await user.click(screen.getByRole("radio", { name: "Monthly" }));
    expect(screen.getByRole("radio", { name: "Monthly" })).toBeChecked();
    expect(onValueChange.mock.calls.map(([value]) => value)).toEqual(["week", "month"]);
    expect(cues).toEqual([
      ["select", { direction: "forward" }],
      ["select", { direction: "back" }],
    ]);
  });

  it("moves and chooses with the arrow keys, which follow the reading direction in Arabic", async () => {
    const user = userEvent.setup();
    const { unmount } = renderIn(<Periods defaultValue="year" />);
    screen.getByRole("radio", { name: "Yearly" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Monthly" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Monthly" })).toHaveFocus();
    unmount();

    renderIn(<Periods defaultValue="year" />, "ar");
    screen.getByRole("radio", { name: "Yearly" }).focus();
    // In Arabic the next segment lies to the left.
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("radio", { name: "Monthly" })).toBeChecked();
  });

  it("follows the page's value silently; the student's next choice sounds from there", async () => {
    const user = userEvent.setup();
    renderIn(<Controlled />);
    await user.click(screen.getByRole("button", { name: "Weekly from elsewhere" }));
    expect(screen.getByRole("radio", { name: "Weekly" })).toBeChecked();
    expect(cues).toEqual([]);
    await user.click(screen.getByRole("radio", { name: "Yearly" }));
    expect(cues).toEqual([["select", { direction: "back" }]]);
  });

  it("keeps a disabled segment out of the choice", async () => {
    const user = userEvent.setup();
    renderIn(
      <SegmentedControl aria-label="Billing period" defaultValue="year">
        <Segment value="year">Yearly</Segment>
        <Segment value="month" disabled>
          Monthly
        </Segment>
        <Segment value="week">Weekly</Segment>
      </SegmentedControl>,
    );
    await user.click(screen.getByRole("radio", { name: "Monthly" }));
    expect(screen.getByRole("radio", { name: "Yearly" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Monthly" })).toHaveAttribute("aria-disabled", "true");
    expect(cues).toEqual([]);
    // The arrow keys pass over it.
    screen.getByRole("radio", { name: "Yearly" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Weekly" })).toBeChecked();
  });

  it("read only: shows the choice, says so on every segment, and cannot be changed", async () => {
    const user = userEvent.setup();
    renderIn(
      <SegmentedControl aria-label="Billing period" defaultValue="year" readOnly>
        <Segment value="year">Yearly</Segment>
        <Segment value="month">Monthly</Segment>
      </SegmentedControl>,
    );
    await user.click(screen.getByRole("radio", { name: "Monthly" }));
    expect(screen.getByRole("radio", { name: "Yearly" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Yearly" })).toHaveAccessibleDescription("Read only");
    expect(screen.getByRole("radio", { name: "Monthly" })).toHaveAccessibleDescription("Read only");
    expect(cues).toEqual([]);
  });

  it("hides a segment's icon, which never names it", () => {
    renderIn(
      <SegmentedControl aria-label="View" defaultValue="list">
        <Segment value="list" icon={<svg data-testid="icon" />}>
          List
        </Segment>
        <Segment value="grid">Grid</Segment>
      </SegmentedControl>,
    );
    expect(screen.getByRole("radio", { name: "List" })).toBeInTheDocument();
    expect(screen.getByTestId("icon").parentElement).toHaveAttribute("aria-hidden", "true");
  });
});
