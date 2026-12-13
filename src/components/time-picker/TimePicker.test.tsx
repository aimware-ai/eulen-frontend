import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";

const cue = vi.fn<(name: string, options?: { direction?: string; emphasis?: string }) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { TimePicker } = await import("./TimePicker");
const { daySlots, minutesOf, partOfDay } = await import("./time-of-day");

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

/** Every half hour of the day, as the Tasks form offers. */
const HALF_HOURS = Array.from(
  { length: 48 },
  (_, index) =>
    `${String(Math.floor(index / 2)).padStart(2, "0")}:${index % 2 === 0 ? "00" : "30"}`,
);

/** A time in the open picker, by its words. */
function option(name: string) {
  return screen.getByRole("option", { name });
}

beforeEach(() => {
  cue.mockClear();
});

describe("time-of-day", () => {
  it("reads only real HH:MM times", () => {
    expect(minutesOf("18:30")).toBe(1110);
    expect(minutesOf("00:00")).toBe(0);
    expect(minutesOf("24:00")).toBeNull();
    expect(minutesOf("9:30")).toBeNull();
    expect(minutesOf("12:60")).toBeNull();
  });

  it("splits the day into four parts of six hours", () => {
    expect([0, 359, 360, 719, 720, 1079, 1080, 1439].map(partOfDay)).toEqual([
      "night",
      "night",
      "morning",
      "morning",
      "afternoon",
      "afternoon",
      "evening",
      "evening",
    ]);
  });

  it("orders, dedupes and groups the times, leaving out what is not a time and empty parts", () => {
    const formatter = new Intl.DateTimeFormat("en", { timeStyle: "short", timeZone: "UTC" });
    const sections = daySlots(["18:30", "07:05", "nonsense", "07:05", "06:00"], formatter);
    expect(sections.map((section) => section.part)).toEqual(["morning", "evening"]);
    expect(sections[0]?.slots).toEqual([
      { time: "06:00", words: "6:00 AM" },
      { time: "07:05", words: "7:05 AM" },
    ]);
  });
});

