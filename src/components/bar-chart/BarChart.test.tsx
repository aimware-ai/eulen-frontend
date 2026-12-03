import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";

const cue = vi.fn<(name: string, options?: { direction?: string; emphasis?: string }) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { BarChart, niceTop } = await import("./BarChart");

beforeEach(() => {
  cue.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(
    <I18nProvider locale={locale}>
      <div dir={locale === "ar" ? "rtl" : "ltr"}>{ui}</div>
    </I18nProvider>,
  );
}

const MINUTES = { style: "unit", unit: "minute", unitDisplay: "short" } as const;

const WEEK = [
  { id: "mon", label: "Mon", longLabel: "Monday", value: 30 },
  { id: "tue", label: "Tue", longLabel: "Tuesday", value: 45 },
  { id: "wed", label: "Wed", longLabel: "Wednesday", value: 0 },
];

const EMPTY = { message: "Your study time will show here after your first session." };

function TotalHeldByPage() {
  const [total, setTotal] = useState(75);
  return (
    <>
      <BarChart
        title="Study time"
        data={WEEK}
        format={MINUTES}
        summary={{ label: "Total this week", value: total }}
        empty={EMPTY}
      />
      <button type="button" onClick={() => setTotal((value) => value + 45)}>
        Add
      </button>
      <button type="button" onClick={() => setTotal(75)}>
        Reset
      </button>
    </>
  );
}

/** The chart in a given status, with a given total. */
const loadingChart = (status: "idle" | "pending", value: number) => (
  <I18nProvider locale="en">
    <BarChart
      title="Study time"
      data={WEEK}
      format={MINUTES}
      status={status}
      summary={{ label: "Total this week", value }}
      empty={EMPTY}
    />
  </I18nProvider>
);

describe("BarChart", () => {
  it("is a figure named by its title, with each bar read by its name and value", () => {
    renderIn(
      <BarChart
        title="Study time"
        data={WEEK}
        format={MINUTES}
        summary={{ label: "Total this week", value: 75 }}
        empty={EMPTY}
      />,
    );
    expect(screen.getByRole("figure", { name: "Study time" })).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Study time" });
    const bars = within(list).getAllByRole("listitem");
    expect(bars.map((bar) => bar.textContent)).toEqual([
      "Monday: 30 minMon",
      "Tuesday: 45 minTue",
      "Wednesday: 0 minWed",
    ]);
    expect(bars[0]).toHaveAccessibleName("Monday: 30 min");
    // The summary is drawn, with its exact value for a reader that lands on it.
    expect(document.querySelector(".eulen-bar-chart-summary")).toHaveTextContent(
      /75 min.*Total this week/,
    );
  });

  it("leaves out rows that are not finite numbers of zero or more", () => {
    renderIn(
      <BarChart
        title="Study time"
        data={[
          ...WEEK,
          { id: "bad", label: "Thu", value: -1 },
          { id: "nan", label: "Fri", value: Number.NaN },
        ]}
        empty={EMPTY}
      />,
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("draws each bar as its share of a round top, and a value above zero as at least a sliver", () => {
    renderIn(
      <BarChart
        title="Study time"
        data={[...WEEK, { id: "thu", label: "Thu", value: 0.5 }]}
        empty={EMPTY}
      />,
    );
    const shares = [...document.querySelectorAll<HTMLElement>(".eulen-bar-chart-bar")].map((bar) =>
      bar.style.getPropertyValue("--bar-share"),
    );
    // The top is 50, the round number above 45.
    expect(shares).toEqual(["0.6", "0.9", "0", "0.03"]);
    expect(niceTop(45)).toBe(50);
    expect(niceTop(130)).toBe(200);
    expect(niceTop(7)).toBe(10);
    expect(niceTop(0)).toBe(0);
  });

  it("is one tab stop whose arrows, Home and End move between bars, showing each value in the summary", async () => {
    const user = userEvent.setup();
    renderIn(
      <BarChart
        title="Study time"
        data={WEEK}
        format={MINUTES}
        summary={{ label: "Total this week", value: 75 }}
        empty={EMPTY}
      />,
    );
    const summary = document.querySelector(".eulen-bar-chart-summary");
    await user.tab();
    const bars = screen.getAllByRole("listitem");
    expect(bars[0]).toHaveFocus();
    expect(summary).toHaveTextContent("30 minMonday");
    await user.keyboard("{ArrowRight}");
    expect(bars[1]).toHaveFocus();
    expect(summary).toHaveTextContent("45 minTuesday");
    await user.keyboard("{End}");
    expect(bars[2]).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(bars[2]).toHaveFocus();
    await user.keyboard("{Home}");
    expect(bars[0]).toHaveFocus();
    expect(bars.filter((bar) => bar.tabIndex === 0)).toEqual([bars[0]]);
    // Leaving the chart puts the summary back.
    await user.tab();
    expect(summary).toHaveTextContent(/75 min.*Total this week/);
  });

  it("runs from the start edge in Arabic, in Arabic-Indic digits, with the arrows turned around", async () => {
    const user = userEvent.setup();
    renderIn(<BarChart title="وقت المذاكرة" data={WEEK} format={MINUTES} empty={EMPTY} />, "ar");
    const bars = screen.getAllByRole("listitem");
    expect(bars[1]).toHaveAccessibleName(/٤٥/);
    await user.tab();
    await user.keyboard("{ArrowLeft}");
    expect(bars[1]).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(bars[0]).toHaveFocus();
  });

  it("marks a bar that reaches the limit, in words and with the legend's mark", () => {
    renderIn(
      <BarChart
        title="Messages each day"
        data={[
          { id: "mon", label: "Mon", value: 32 },
          { id: "tue", label: "Tue", value: 50 },
        ]}
        limit={50}
        empty={EMPTY}
      />,
    );
    const [monday, tuesday] = screen.getAllByRole("listitem");
    expect(monday).toHaveAccessibleName("Mon: 32");
    expect(tuesday).toHaveAccessibleName("Tue: 50, at the limit");
    expect(tuesday).toHaveAttribute("data-at-limit");
    expect(tuesday?.querySelector(".eulen-bar-chart-marker svg")).not.toBeNull();
    expect(screen.getByText("Reached the limit of 50")).toBeInTheDocument();
    expect(
      document
        .querySelector<HTMLElement>('[data-bar-id="tue"] .eulen-bar-chart-bar')
        ?.style.getPropertyValue("--bar-share"),
    ).toBe("1");
  });

  it("shows an honest empty state with its next step, and no bars", () => {
    renderIn(
      <BarChart
        title="Study time"
        data={[]}
        empty={{ ...EMPTY, action: <button type="button">Start a session</button> }}
      />,
    );
    expect(screen.getByText(EMPTY.message)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start a session" })).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("while loading, is busy and says so once, keeping the bars it has", () => {
    renderIn(<BarChart title="Study time" data={WEEK} status="pending" empty={EMPTY} />);
    expect(screen.getByRole("figure")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("announces a new total once, rolls its digits, and sounds count the way it moved", async () => {
    const user = userEvent.setup();
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    renderIn(<TotalHeldByPage />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("");
    expect(cue).not.toHaveBeenCalled();

    now = 2000;
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(status).toHaveTextContent("Total this week: 120 min");
    expect(cue).toHaveBeenCalledWith("count", { emphasis: "subtle", direction: "forward" });
    // Each digit is a strip turned to its value; the ones place turns first.
    const digits = [
      ...document.querySelectorAll<HTMLElement>(".eulen-bar-chart-summary .eulen-rolling-digit"),
    ];
    expect(digits.map((digit) => digit.style.getPropertyValue("--rolling-digit"))).toEqual([
      "1",
      "2",
      "0",
    ]);
    expect(digits.map((digit) => digit.style.getPropertyValue("--rolling-place"))).toEqual([
      "2",
      "1",
      "0",
    ]);

    // Changing again within a second is not heard.
    now = 2500;
    cue.mockClear();
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(cue).not.toHaveBeenCalled();
    expect(status).toHaveTextContent("Total this week: 75 min");
  });

  it("writes the rolling number in the interface's digits, keeping its words whole", () => {
    renderIn(
      <BarChart
        title="وقت المذاكرة"
        data={WEEK}
        format={{ style: "unit", unit: "hour", unitDisplay: "long", maximumFractionDigits: 1 }}
        summary={{ label: "المجموع هذا الأسبوع", value: 12.5 }}
        empty={EMPTY}
      />,
      "ar",
    );
    const number = document.querySelector(".eulen-bar-chart-summary .eulen-rolling-number");
    const exact = new Intl.NumberFormat("ar-u-nu-arab", {
      style: "unit",
      unit: "hour",
      unitDisplay: "long",
      maximumFractionDigits: 1,
    }).format(12.5);
    expect(number?.querySelector(".eulen-visually-hidden")).toHaveTextContent(exact);
    const strip = number?.querySelector(".eulen-rolling-strip");
    expect(strip?.textContent).toBe("٠١٢٣٤٥٦٧٨٩");
    expect(number?.querySelector(".eulen-rolling-number-run")).toHaveAttribute("dir", "ltr");
  });

  it("keeps the whole part's digits in place when decimals appear, so only new places roll", () => {
    const HOURS = { style: "unit", unit: "hour", maximumFractionDigits: 2 } as const;
    const chart = (value: number) => (
      <I18nProvider locale="en">
        <BarChart
          title="Study time"
          data={WEEK}
          format={HOURS}
          summary={{ label: "Total this week", value }}
          empty={EMPTY}
        />
      </I18nProvider>
    );
    const { rerender } = render(chart(9));
    const nine = document.querySelector(".eulen-bar-chart-summary .eulen-rolling-digit");
    rerender(chart(9.75));
    const digits = [
      ...document.querySelectorAll<HTMLElement>(".eulen-bar-chart-summary .eulen-rolling-digit"),
    ];
    // The 9 is the same element, still showing 9; the 7 and the 5 are new places after the point.
    expect(digits[0]).toBe(nine);
    expect(digits.map((digit) => digit.style.getPropertyValue("--rolling-digit"))).toEqual([
      "9",
      "7",
      "5",
    ]);
  });

  it("after a load, says Loading once and then the settled total, outside the busy figure", () => {
    const { rerender } = render(loadingChart("idle", 75));
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("");
    expect(screen.getByRole("figure")).not.toContainElement(status);
    rerender(loadingChart("pending", 75));
    expect(status).toHaveTextContent("Loading");
    // The same total after loading is still said, so the student hears that it finished.
    rerender(loadingChart("idle", 75));
    expect(status).toHaveTextContent("Total this week: 75 min");
  });

  it("writes axis numbers for a format that asks for more decimals than the axis shows", () => {
    renderIn(
      <BarChart
        title="Study time"
        data={WEEK}
        format={{ minimumFractionDigits: 2 }}
        empty={EMPTY}
      />,
    );
    expect(document.querySelector(".eulen-bar-chart-axis")).toHaveTextContent("50.00");
    expect(screen.getAllByRole("listitem")[0]).toHaveAccessibleName("Monday: 30.00");
  });

  it("keeps a focused bar's value in the summary when the pointer leaves", async () => {
    const user = userEvent.setup();
    renderIn(
      <BarChart
        title="Study time"
        data={WEEK}
        format={MINUTES}
        summary={{ label: "Total this week", value: 75 }}
        empty={EMPTY}
      />,
    );
    const summary = document.querySelector(".eulen-bar-chart-summary");
    await user.tab();
    await user.hover(screen.getByRole("listitem", { name: "Wednesday: 0 min" }));
    await user.unhover(screen.getByRole("list"));
    expect(summary).toHaveTextContent("30 minMonday");
  });

  it("has period tabs that move with the arrows and choose with Enter, held by the chart or the page", async () => {
    const user = userEvent.setup();
    const onPeriodChange = vi.fn<(period: string) => void>();
    renderIn(
      <BarChart
        title="Study time"
        data={WEEK}
        periods={[
          { value: "week", label: "Week" },
          { value: "month", label: "Month" },
        ]}
        onPeriodChange={onPeriodChange}
        empty={EMPTY}
      />,
    );
    expect(screen.getByRole("tablist", { name: "Period" })).toBeInTheDocument();
    const panel = screen.getByRole("tabpanel");
    expect(panel).toContainElement(screen.getByRole("list"));
    await user.click(screen.getByRole("tab", { name: "Week" }));
    await user.keyboard("{ArrowRight}");
    expect(onPeriodChange).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(onPeriodChange).toHaveBeenCalledWith("month");
    expect(screen.getByRole("tab", { name: "Month" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAccessibleName("Month");
  });

  it("the compact chart draws no axis and no names, and still names every bar", () => {
    renderIn(<BarChart variant="compact" title="Questions answered" data={WEEK} empty={EMPTY} />);
    expect(document.querySelector(".eulen-bar-chart-axis")).toBeNull();
    expect(document.querySelector(".eulen-bar-chart-label")).toBeNull();
    expect(screen.getAllByRole("listitem")[1]).toHaveAccessibleName("Tuesday: 45");
  });
});
