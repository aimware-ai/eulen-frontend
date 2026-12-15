import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";

const cue = vi.fn<(name: string, options?: { direction?: string; emphasis?: string }) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { TimePicker } = await import("./TimePicker");
const { clockFace, minuteChoices, minutesOf, timeOf } = await import("./time-of-day");

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

/** A column of the open picker, by its name. */
function column(name: string) {
  return screen.getByRole("listbox", { name });
}

/** A row of a column, by its words. */
function row(columnName: string, name: string) {
  return within(column(columnName)).getByRole("option", { name });
}

beforeEach(() => {
  cue.mockClear();
});

describe("time-of-day", () => {
  it("reads only real HH:MM times, and writes them back", () => {
    expect(minutesOf("18:30")).toBe(1110);
    expect(minutesOf("00:00")).toBe(0);
    expect(minutesOf("24:00")).toBeNull();
    expect(minutesOf("9:30")).toBeNull();
    expect(minutesOf("12:60")).toBeNull();
    expect(timeOf(1110)).toBe("18:30");
    expect(timeOf(5)).toBe("00:05");
  });

  it("reads the locale's clock: its hours, AM and PM and where they go, and its digits", () => {
    const en = clockFace("en-u-ca-gregory-nu-latn");
    expect(en.hours.map((hour) => hour.words)).toEqual([
      "12",
      ...Array.from({ length: 11 }, (_, index) => String(index + 1)),
    ]);
    expect(en.periods).toEqual([
      { value: 0, words: "AM" },
      { value: 1, words: "PM" },
    ]);
    expect(en.periodFirst).toBe(false);
    expect(en.minute(5)).toBe("05");
    expect(en.words(1110)).toBe("6:30 PM");

    const ar = clockFace("ar-u-ca-gregory-nu-arab");
    expect(ar.hours[9]?.words).toBe("٩");
    expect(ar.periods?.map((period) => period.words)).toEqual(["ص", "م"]);
    expect(ar.minute(5)).toBe("٠٥");

    // A 24-hour clock has no AM or PM, and all 24 hours.
    const de = clockFace("de");
    expect(de.periods).toBeNull();
    expect(de.hours).toHaveLength(24);
    expect(de.words(1110)).toBe("18:30");
  });

  it("offers minutes in fives, keeping a chosen minute between them in its place", () => {
    expect(minuteChoices(null)).toEqual([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
    expect(minuteChoices(30)).toHaveLength(12);
    const withOwn = minuteChoices(7);
    expect(withOwn).toHaveLength(13);
    expect(withOwn.slice(0, 4)).toEqual([0, 5, 7, 10]);
  });
});

describe("TimePicker", () => {
  it("is a button named by its label and the time it holds, described by its hint", () => {
    renderIn(<TimePicker label="Time" description="In your time zone." defaultValue="09:00" />);
    const trigger = screen.getByRole("button", { name: "Time, 9:00 AM" });
    expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    expect(trigger).toHaveAccessibleDescription("In your time zone.");
  });

  it("shows its placeholder while nothing is chosen", () => {
    renderIn(<TimePicker aria-label="Reminder" />);
    expect(screen.getByRole("button", { name: "Reminder, Choose a time" })).toBeInTheDocument();
  });

  it("opens an hour, a minute and an AM or PM column on the chosen time", async () => {
    const user = userEvent.setup();
    renderIn(<TimePicker label="Time" defaultValue="09:00" />);
    await user.click(screen.getByRole("button", { name: "Time, 9:00 AM" }));
    expect(cue).toHaveBeenCalledWith("select");
    expect(screen.getByRole("dialog", { name: "Choose a time" })).toBeInTheDocument();
    expect(screen.getAllByRole("listbox")).toHaveLength(3);
    expect(within(column("Hour")).getAllByRole("option")).toHaveLength(12);
    expect(within(column("Minute")).getAllByRole("option")).toHaveLength(12);
    expect(within(column("AM or PM")).getAllByRole("option")).toHaveLength(2);
    // Each column is read with the time it makes.
    expect(column("Minute")).toHaveAccessibleDescription("9:00 AM");
    expect(row("Hour", "9")).toHaveAttribute("aria-selected", "true");
    expect(row("Minute", "00")).toHaveAttribute("aria-selected", "true");
    expect(row("AM or PM", "AM")).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(row("Hour", "9")).toHaveFocus());
    // One tab stop in each column: its chosen row.
    for (const name of ["Hour", "Minute", "AM or PM"]) {
      expect(
        within(column(name))
          .getAllByRole("option")
          .filter((each) => each.tabIndex === 0),
      ).toEqual([within(column(name)).getByRole("option", { selected: true })]);
    }
  });

  it("applies a pressed row at once, staying open, with a select only when the time changes", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    renderIn(<TimePicker label="Time" defaultValue="09:00" onValueChange={onValueChange} />);
    await user.click(screen.getByRole("button", { name: "Time, 9:00 AM" }));
    cue.mockClear();
    await user.click(row("Minute", "30"));
    expect(onValueChange).toHaveBeenLastCalledWith("09:30");
    expect(cue.mock.calls).toEqual([["select"]]);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Time, 9:30 AM" })).toBeInTheDocument();
    await user.click(row("AM or PM", "PM"));
    expect(onValueChange).toHaveBeenLastCalledWith("21:30");
    await user.click(row("Hour", "6"));
    expect(onValueChange).toHaveBeenLastCalledWith("18:30");
    // The chosen row again: nothing changes, nothing sounds.
    cue.mockClear();
    await user.click(row("Hour", "6"));
    expect(onValueChange).toHaveBeenCalledTimes(3);
    expect(cue).not.toHaveBeenCalled();
  });

  it("chooses with the arrow keys, Home and End, moves between columns, and closes with Enter", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    renderIn(<TimePicker label="Time" defaultValue="09:00" onValueChange={onValueChange} />);
    await user.click(screen.getByRole("button", { name: /Time/ }));
    await waitFor(() => expect(row("Hour", "9")).toHaveFocus());
    cue.mockClear();
    await user.keyboard("{ArrowDown}");
    expect(onValueChange).toHaveBeenLastCalledWith("10:00");
    expect(row("Hour", "10")).toHaveFocus();
    await user.keyboard("{End}");
    expect(onValueChange).toHaveBeenLastCalledWith("11:00");
    await user.keyboard("{Home}");
    expect(onValueChange).toHaveBeenLastCalledWith("00:00");
    expect(row("Hour", "12")).toHaveFocus();
    // Past the first row, nothing changes.
    await user.keyboard("{ArrowUp}");
    expect(onValueChange).toHaveBeenCalledTimes(3);
    await user.keyboard("{ArrowRight}");
    expect(row("Minute", "00")).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(onValueChange).toHaveBeenLastCalledWith("00:05");
    await user.keyboard("{ArrowRight}{ArrowDown}");
    expect(onValueChange).toHaveBeenLastCalledWith("12:05");
    expect(row("AM or PM", "PM")).toHaveFocus();
    // Past the last column, focus stays.
    await user.keyboard("{ArrowRight}");
    expect(row("AM or PM", "PM")).toHaveFocus();
    // Moving through the time makes no sound; closing is a quiet close.
    expect(cue).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cue.mock.calls).toEqual([["close", { emphasis: "subtle" }]]);
    expect(screen.getByRole("button", { name: "Time, 12:05 PM" })).toHaveFocus();
  });

  it("keeps a minute between the steps in its place until another is chosen", async () => {
    const user = userEvent.setup();
    renderIn(<TimePicker label="Time" defaultValue="07:07" />);
    await user.click(screen.getByRole("button", { name: "Time, 7:07 AM" }));
    const minutes = within(column("Minute")).getAllByRole("option");
    expect(minutes).toHaveLength(13);
    expect(minutes.map((each) => each.textContent).slice(0, 4)).toEqual(["00", "05", "07", "10"]);
    expect(row("Minute", "07")).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(row("Hour", "7")).toHaveFocus());
    await user.keyboard("{ArrowRight}{ArrowDown}");
    expect(screen.getByRole("button", { name: "Time, 7:10 AM" })).toBeInTheDocument();
    expect(within(column("Minute")).getAllByRole("option")).toHaveLength(12);
    expect(row("Minute", "10")).toHaveFocus();
  });

  it("with nothing chosen, opens on the first hour, and the first key chooses the row it is on", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    renderIn(<TimePicker label="Time" onValueChange={onValueChange} />);
    await user.click(screen.getByRole("button", { name: "Time, Choose a time" }));
    await waitFor(() => expect(row("Hour", "12")).toHaveFocus());
    expect(screen.queryAllByRole("option", { selected: true })).toEqual([]);
    await user.keyboard("{ArrowDown}");
    expect(onValueChange).toHaveBeenLastCalledWith("00:00");
    expect(row("Hour", "12")).toHaveAttribute("aria-selected", "true");
  });

  it("in Arabic, writes Arabic-Indic digits and puts AM or PM where the time is read last", async () => {
    const user = userEvent.setup();
    renderIn(<TimePicker label="الوقت" defaultValue="21:30" />, "ar");
    await user.click(screen.getByRole("button", { name: "الوقت، ٩:٣٠ م" }));
    const dialog = screen.getByRole("dialog", { name: "اختر وقتًا" });
    expect(dialog).toHaveAttribute("lang", "ar");
    expect(dialog).toHaveAttribute("dir", "rtl");
    // Base UI moves focus in once the popup is drawn.
    await waitFor(() => expect(row("الساعة", "٩")).toHaveFocus());
    expect(row("الدقيقة", "٣٠")).toHaveAttribute("aria-selected", "true");
    expect(row("صباحًا أو مساءً", "م")).toHaveAttribute("aria-selected", "true");
    // The hour and the minute read left to right; AM or PM sit at the line's end, on the left.
    expect(dialog.querySelector(".eulen-time-clock")).toHaveAttribute("dir", "ltr");
    await user.keyboard("{ArrowRight}");
    expect(row("الدقيقة", "٣٠")).toHaveFocus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(row("صباحًا أو مساءً", "م")).toHaveFocus();
  });

  it("closes on Escape with a quiet close, and focus back on the button", async () => {
    const user = userEvent.setup();
    renderIn(<TimePicker label="Time" defaultValue="09:00" />);
    await user.click(screen.getByRole("button", { name: /Time/ }));
    cue.mockClear();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cue).toHaveBeenCalledWith("close", { emphasis: "subtle" });
    expect(screen.getByRole("button", { name: "Time, 9:00 AM" })).toHaveFocus();
  });

  it("read only: shows the time, does not open, and says it is read only", async () => {
    const user = userEvent.setup();
    renderIn(<TimePicker label="Time" defaultValue="09:00" readOnly />);
    const trigger = screen.getByRole("button", { name: "Time, 9:00 AM" });
    expect(trigger).toHaveAccessibleDescription("Read only");
    await user.click(trigger);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is marked invalid with its error, submits HH:MM under its name, and resets with its form", async () => {
    const user = userEvent.setup();
    const { container } = renderIn(
      <form>
        <TimePicker label="Time" name="time" defaultValue="09:00" error="Choose a time." />
        <button type="reset">Reset</button>
      </form>,
    );
    const trigger = screen.getByRole("button", { name: "Time, 9:00 AM" });
    expect(trigger).toHaveAttribute("aria-invalid", "true");
    expect(trigger).toHaveAccessibleDescription("Choose a time.");
    const hidden = container.querySelector<HTMLInputElement>('input[name="time"]');
    expect(hidden?.value).toBe("09:00");
    await user.click(trigger);
    await user.click(row("Minute", "30"));
    await user.keyboard("{Escape}");
    expect(hidden?.value).toBe("09:30");
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(hidden?.value).toBe("09:00");
  });

  it("is disabled: it does not open", async () => {
    const user = userEvent.setup();
    renderIn(<TimePicker label="Time" defaultValue="09:00" disabled />);
    await user.click(screen.getByRole("button", { name: "Time, 9:00 AM" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
