import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";

const cue = vi.fn<(name: string, options?: { direction?: string; emphasis?: string }) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { calendarMargin, DatePicker } = await import("./DatePicker");

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

/** The day button for a date in the open calendar, by its full name ("Wednesday, December 2, 2026"). */
function day(name: string) {
  return within(screen.getByRole("grid")).getByRole("button", { name });
}

/** Saturdays and Sundays. */
function weekend(date: string): boolean {
  return [0, 6].includes(new Date(`${date}T00:00Z`).getUTCDay());
}

beforeEach(() => {
  cue.mockClear();
  // Today is fixed, so the calendar opens on a known month; timers stay real for user events.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 2, 10, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

// The calendar takes focus a frame after it opens (Base UI), so each test waits for it there.
describe("DatePicker", () => {
  it("is a button named by its label and the date it holds, described by its hint", () => {
    renderIn(
      <DatePicker label="Exam day" description="The day of your exam." defaultValue="2026-12-14" />,
    );
    const trigger = screen.getByRole("button", { name: "Exam day, Dec 14, 2026" });
    expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    expect(trigger).toHaveAccessibleDescription("The day of your exam.");
  });

  it("shows its placeholder while nothing is chosen", () => {
    renderIn(<DatePicker label="Exam day" />);
    expect(screen.getByRole("button", { name: "Exam day, Choose a date" })).toBeInTheDocument();
  });

  it("opens on today's month with today marked and focused, and chooses a day", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string | null) => void>();
    renderIn(<DatePicker label="Exam day" onValueChange={onValueChange} />);
    await user.click(screen.getByRole("button", { name: /Exam day/ }));
    expect(screen.getByRole("dialog", { name: "Choose a date" })).toBeInTheDocument();
    expect(screen.getByRole("grid", { name: "December 2026" })).toBeInTheDocument();
    const todayButton = day("Wednesday, December 2, 2026");
    expect(todayButton).toHaveAttribute("aria-current", "date");
    await waitFor(() => expect(todayButton).toHaveFocus());
    expect(cue).toHaveBeenCalledWith("select");
    // Six weeks always, from Sunday in English.
    expect(within(screen.getByRole("grid")).getAllByRole("row")).toHaveLength(7);
    expect(within(screen.getByRole("grid")).getAllByRole("columnheader")[0]).toHaveAttribute(
      "abbr",
      "Sunday",
    );

    await user.click(day("Monday, December 14, 2026"));
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-14");
    expect(cue).toHaveBeenCalledWith("select");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Exam day, Dec 14, 2026" })).toHaveFocus();
  });

  it("moves through days, weeks and months by keyboard, and chooses with Enter", async () => {
    const user = userEvent.setup();
    renderIn(<DatePicker label="Exam day" defaultValue="2026-12-14" />);
    await user.click(screen.getByRole("button", { name: /Exam day/ }));
    await waitFor(() => expect(day("Monday, December 14, 2026")).toHaveFocus());
    expect(day("Monday, December 14, 2026").closest("td")).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowRight}");
    expect(day("Tuesday, December 15, 2026")).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(day("Tuesday, December 22, 2026")).toHaveFocus();
    await user.keyboard("{Home}");
    expect(day("Sunday, December 20, 2026")).toHaveFocus();
    await user.keyboard("{End}");
    expect(day("Saturday, December 26, 2026")).toHaveFocus();
    cue.mockClear();
    await user.keyboard("{PageDown}");
    expect(screen.getByRole("grid", { name: "January 2027" })).toBeInTheDocument();
    expect(day("Tuesday, January 26, 2027")).toHaveFocus();
    expect(cue).toHaveBeenCalledWith("navigate", { emphasis: "subtle", direction: "forward" });
    await user.keyboard("{Shift>}{PageUp}{/Shift}");
    expect(day("Monday, January 26, 2026")).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Exam day, Jan 26, 2026" })).toHaveFocus();
  });

  it("moves left to the next day in Arabic, starts the week on Saturday, and writes Arabic digits", async () => {
    const user = userEvent.setup();
    renderIn(
      <div dir="rtl">
        <DatePicker label="يوم الاختبار" defaultValue="2026-12-14" />
      </div>,
      "ar",
    );
    // Named with the Arabic comma between the label and the date.
    const trigger = screen.getByRole("button", { name: "يوم الاختبار، ١٤ ديسمبر ٢٠٢٦" });
    expect(trigger).toHaveTextContent("١٤ ديسمبر ٢٠٢٦");
    await user.click(trigger);
    const grid = screen.getByRole("grid");
    expect(within(grid).getAllByRole("columnheader")[0]).toHaveAttribute("abbr", "السبت");
    const focused = within(grid).getByRole("button", { name: "الاثنين، ١٤ ديسمبر ٢٠٢٦" });
    await waitFor(() => expect(focused).toHaveFocus());
    await user.keyboard("{ArrowLeft}");
    expect(within(grid).getByRole("button", { name: "الثلاثاء، ١٥ ديسمبر ٢٠٢٦" })).toHaveFocus();
  });

  it("moves between months with its buttons, and cannot go past its span", async () => {
    const user = userEvent.setup();
    renderIn(<DatePicker label="Exam day" min="2026-11-20" max="2027-01-10" />);
    await user.click(screen.getByRole("button", { name: /Exam day/ }));
    const previous = screen.getByRole("button", { name: "Previous month" });
    const next = screen.getByRole("button", { name: "Next month" });
    await user.click(next);
    expect(screen.getByRole("grid", { name: "January 2027" })).toBeInTheDocument();
    // At the end of the span the button rests, keeping focus rather than dropping it to the page.
    expect(next).toHaveAttribute("aria-disabled", "true");
    expect(next).toHaveFocus();
    await user.click(next);
    expect(screen.getByRole("grid", { name: "January 2027" })).toBeInTheDocument();
    await user.click(previous);
    await user.click(previous);
    expect(screen.getByRole("grid", { name: "November 2026" })).toBeInTheDocument();
    expect(previous).toHaveAttribute("aria-disabled", "true");
    // A day outside the span is shown but cannot be chosen.
    const early = day("Thursday, November 19, 2026");
    expect(early).toHaveAttribute("aria-disabled", "true");
    await user.click(early);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("refuses unavailable days", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string | null) => void>();
    renderIn(
      <DatePicker label="Exam day" isDateUnavailable={weekend} onValueChange={onValueChange} />,
    );
    await user.click(screen.getByRole("button", { name: /Exam day/ }));
    await user.click(day("Saturday, December 5, 2026"));
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(day("Friday, December 4, 2026"));
    expect(onValueChange).toHaveBeenLastCalledWith("2026-12-04");
  });

  it("opens on the chosen day inside its span, however it is opened", () => {
    renderIn(
      <DatePicker label="Exam day" defaultOpen defaultValue="2027-03-10" min="2027-01-01" />,
    );
    expect(screen.getByRole("grid", { name: "March 2027" })).toBeInTheDocument();
    expect(day("Wednesday, March 10, 2027")).toHaveAttribute("tabindex", "0");
  });

  it("keeps focus on the day chosen from the next month, which the calendar then shows", async () => {
    const user = userEvent.setup();
    renderIn(<DatePicker mode="range" label="Study break" />);
    await user.click(screen.getByRole("button", { name: /Study break/ }));
    await user.click(day("Saturday, January 2, 2027"));
    expect(screen.getByRole("grid", { name: "January 2027" })).toBeInTheDocument();
    expect(day("Saturday, January 2, 2027")).toHaveFocus();
  });

  it("marks every day of a chosen range selected, and no other day", async () => {
    const user = userEvent.setup();
    renderIn(
      <DatePicker
        mode="range"
        label="Study break"
        defaultValue={{ start: "2026-12-14", end: "2026-12-16" }}
      />,
    );
    await user.click(screen.getByRole("button", { name: /Study break/ }));
    // The grid's cells (`td`, gridcells in a role="grid" table); only selected ones carry the state.
    const cells = [...screen.getByRole("grid").querySelectorAll("td")];
    const marked = cells.filter((cell) => cell.hasAttribute("aria-selected"));
    expect(marked.map((cell) => [cell.textContent, cell.getAttribute("aria-selected")])).toEqual([
      ["14", "true"],
      ["15", "true"],
      ["16", "true"],
    ]);
  });

  it("lights the day focus moves to with the sliding highlight, a step darker on a range's band", async () => {
    const user = userEvent.setup();
    renderIn(
      <DatePicker
        mode="range"
        label="Study break"
        defaultValue={{ start: "2026-12-14", end: "2026-12-16" }}
      />,
    );
    // Opened from the keyboard: focus there is the keyboard's, so the highlight starts on it.
    screen.getByRole("button", { name: /Study break/ }).focus();
    await user.keyboard("{Enter}");
    const highlight = document.querySelector(".eulen-calendar-highlight");
    expect(highlight).toHaveAttribute("aria-hidden", "true");
    // It opens on the range's first day, on the band.
    await waitFor(() => expect(day("Monday, December 14, 2026")).toHaveFocus());
    expect(highlight).toHaveAttribute("data-visible");
    expect(highlight).toHaveAttribute("data-variant", "band");
    // Off the band, it takes the plain fill.
    await user.keyboard("{ArrowUp}");
    expect(day("Monday, December 7, 2026")).toHaveFocus();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(highlight).toHaveAttribute("data-visible");
    expect(highlight).not.toHaveAttribute("data-variant");
  });

  it("chooses a range in two presses, either order, and writes it as one span", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: { start: string; end: string } | null) => void>();
    renderIn(<DatePicker mode="range" label="Study break" onValueChange={onValueChange} />);
    await user.click(screen.getByRole("button", { name: "Study break, Choose dates" }));
    expect(
      screen.getByRole("dialog", { name: "Choose the first and last day" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Choose the first day.")).toBeInTheDocument();
    await user.click(day("Friday, December 18, 2026"));
    expect(screen.getByText("Now choose the last day.")).toBeInTheDocument();
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(day("Monday, December 14, 2026"));
    expect(onValueChange).toHaveBeenLastCalledWith({ start: "2026-12-14", end: "2026-12-18" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: /Study break/ })).toHaveTextContent(
      "Dec 14 – 18, 2026",
    );
  });

  it("clears an optional date, and offers no clearing when one is required", async () => {
    const user = userEvent.setup();
    const view = renderIn(<DatePicker label="Exam day" defaultValue="2026-12-14" />);
    await user.click(screen.getByRole("button", { name: /Exam day/ }));
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByRole("button", { name: "Exam day, Choose a date" })).toBeInTheDocument();
    view.unmount();
    renderIn(<DatePicker label="Exam day" defaultValue="2026-12-14" required />);
    await user.click(screen.getByRole("button", { name: /Exam day/ }));
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  });

  it("closes with Escape, back on its button, quietly", async () => {
    const user = userEvent.setup();
    renderIn(<DatePicker label="Exam day" />);
    const trigger = screen.getByRole("button", { name: /Exam day/ });
    await user.click(trigger);
    cue.mockClear();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(trigger).toHaveFocus();
    expect(cue).toHaveBeenCalledWith("close", { emphasis: "subtle" });
  });

  it("does not open when read-only or disabled", async () => {
    const user = userEvent.setup();
    const view = renderIn(<DatePicker label="Exam day" defaultValue="2026-12-14" readOnly />);
    await user.click(screen.getByRole("button", { name: /Exam day/ }));
    expect(screen.queryByRole("dialog")).toBeNull();
    view.unmount();
    renderIn(<DatePicker label="Exam day" disabled />);
    const trigger = screen.getByRole("button", { name: /Exam day/ });
    expect(trigger).toBeDisabled();
    await user.click(trigger);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cue).not.toHaveBeenCalled();
  });

  it("shows its error and is marked invalid", () => {
    renderIn(<DatePicker label="Exam day" error="Choose the day of your exam." />);
    const trigger = screen.getByRole("button", { name: /Exam day/ });
    expect(trigger).toHaveAttribute("aria-invalid", "true");
    expect(trigger).toHaveAccessibleDescription("Choose the day of your exam.");
  });

  it("follows the page's value when the page holds it", () => {
    const view = renderIn(<DatePicker label="Exam day" value="2026-12-14" />);
    expect(screen.getByRole("button", { name: /Exam day/ })).toHaveTextContent("Dec 14, 2026");
    view.rerender(
      <I18nProvider locale="en">
        <DatePicker label="Exam day" value={null} />
      </I18nProvider>,
    );
    expect(screen.getByRole("button", { name: /Exam day/ })).toHaveTextContent("Choose a date");
  });

  it("writes the date in the format it is given", () => {
    renderIn(
      <DatePicker aria-label="Exam day" defaultValue="2026-12-14" format={{ dateStyle: "full" }} />,
    );
    expect(screen.getByRole("button", { name: /Exam day/ })).toHaveTextContent(
      "Monday, December 14, 2026",
    );
  });

  it("returns to its first date on a form reset without a name", async () => {
    const user = userEvent.setup();
    renderIn(
      <form aria-label="Plan">
        <DatePicker label="Exam day" defaultValue="2026-12-14" />
        <button type="reset">Reset</button>
      </form>,
    );
    await user.click(screen.getByRole("button", { name: /Exam day/ }));
    await user.click(day("Tuesday, December 15, 2026"));
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByRole("button", { name: /Exam day/ })).toHaveTextContent("Dec 14, 2026");
  });

  it("submits ISO dates under its name, and a form reset brings back the first", async () => {
    const user = userEvent.setup();
    let submitted: FormData | null = null;
    renderIn(
      <form
        aria-label="Plan"
        onSubmit={(event) => {
          event.preventDefault();
          submitted = new FormData(event.currentTarget);
        }}
      >
        <DatePicker label="Exam day" name="exam" defaultValue="2026-12-14" />
        <DatePicker
          mode="range"
          label="Study break"
          name="break"
          defaultValue={{ start: "2026-12-20", end: "2026-12-27" }}
        />
        <button type="submit">Save</button>
        <button type="reset">Reset</button>
      </form>,
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(submitted!.get("exam")).toBe("2026-12-14");
    expect(submitted!.get("break")).toBe("2026-12-20/2026-12-27");

    await user.click(screen.getByRole("button", { name: /Exam day/ }));
    await user.click(day("Tuesday, December 15, 2026"));
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByRole("button", { name: /Exam day/ })).toHaveTextContent("Dec 14, 2026");
  });

  it("gives up its margin to the screen's edges on narrow screens, before its days' size", () => {
    // 12 px wherever seven 44 px days fit with room to spare; less, then none, below 358 px.
    expect(calendarMargin(343, 44, 12)).toBe(4.5); // 358 px with a 15 px classic scrollbar
    expect(calendarMargin(1024, 44, 12)).toBe(12);
    expect(calendarMargin(358, 44, 12)).toBe(12);
    expect(calendarMargin(340, 44, 12)).toBe(3);
    expect(calendarMargin(334, 44, 12)).toBe(0);
    expect(calendarMargin(320, 44, 12)).toBe(0);
    expect(calendarMargin(280, 44, 12)).toBe(0);
  });
});