describe("TimePicker", () => {
  it("is a button named by its label and the time it holds, described by its hint", () => {
    renderIn(
      <TimePicker
        label="Time"
        description="In your time zone."
        times={HALF_HOURS}
        defaultValue="09:00"
      />,
    );
    const trigger = screen.getByRole("button", { name: "Time, 9:00 AM" });
    expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    expect(trigger).toHaveAccessibleDescription("In your time zone.");
  });

  it("shows its placeholder while nothing is chosen", () => {
    renderIn(<TimePicker aria-label="Reminder" times={HALF_HOURS} />);
    expect(screen.getByRole("button", { name: "Reminder, Choose a time" })).toBeInTheDocument();
  });

  it("opens the day's times by part of the day, on the chosen time, and chooses one", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    renderIn(
      <TimePicker
        label="Time"
        times={HALF_HOURS}
        defaultValue="09:00"
        onValueChange={onValueChange}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Time, 9:00 AM" }));
    expect(cue).toHaveBeenCalledWith("select");
    expect(screen.getByRole("dialog", { name: "Choose a time" })).toBeInTheDocument();
    const list = screen.getByRole("listbox", { name: "Time" });
    expect(within(list).getAllByRole("group")).toHaveLength(4);
    expect(within(list).getByRole("group", { name: "Morning" })).toBeInTheDocument();
    expect(within(list).getAllByRole("option")).toHaveLength(48);
    const nine = within(list).getByRole("option", { name: "9:00 AM" });
    expect(nine).toHaveAttribute("aria-selected", "true");
    expect(nine).toHaveFocus();
    // One tab stop.
    expect(
      within(list)
        .getAllByRole("option")
        .filter((each) => each.tabIndex === 0),
    ).toEqual([nine]);

    cue.mockClear();
    await user.click(within(list).getByRole("option", { name: "6:30 PM" }));
    expect(onValueChange).toHaveBeenLastCalledWith("18:30");
    expect(cue.mock.calls).toEqual([["select"]]);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Time, 6:30 PM" })).toHaveFocus();
  });

  it("moves by time, by row and by part of the day from the keyboard, and chooses with Enter", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    renderIn(
      <TimePicker
        label="Time"
        times={HALF_HOURS}
        defaultValue="05:00"
        onValueChange={onValueChange}
      />,
    );
    await user.click(screen.getByRole("button", { name: /Time/ }));
    expect(option("5:00 AM")).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(option("5:30 AM")).toHaveFocus();
    // Down from the night's last row, into the same column of the morning's first.
    await user.keyboard("{ArrowDown}");
    expect(option("7:30 AM")).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(option("5:30 AM")).toHaveFocus();
    await user.keyboard("{PageDown}");
    expect(option("11:30 AM")).toHaveFocus();
    expect(cue).toHaveBeenCalledWith("navigate", { emphasis: "subtle", direction: "forward" });
    await user.keyboard("{End}");
    expect(option("11:30 PM")).toHaveFocus();
    await user.keyboard("{Home}");
    expect(option("12:00 AM")).toHaveFocus();
    // Past the first time, focus stays.
    await user.keyboard("{ArrowLeft}{ArrowUp}");
    expect(option("12:00 AM")).toHaveFocus();
    await user.keyboard("{ArrowRight}{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith("00:30");
  });

  it("moves by the row that is drawn, where the popup holds fewer than four times to a row", async () => {
    const user = userEvent.setup();
    renderIn(<TimePicker label="Time" times={HALF_HOURS} defaultValue="09:00" />);
    await user.click(screen.getByRole("button", { name: /Time/ }));
    // As time-picker.css draws it on a phone's width: three to a row.
    for (const grid of document.querySelectorAll<HTMLElement>(".eulen-time-grid")) {
      grid.style.gridTemplateColumns = "88px 88px 88px";
    }
    expect(option("9:00 AM")).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(option("10:30 AM")).toHaveFocus();
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(option("11:30 AM")).toHaveFocus();
    // Down from the morning's last row, into the same column of the afternoon's first.
    await user.keyboard("{ArrowDown}");
    expect(option("1:00 PM")).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(option("11:30 AM")).toHaveFocus();
  });

  it("mirrors left and right in Arabic, and writes times in Arabic-Indic digits", async () => {
    const user = userEvent.setup();
    renderIn(<TimePicker label="الوقت" times={HALF_HOURS} defaultValue="09:00" />, "ar");
    await user.click(screen.getByRole("button", { name: /الوقت/ }));
    const dialog = screen.getByRole("dialog", { name: "اختر وقتًا" });
    expect(dialog).toHaveAttribute("lang", "ar");
    expect(within(dialog).getByRole("group", { name: "الصباح" })).toBeInTheDocument();
    const focused = document.activeElement;
    expect(focused?.textContent).toMatch(/٩:٠٠/u);
    await user.keyboard("{ArrowLeft}");
    expect(document.activeElement?.textContent).toMatch(/٩:٣٠/u);
  });

  it("closes on Escape with a quiet close, and focus back on the button", async () => {
    const user = userEvent.setup();
    renderIn(<TimePicker label="Time" times={HALF_HOURS} defaultValue="09:00" />);
    await user.click(screen.getByRole("button", { name: /Time/ }));
    cue.mockClear();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cue).toHaveBeenCalledWith("close", { emphasis: "subtle" });
    expect(screen.getByRole("button", { name: "Time, 9:00 AM" })).toHaveFocus();
  });

  it("read only: shows the time, does not open, and says it is read only", async () => {
    const user = userEvent.setup();
    renderIn(<TimePicker label="Time" times={HALF_HOURS} defaultValue="09:00" readOnly />);
    const trigger = screen.getByRole("button", { name: "Time, 9:00 AM" });
    expect(trigger).toHaveAccessibleDescription("Read only");
    await user.click(trigger);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is marked invalid with its error, submits HH:MM under its name, and resets with its form", async () => {
    const user = userEvent.setup();
    const { container } = renderIn(
      <form>
        <TimePicker
          label="Time"
          name="time"
          times={HALF_HOURS}
          defaultValue="09:00"
          error="Choose a time."
        />
        <button type="reset">Reset</button>
      </form>,
    );
    const trigger = screen.getByRole("button", { name: "Time, 9:00 AM" });
    expect(trigger).toHaveAttribute("aria-invalid", "true");
    expect(trigger).toHaveAccessibleDescription("Choose a time.");
    const hidden = container.querySelector<HTMLInputElement>('input[name="time"]');
    expect(hidden?.value).toBe("09:00");
    await user.click(trigger);
    await user.click(screen.getByRole("option", { name: "10:30 AM" }));
    expect(hidden?.value).toBe("10:30");
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(hidden?.value).toBe("09:00");
  });

  it("is disabled: it does not open", async () => {
    const user = userEvent.setup();
    renderIn(<TimePicker label="Time" times={HALF_HOURS} defaultValue="09:00" disabled />);
    await user.click(screen.getByRole("button", { name: "Time, 9:00 AM" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
