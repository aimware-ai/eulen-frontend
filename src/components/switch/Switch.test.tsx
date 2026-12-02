import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

const cue = vi.fn<(name: string, options?: { direction?: string; emphasis?: string }) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue }));

const { Switch, SwitchGroup } = await import("./Switch");

beforeEach(() => {
  cue.mockClear();
});

/** A page that holds the switch's state and writes it beside it. */
function Controlled() {
  const [on, setOn] = useState(true);
  return (
    <>
      <Switch label="Focus mode" checked={on} onCheckedChange={setOn} />
      <p>{on ? "On" : "Off"}</p>
    </>
  );
}

/** In the interface's language, as the app renders every control. */
function renderIn(ui: ReactNode) {
  return render(<I18nProvider locale="en">{ui}</I18nProvider>);
}

describe("Switch", () => {
  it("is a switch named by its label and described by its description", () => {
    renderIn(<Switch label="Daily reminder" description="A note each evening." />);
    const control = screen.getByRole("switch", { name: "Daily reminder" });
    expect(control).toHaveAccessibleDescription("A note each evening.");
    expect(control).not.toBeChecked();
    expect(control).toHaveAttribute("data-size", "md");
  });

  it("turns on and off from a press on its words, sounding toggle forward and back", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn<(checked: boolean) => void>();
    renderIn(<Switch label="Daily reminder" onCheckedChange={onCheckedChange} />);
    const control = screen.getByRole("switch");
    await user.click(screen.getByText("Daily reminder"));
    expect(control).toBeChecked();
    expect(onCheckedChange).toHaveBeenLastCalledWith(true, expect.anything());
    expect(cue).toHaveBeenLastCalledWith("toggle", { direction: "forward" });
    await user.click(screen.getByText("Daily reminder"));
    expect(control).not.toBeChecked();
    expect(cue).toHaveBeenLastCalledWith("toggle", { direction: "back" });
    expect(cue).toHaveBeenCalledTimes(2);
  });

  it("turns with Space and Enter from the keyboard", async () => {
    const user = userEvent.setup();
    renderIn(<Switch label="Sounds" />);
    const control = screen.getByRole("switch");
    await user.tab();
    expect(control).toHaveFocus();
    await user.keyboard(" ");
    expect(control).toBeChecked();
    await user.keyboard("{Enter}");
    expect(control).not.toBeChecked();
  });

  it("marks the thumb with the state, and shows the icon for it", () => {
    const { container } = renderIn(
      <Switch
        label="Sounds"
        defaultChecked
        checkedIcon={<svg data-testid="on" />}
        uncheckedIcon={<svg data-testid="off" />}
      />,
    );
    const thumb = container.querySelector(".eulen-switch-thumb");
    expect(thumb).toHaveAttribute("data-checked");
    expect(screen.getByTestId("on").parentElement).toHaveAttribute("data-when", "on");
    expect(screen.getByTestId("on").parentElement).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("switch")).toHaveAttribute("data-icons");
  });

  it("follows the page's state when the page holds it", async () => {
    const user = userEvent.setup();
    renderIn(<Controlled />);
    expect(screen.getByRole("switch")).toBeChecked();
    await user.click(screen.getByRole("switch"));
    expect(screen.getByText("Off")).toBeInTheDocument();
    expect(screen.getByRole("switch")).not.toBeChecked();
  });

  it("stays disabled inside a disabled group even when it says otherwise", () => {
    renderIn(
      <SwitchGroup legend="Emails" disabled>
        <Switch label="Replies" disabled={false} />
      </SwitchGroup>,
    );
    expect(screen.getByRole("switch", { name: "Replies" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("takes an aria-label without a visible label, with its own hit area", () => {
    renderIn(<Switch aria-label="Sounds" />);
    const control = screen.getByRole("switch", { name: "Sounds" });
    expect(control).toHaveAttribute("data-standalone");
  });

  it("marks an error and describes the switch with it", () => {
    renderIn(<Switch label="Share progress" required error="Turn this on to continue." />);
    const control = screen.getByRole("switch", { name: "Share progress" });
    expect(control).toHaveAttribute("aria-invalid", "true");
    expect(control).toHaveAccessibleDescription("Turn this on to continue.");
  });

  it("cannot be changed when disabled or read-only, and stays quiet", async () => {
    const user = userEvent.setup();
    renderIn(
      <>
        <Switch label="Off" disabled />
        <Switch label="Read" defaultChecked readOnly />
      </>,
    );
    const off = screen.getByRole("switch", { name: "Off" });
    const read = screen.getByRole("switch", { name: "Read" });
    await user.click(screen.getByText("Off"));
    await user.click(screen.getByText("Read"));
    expect(off).not.toBeChecked();
    expect(off).toHaveAttribute("aria-disabled", "true");
    expect(read).toBeChecked();
    expect(read).toHaveAttribute("aria-readonly", "true");
    expect(cue).not.toHaveBeenCalled();
  });

  it("submits its value under its name only while it is on", async () => {
    const user = userEvent.setup();
    let submitted: FormData | null = null;
    renderIn(
      <form
        aria-label="Privacy"
        onSubmit={(event) => {
          event.preventDefault();
          submitted = new FormData(event.currentTarget);
        }}
      >
        <Switch label="Analytics" name="analytics" value="yes" defaultChecked />
        <Switch label="Marketing" name="marketing" value="yes" />
        <button type="submit">Save</button>
      </form>,
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(submitted!.get("analytics")).toBe("yes");
    expect(submitted!.get("marketing")).toBeNull();
  });

  it("puts the words first and the switch at the row's end when asked", () => {
    const { container } = renderIn(<Switch label="Sounds" labelPosition="start" size="lg" />);
    const row = container.querySelector(".eulen-choice");
    expect(row).toHaveAttribute("data-label-position", "start");
    expect(screen.getByRole("switch")).toHaveAttribute("data-size", "lg");
  });
});

describe("SwitchGroup", () => {
  it("is a group named by its legend and described by its hint, sizing and naming its switches", async () => {
    const user = userEvent.setup();
    let submitted: FormData | null = null;
    renderIn(
      <form
        aria-label="Settings"
        onSubmit={(event) => {
          event.preventDefault();
          submitted = new FormData(event.currentTarget);
        }}
      >
        <SwitchGroup
          legend="Notifications"
          description="Sent to your inbox."
          name="notify"
          size="sm"
        >
          <Switch label="Replies" value="replies" defaultChecked />
          <Switch label="Mentions" value="mentions" />
          <Switch label="Weekly summary" value="weekly" defaultChecked />
        </SwitchGroup>
        <button type="submit">Save</button>
      </form>,
    );
    const group = screen.getByRole("group", { name: "Notifications" });
    expect(group).toHaveAccessibleDescription("Sent to your inbox.");
    for (const control of screen.getAllByRole("switch")) {
      expect(control).toHaveAttribute("data-size", "sm");
    }
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(submitted!.getAll("notify")).toEqual(["replies", "weekly"]);
  });

  it("turns every switch off when the group is disabled", () => {
    renderIn(
      <SwitchGroup aria-label="Privacy" disabled error="Sign in to change these.">
        <Switch label="Profile" />
        <Switch label="Activity" defaultChecked />
      </SwitchGroup>,
    );
    const group = screen.getByRole("group", { name: "Privacy" });
    expect(group).toHaveAccessibleDescription("Sign in to change these.");
    for (const control of screen.getAllByRole("switch")) {
      expect(control).toHaveAttribute("aria-disabled", "true");
    }
  });
});
