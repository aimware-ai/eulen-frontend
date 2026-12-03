import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";

const cue = vi.fn<(name: string, options?: { direction?: string; emphasis?: string }) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));
const warn = vi.fn<(message: string, properties?: Record<string, unknown>) => void>();
vi.mock("../../lib/log/log", () => ({ logger: () => ({ warn }) }));

const { BAR_CHART_MAX_SERIES, BarChart, niceTop } = await import("./BarChart");

beforeEach(() => {
  cue.mockClear();
  warn.mockClear();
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

/** What the summary line shows now: the summary, or the values of the bar pointed at or focused. */
const shown = () => document.querySelector(".eulen-bar-chart-layer:not([data-hidden])");

/** Tuesday's share of the scale, in the three-day week. */
const tuesdayShare = () =>
  document
    .querySelector<HTMLElement>('[data-bar-id="tue"] .eulen-bar-chart-bar')
    ?.style.getPropertyValue("--bar-share");

/** A chart of one bar, and the axis number at its top. */
const oneBar = (value: number) => (
  <I18nProvider locale="en">
    <BarChart title="Study time" data={[{ id: "mon", label: "Mon", value }]} empty={EMPTY} />
  </I18nProvider>
);
/** A bar's share of its side of the zero line. */
const share = (id: string, side: "up" | "down") =>
  document
    .querySelector<HTMLElement>(`[data-bar-id="${id}"] [data-side="${side}"] .eulen-bar-chart-bar`)
    ?.style.getPropertyValue("--bar-share");

/** Each axis number, exact, with its place on the scale. */
const tickValues = () =>
  [...document.querySelectorAll<HTMLElement>(".eulen-bar-chart-tick")].map((tick) => [
    tick.querySelector(".eulen-visually-hidden")?.textContent,
    tick.style.getPropertyValue("--tick"),
  ]);

const topTick = () =>
  document.querySelector(".eulen-bar-chart-tick:last-child .eulen-rolling-number");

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

  it("leaves out rows whose value is not a finite number or null", () => {
    renderIn(
      <BarChart
        title="Study time"
        data={[
          ...WEEK,
          { id: "nan", label: "Fri", value: Number.NaN },
          { id: "inf", label: "Sat", value: Number.POSITIVE_INFINITY },
          { id: "sun", label: "Sun", value: null },
        ]}
        empty={EMPTY}
      />,
    );
    expect(screen.getAllByRole("listitem").map((bar) => bar.dataset["barId"])).toEqual([
      "mon",
      "tue",
      "wed",
      "sun",
    ]);
  });

  it("reads and draws a missing value as no data, never as zero", async () => {
    const user = userEvent.setup();
    renderIn(
      <BarChart
        title="Quiz scores"
        data={[
          { id: "mon", label: "Mon", longLabel: "Monday", value: 0.8 },
          { id: "tue", label: "Tue", longLabel: "Tuesday", value: null },
          { id: "wed", label: "Wed", longLabel: "Wednesday", value: 0 },
        ]}
        format={{ style: "percent" }}
        empty={EMPTY}
      />,
    );
    const [, tuesday, wednesday] = screen.getAllByRole("listitem");
    expect(tuesday).toHaveAccessibleName("Tuesday: no data");
    expect(wednesday).toHaveAccessibleName("Wednesday: 0%");
    expect(tuesday?.querySelector(".eulen-bar-chart-track")).toHaveAttribute("data-missing");
    expect(wednesday?.querySelector(".eulen-bar-chart-track")).not.toHaveAttribute("data-missing");
    await user.hover(screen.getByRole("listitem", { name: "Tuesday: no data" }));
    expect(shown()).toHaveTextContent("No dataTuesday");
  });

  it("keeps a legacy single value unchanged: one bar per row on its track, no key", () => {
    renderIn(<BarChart title="Study time" data={WEEK} format={MINUTES} empty={EMPTY} />);
    expect(document.querySelectorAll(".eulen-bar-chart-track")).toHaveLength(3);
    expect(document.querySelector(".eulen-bar-chart-track[data-bare]")).toBeNull();
    expect(document.querySelector(".eulen-bar-chart-baseline")).toBeNull();
    expect(document.querySelector(".eulen-bar-chart-key")).toBeNull();
    expect(screen.getByRole("figure")).not.toHaveAttribute("data-grouped");
  });

  it("grows values below zero down from a zero line, on a scale round at both ends", () => {
    renderIn(
      <BarChart
        title="Change from last week"
        data={[
          { id: "mon", label: "Mon", value: 30 },
          { id: "tue", label: "Tue", value: -15 },
          { id: "wed", label: "Wed", value: 0 },
        ]}
        format={{ signDisplay: "exceptZero" }}
        empty={EMPTY}
      />,
    );
    const [monday, tuesday] = screen.getAllByRole("listitem");
    expect(tuesday).toHaveAccessibleName("Tue: -15");
    expect(monday).toHaveAccessibleName("Mon: +30");
    // The scale runs from -20 to 50, so zero stands at 2/7 of the height.
    const plot = document.querySelector<HTMLElement>(".eulen-bar-chart-plot");
    expect(Number(plot?.style.getPropertyValue("--zero"))).toBeCloseTo(20 / 70);
    expect([share("mon", "up"), share("mon", "down")]).toEqual(["0.6", "0"]);
    expect([share("tue", "up"), share("tue", "down")]).toEqual(["0", "0.75"]);
    expect(document.querySelectorAll(".eulen-bar-chart-baseline")).toHaveLength(3);
    const ticks = [...document.querySelectorAll(".eulen-bar-chart-tick")].map(
      (tick) => tick.querySelector(".eulen-visually-hidden")?.textContent,
    );
    expect(ticks).toEqual(["-20", "0", "+50"]);
  });

  it("draws two series as groups with a key, reading every series' value", async () => {
    const user = userEvent.setup();
    renderIn(
      <BarChart
        title="Study time"
        series={[
          { id: "this", label: "This week" },
          { id: "last", label: "Last week" },
        ]}
        data={[
          { id: "mon", label: "Mon", longLabel: "Monday", value: [30, 45] },
          { id: "tue", label: "Tue", longLabel: "Tuesday", value: [50, null] },
        ]}
        format={MINUTES}
        empty={EMPTY}
      />,
    );
    expect(screen.getByRole("figure")).toHaveAttribute("data-grouped");
    const [monday, tuesday] = screen.getAllByRole("listitem", { name: /day/ });
    expect(monday).toHaveAccessibleName("Monday. This week: 30 min, Last week: 45 min");
    expect(tuesday).toHaveAccessibleName("Tuesday. This week: 50 min, Last week: no data");
    const tracks = monday?.querySelectorAll<HTMLElement>(".eulen-bar-chart-track[data-bare]");
    expect(tracks).toHaveLength(2);
    expect(tracks?.[1]?.style.getPropertyValue("--series-color")).toBe(
      "var(--color-chart-series-2)",
    );
    // Grouped bars stand on a zero line, not on tracks.
    expect(monday?.querySelector(".eulen-bar-chart-baseline")).not.toBeNull();
    expect(document.querySelector(".eulen-bar-chart-key")).toHaveTextContent("This weekLast week");
    await user.tab();
    expect(shown()).toHaveTextContent("30 min45 minMonday");
  });

  it("fills a value array shorter than the series with no data, and ignores entries past them", () => {
    renderIn(
      <BarChart
        title="Study time"
        series={[
          { id: "a", label: "A" },
          { id: "b", label: "B" },
          { id: "c", label: "C" },
        ]}
        data={[
          { id: "short", label: "Short", value: [1] },
          { id: "long", label: "Long", value: [1, 2, 3, 4, 5] },
          { id: "single", label: "Single", value: 7 },
          { id: "nan", label: "NaN", value: [Number.NaN, 2, 3] },
        ]}
        empty={EMPTY}
      />,
    );
    const bars = within(screen.getByRole("list", { name: "Study time" })).getAllByRole("listitem");
    expect(bars.map((bar) => bar.textContent?.replace(/(Short|Long|Single|NaN)$/, ""))).toEqual([
      "Short. A: 1, B: no data, C: no data",
      "Long. A: 1, B: 2, C: 3",
      "Single. A: 7, B: no data, C: no data",
      "NaN. A: no data, B: 2, C: 3",
    ]);
    expect(document.querySelectorAll('[data-bar-id="long"] .eulen-bar-chart-track')).toHaveLength(
      3,
    );
  });

  it("draws at most six series, the chart colors' slots, and says so in the log", () => {
    const series = Array.from({ length: BAR_CHART_MAX_SERIES + 2 }, (_, index) => ({
      id: `s${index}`,
      label: `Series ${index + 1}`,
    }));
    renderIn(
      <BarChart
        title="Study time"
        series={series}
        data={[{ id: "mon", label: "Mon", value: [1, 2, 3, 4, 5, 6, 7, 8] }]}
        empty={EMPTY}
      />,
    );
    expect(document.querySelectorAll(".eulen-bar-chart-track")).toHaveLength(6);
    expect(document.querySelectorAll(".eulen-bar-chart-key li")).toHaveLength(6);
    const [bar] = within(screen.getByRole("list", { name: "Study time" })).getAllByRole("listitem");
    expect(bar).toHaveAccessibleName(/Series 6: 6$/);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.any(String), { max: 6, extra: 2 });
  });

  it("takes the page's top and ticks, growing the top so no bar is cut short", () => {
    const { rerender } = render(
      <I18nProvider locale="en">
        <BarChart title="Scores" data={WEEK} max={100} ticks={[0, 25, 50, 75, 100]} empty={EMPTY} />
      </I18nProvider>,
    );
    expect(tickValues()).toEqual([
      ["0", "0"],
      ["25", "0.25"],
      ["50", "0.5"],
      ["75", "0.75"],
      ["100", "1"],
    ]);
    expect(tuesdayShare()).toBe("0.45");
    // A max below the largest value grows to it.
    rerender(
      <I18nProvider locale="en">
        <BarChart title="Scores" data={WEEK} max={40} empty={EMPTY} />
      </I18nProvider>,
    );
    expect(tuesdayShare()).toBe("1");
  });

  it("rolls its axis numbers to a new scale, silently", () => {
    const { rerender } = render(oneBar(45));
    const first = topTick();
    rerender(oneBar(450));
    // The same tick, rolled to its new value.
    expect(topTick()).toBe(first);
    expect(topTick()?.querySelector(".eulen-visually-hidden")).toHaveTextContent("500");
    expect(cue).not.toHaveBeenCalled();
  });

  it("when values could not load, says so with the page's next step, hides the summary and announces it once", () => {
    const chart = (status: "idle" | "pending" | "error") => (
      <I18nProvider locale="en">
        <BarChart
          title="Study time"
          data={status === "idle" ? WEEK : []}
          status={status}
          summary={{ label: "Total this week", value: 75 }}
          empty={EMPTY}
          error={{
            message: "Your study time couldn’t load.",
            action: <button type="button">Try again</button>,
          }}
        />
      </I18nProvider>
    );
    const { rerender } = render(chart("error"));
    expect(
      within(screen.getByRole("figure")).getByText("Your study time couldn’t load."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByText(EMPTY.message)).toBeNull();
    expect(document.querySelector(".eulen-bar-chart-summary")).not.toHaveTextContent("75");
    expect(screen.getByRole("figure")).not.toHaveAttribute("aria-busy");
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Your study time couldn’t load.");
    rerender(chart("pending"));
    expect(status).toHaveTextContent("Loading");
    rerender(chart("idle"));
    expect(status).toHaveTextContent("Total this week: 75");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("says plainly that values could not load when the page gives no words", () => {
    renderIn(<BarChart title="Study time" data={WEEK} status="error" empty={EMPTY} />, "ar");
    expect(within(screen.getByRole("figure")).getByText("تعذّر تحميل هذه الأرقام.")).toBeVisible();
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
    await user.tab();
    const bars = screen.getAllByRole("listitem");
    expect(bars[0]).toHaveFocus();
    expect(shown()).toHaveTextContent("30 minMonday");
    await user.keyboard("{ArrowRight}");
    expect(bars[1]).toHaveFocus();
    expect(shown()).toHaveTextContent("45 minTuesday");
    await user.keyboard("{End}");
    expect(bars[2]).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(bars[2]).toHaveFocus();
    await user.keyboard("{Home}");
    expect(bars[0]).toHaveFocus();
    expect(bars.filter((bar) => bar.tabIndex === 0)).toEqual([bars[0]]);
    // Leaving the chart puts the summary back.
    await user.tab();
    expect(shown()).toHaveTextContent(/75 min.*Total this week/);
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

  it("leaves a sign where the language puts it, outside the digits' run, and keeps the digits when it appears", () => {
    const SIGNED = { signDisplay: "exceptZero" } as const;
    const chart = (value: number, locale: Locale) => (
      <I18nProvider locale={locale}>
        <BarChart
          title="Change"
          data={WEEK}
          format={SIGNED}
          summary={{ label: "Net change", value }}
          empty={EMPTY}
        />
      </I18nProvider>
    );
    const { rerender } = render(chart(0, "en"));
    const zero = document.querySelector(".eulen-bar-chart-summary .eulen-rolling-digit");
    rerender(chart(-5, "en"));
    const number = document.querySelector(".eulen-bar-chart-summary .eulen-rolling-number-drawn");
    // The digit's element stays, so it rolls from 0 to 5 rather than appearing anew.
    expect(number?.querySelector(".eulen-rolling-digit")).toBe(zero);
    expect(number?.querySelector(".eulen-rolling-number-run")).not.toHaveTextContent("-");
    expect(number?.firstElementChild).toHaveTextContent("-");
    // Arabic: the sign and its bidi mark stay outside the left-to-right run, so it reads at the digits' start.
    rerender(chart(-5, "ar"));
    const arabic = document.querySelector(".eulen-bar-chart-summary .eulen-rolling-number-drawn");
    expect(arabic?.firstElementChild?.textContent).toBe("؜-");
    expect(arabic?.querySelector(".eulen-rolling-number-run")?.textContent).not.toContain("-");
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
    await user.tab();
    await user.hover(screen.getByRole("listitem", { name: "Wednesday: 0 min" }));
    await user.unhover(screen.getByRole("list"));
    expect(shown()).toHaveTextContent("30 minMonday");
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
