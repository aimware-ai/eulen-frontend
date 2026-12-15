import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";
import type { UsageMeterState } from "./UsageMeter";

const cue = vi.fn<(name: string, options?: { direction?: string; emphasis?: string }) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { UsageMeter } = await import("./UsageMeter");

beforeEach(() => {
  cue.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(
    <I18nProvider locale={locale}>
      <div dir={locale === "ar" ? "rtl" : "ltr"}>{ui}</div>
    </I18nProvider>,
  );
}

const credits = (value: number) =>
  `${new Intl.NumberFormat("en").format(value)} ${value === 1 ? "credit" : "credits"}`;

const PARTS = [
  { id: "chat", label: "Chat", value: 2976 },
  { id: "research", label: "Deep research", value: 1674 },
  { id: "council", label: "Council", value: 1054 },
  { id: "writer", label: "Writer", value: 496 },
];

const DAY = 86_400_000;
const START = Date.UTC(2026, 10, 16);
const RESET = START + 30 * DAY;
/** 17.5 days in: 6,200 credits at that rate runs out on day 28.2, 14 December. */
const NOW = START + 17.5 * DAY;

const meter = () => screen.getByRole("meter", { name: "Credits" });

/** What an element says: its text without the drawings hidden from assistive technology (rolling strips). */
function spoken(element: Element | null): string {
  const copy = element?.cloneNode(true);
  if (!(copy instanceof Element)) return "";
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
  return copy.textContent ?? "";
}

/** A meter whose usage climbs 15 at a time from 70 of 100: near, then used up. */
function GrowingStatus() {
  const [used, setUsed] = useState(70);
  return (
    <>
      <UsageMeter title="Credits" total={100} used={used} formatQuantity={credits} />
      <button type="button" onClick={() => setUsed((value) => value + 15)}>
        Use
      </button>
    </>
  );
}

/** A meter at 95 of 100 that crosses to 120, and back down to 60. */
function Crossing() {
  const [used, setUsed] = useState(95);
  return (
    <>
      <UsageMeter title="Credits" total={100} used={used} formatQuantity={credits} />
      <button type="button" onClick={() => setUsed(120)}>
        Cross
      </button>
      <button type="button" onClick={() => setUsed(60)}>
        Back
      </button>
    </>
  );
}

/** The four parts, with 1,500 more for chat on demand. */
function GrowingParts() {
  const [extra, setExtra] = useState(0);
  return (
    <>
      <UsageMeter
        title="Credits"
        total={10_000}
        used={PARTS.map((part) =>
          part.id === "chat" ? { ...part, value: part.value + extra } : part,
        )}
      />
      <button type="button" onClick={() => setExtra(1500)}>
        Use
      </button>
    </>
  );
}

describe("UsageMeter", () => {
  it("is a region named by its title, with a meter that reads the exact value", () => {
    renderIn(<UsageMeter title="Credits" total={10_000} used={PARTS} formatQuantity={credits} />);
    expect(screen.getByRole("region", { name: "Credits" })).toBeInTheDocument();
    expect(meter()).toHaveAttribute("aria-valuenow", "6200");
    expect(meter()).toHaveAttribute("aria-valuemax", "10000");
    expect(meter()).toHaveAttribute(
      "aria-valuetext",
      "6,200 of 10,000 credits (62%), 3,800 credits left",
    );
  });

  it("lists every part with its amount and its share of what was used", () => {
    renderIn(<UsageMeter title="Credits" total={10_000} used={PARTS} formatQuantity={credits} />);
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items.map((item) => spoken(item))).toEqual([
      "Chat2,97648%",
      "Deep research1,67427%",
      "Council1,05417%",
      "Writer4968%",
    ]);
  });

  it("draws one part and no legend for a single number", () => {
    renderIn(<UsageMeter title="Searches" total={600} used={212} />);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(document.querySelectorAll(".eulen-usage-meter-segment")).toHaveLength(1);
    expect(screen.getByRole("meter", { name: "Searches" })).toHaveAttribute(
      "aria-valuetext",
      "212 of 600 (35%), 388 left",
    );
  });

  it("leaves out parts that are not amounts and keeps a part of zero in the legend", () => {
    renderIn(
      <UsageMeter
        title="Credits"
        total={100}
        used={[
          { id: "a", label: "A", value: 40 },
          { id: "b", label: "B", value: Number.NaN },
          { id: "c", label: "C", value: -3 },
          { id: "d", label: "D", value: 0 },
        ]}
      />,
    );
    const labels = screen.getAllByRole("listitem").map((item) => item.firstChild?.nextSibling);
    expect(labels.map((label) => label?.textContent)).toEqual(["A", "D"]);
    expect(meter()).toHaveAttribute("aria-valuenow", "40");
  });

  it("stacks the parts from the start edge, each ending where the parts so far reach", () => {
    renderIn(<UsageMeter title="Credits" total={10_000} used={PARTS} />);
    const ends = Object.fromEntries(
      [...document.querySelectorAll<HTMLElement>(".eulen-usage-meter-segment")].map((segment) => [
        segment.dataset["partId"],
        Number(segment.style.getPropertyValue("--end")),
      ]),
    );
    expect(ends).toEqual({ chat: 0.2976, research: 0.465, council: 0.5704, writer: 0.62 });
    // Drawn last part first, so the earlier parts lie on top.
    expect(
      [...document.querySelectorAll<HTMLElement>(".eulen-usage-meter-segment")].map(
        (segment) => segment.dataset["partId"],
      ),
    ).toEqual(["writer", "council", "research", "chat"]);
  });

  it("forecasts the day the allowance runs out, with even use marked", () => {
    renderIn(
      <UsageMeter
        title="Credits"
        total={10_000}
        used={6200}
        formatQuantity={credits}
        startsAt={START}
        resetsAt={RESET}
        now={NOW}
      />,
    );
    expect(screen.getByText("At this pace you run out around Dec 14")).toBeInTheDocument();
    const projection = document.querySelector<HTMLElement>(".eulen-usage-meter-projection");
    expect(projection).toHaveAttribute("data-runs-out", "");
    expect(Number(projection?.style.getPropertyValue("--end"))).toBe(1);
    const pace = document.querySelector<HTMLElement>(".eulen-usage-meter-pace");
    expect(Number(pace?.style.getPropertyValue("--at"))).toBeCloseTo(17.5 / 30, 5);
    expect(screen.getByText("Resets in 13 days")).toBeInTheDocument();
  });

  it("says where the period lands when it stays within the allowance", () => {
    renderIn(
      <UsageMeter
        title="Credits"
        total={10_000}
        used={3000}
        formatQuantity={credits}
        startsAt={START}
        resetsAt={RESET}
        now={NOW}
      />,
    );
    // 3,000 over 17.5 of 30 days lands at 5,143.
    expect(screen.getByText("On pace for 5,143 credits")).toBeInTheDocument();
    expect(document.querySelector(".eulen-usage-meter-projection")).not.toHaveAttribute(
      "data-runs-out",
    );
  });

  it("forecasts nothing in the first tenth of a period", () => {
    renderIn(
      <UsageMeter
        title="Credits"
        total={10_000}
        used={900}
        startsAt={START}
        resetsAt={RESET}
        now={START + 2 * DAY}
      />,
    );
    expect(document.querySelector(".eulen-usage-meter-projection")).not.toBeInTheDocument();
    expect(document.querySelector(".eulen-usage-meter-pace")).not.toBeInTheDocument();
    expect(screen.queryByText(/pace/)).not.toBeInTheDocument();
  });

  it("forecasts nothing when the forecast is turned off", () => {
    renderIn(
      <UsageMeter
        title="Credits"
        total={10_000}
        used={6200}
        startsAt={START}
        resetsAt={RESET}
        now={NOW}
        forecast={false}
      />,
    );
    expect(document.querySelector(".eulen-usage-meter-projection")).not.toBeInTheDocument();
  });

  it("names the hour, not the day, when a day's allowance runs out", () => {
    const day = Date.UTC(2026, 11, 3);
    renderIn(
      <UsageMeter
        title="Credits"
        total={400}
        used={300}
        startsAt={day}
        resetsAt={day + DAY}
        now={day + DAY / 2}
      />,
    );
    const text = screen.getByText(/At this pace you run out around/).textContent ?? "";
    expect(text).toMatch(/\d{1,2}:\d{2}/);
    expect(screen.getByText("Resets in 12 hours")).toBeInTheDocument();
  });

  it("joins the description and the countdown in one line", () => {
    renderIn(
      <UsageMeter
        title="Credits"
        description="Plus plan"
        total={100}
        used={10}
        resetsAt={NOW + 30 * 60_000}
        now={NOW}
      />,
    );
    expect(screen.getByText("Plus plan · Resets in 30 minutes")).toBeInTheDocument();
  });

  it("near the end: a warning badge and words, never color alone", () => {
    renderIn(<UsageMeter title="Credits" total={100} used={85} />);
    const card = screen.getByRole("region");
    expect(card).toHaveAttribute("data-status", "near");
    expect(document.querySelector(".eulen-usage-meter-share")).toHaveAttribute(
      "data-variant",
      "warning",
    );
    const line = screen.getByText("Close to the end of your allowance");
    expect(line.parentElement).toHaveAttribute("data-tone", "warning");
    expect(line.parentElement?.querySelector("svg")).toBeInTheDocument();
  });

  it("respects a page's own near share", () => {
    renderIn(<UsageMeter title="Credits" total={100} used={85} nearAt={0.9} />);
    expect(screen.getByRole("region")).toHaveAttribute("data-status", "ok");
  });

  it("used up: says so, with nothing left", () => {
    renderIn(<UsageMeter title="Credits" total={100} used={100} formatQuantity={credits} />);
    expect(screen.getByRole("region")).toHaveAttribute("data-status", "full");
    expect(screen.getByText("You’ve used all of your allowance")).toBeInTheDocument();
    expect(screen.getByText("0 credits left")).toBeInTheDocument();
  });

  it("over: the bar ends at the usage, the stretch past the allowance is striped, in warning", () => {
    renderIn(
      <UsageMeter
        title="Credits"
        total={3000}
        used={[
          { id: "a", label: "A", value: 2400 },
          { id: "b", label: "B", value: 1050 },
        ]}
        formatQuantity={credits}
      />,
    );
    expect(screen.getByRole("region")).toHaveAttribute("data-status", "over");
    expect(meter()).toHaveAttribute("aria-valuemax", "3450");
    expect(meter()).toHaveAttribute(
      "aria-valuetext",
      "3,450 of 3,000 credits (115%), 450 credits over",
    );
    const overage = document.querySelector<HTMLElement>(".eulen-usage-meter-overage");
    expect(Number(overage?.style.getPropertyValue("--start"))).toBeCloseTo(3000 / 3450, 5);
    const allowance = document.querySelector<HTMLElement>(".eulen-usage-meter-allowance");
    expect(Number(allowance?.style.getPropertyValue("--at"))).toBeCloseTo(3000 / 3450, 5);
    expect(screen.getByText("Over your allowance by 450 credits")).toBeInTheDocument();
    expect(screen.getByText("450 credits over")).toBeInTheDocument();
    expect(document.querySelector(".eulen-usage-meter-share")).toHaveTextContent("115%");
  });

  it("announces a status that grows more urgent once, heard as a warning", async () => {
    const user = userEvent.setup();
    renderIn(<GrowingStatus />);
    const status = document.querySelector("output");
    expect(status).toHaveTextContent("");

    await user.click(screen.getByRole("button", { name: "Use" }));
    expect(status).toHaveTextContent("Close to the end of your allowance");
    expect(cue).toHaveBeenCalledWith("warning", { emphasis: "subtle" });
    expect(document.querySelector(".eulen-usage-meter-crossing")).not.toBeInTheDocument();

    // 100 of 100: used up, more urgent again.
    cue.mockClear();
    await user.click(screen.getByRole("button", { name: "Use" }));
    expect(status).toHaveTextContent("You’ve used all of your allowance");
    expect(cue).toHaveBeenCalledWith("warning", { emphasis: "subtle" });
  });

  it("crossing the allowance announces it and pulses its line once", async () => {
    const user = userEvent.setup();
    renderIn(<Crossing />);
    expect(document.querySelector(".eulen-usage-meter-allowance")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cross" }));
    expect(document.querySelector("output")).toHaveTextContent("Over your allowance by 20 credits");
    expect(document.querySelectorAll(".eulen-usage-meter-crossing")).toHaveLength(1);
    expect(cue).toHaveBeenCalledWith("warning", { emphasis: "subtle" });

    // Moving back down is quiet.
    cue.mockClear();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(cue).not.toHaveBeenCalledWith("warning", expect.anything());
    expect(document.querySelector("output")).toHaveTextContent("Over your allowance by 20 credits");
  });

  it("says nothing on first draw, even when already over", () => {
    renderIn(<UsageMeter title="Credits" total={100} used={140} />);
    expect(document.querySelector("output")).toHaveTextContent("");
    expect(document.querySelector(".eulen-usage-meter-crossing")).not.toBeInTheDocument();
    expect(cue).not.toHaveBeenCalled();
  });

  it("the headline reads the part pointed at, and the others soften", async () => {
    const user = userEvent.setup();
    renderIn(<UsageMeter title="Credits" total={10_000} used={PARTS} formatQuantity={credits} />);
    const summary = document.querySelector(".eulen-usage-meter-summary");
    await user.hover(screen.getByText("Deep research"));
    expect(summary).toHaveTextContent("1,674Deep research · 27%");
    const dimmed = [...document.querySelectorAll<HTMLElement>("[data-dimmed]")].map(
      (element) => element.dataset["partId"] ?? element.textContent,
    );
    expect(dimmed).toContain("chat");
    expect(dimmed).not.toContain("research");
    await user.unhover(screen.getByRole("list"));
    expect(spoken(summary)).toBe("6,200of 10,000 credits");
  });

  it("rolls the figure, the share and the legend, and only the figure is heard", async () => {
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const user = userEvent.setup();
    renderIn(<GrowingParts />);
    now = 5000;
    await user.click(screen.getByRole("button", { name: "Use" }));
    expect(document.querySelectorAll(".eulen-usage-meter .eulen-rolling-number")).toHaveLength(6);
    const counts = cue.mock.calls.filter(([name]) => name === "count");
    expect(counts).toHaveLength(1);
    expect(counts[0]?.[1]).toEqual({ emphasis: "subtle", direction: "forward" });
  });

  it("shows Arabic-Indic digits and Arabic words in Arabic", () => {
    renderIn(
      <UsageMeter
        title="الأرصدة"
        total={10_000}
        used={6200}
        startsAt={START}
        resetsAt={RESET}
        now={NOW}
      />,
      "ar",
    );
    expect(screen.getByRole("meter", { name: "الأرصدة" })).toHaveAttribute(
      "aria-valuetext",
      "٦٬٢٠٠ من أصل ١٠٬٠٠٠ (٦٢٪؜)، ويتبقى ٣٬٨٠٠",
    );
    expect(screen.getByText(/^بهذا المعدل ينفد رصيدك نحو/)).toBeInTheDocument();
    expect(screen.getByText("تتجدد بعد ١٣ يومًا")).toBeInTheDocument();
  });

  it("uses Arabic plural forms for the countdown", () => {
    const cases: [number, string][] = [
      [1, "تتجدد بعد يوم"],
      [2, "تتجدد بعد يومين"],
      [3, "تتجدد بعد ٣ أيام"],
      [11, "تتجدد بعد ١١ يومًا"],
    ];
    for (const [days, text] of cases) {
      const { unmount } = renderIn(
        <UsageMeter title="الأرصدة" total={10} used={1} resetsAt={NOW + days * DAY} now={NOW} />,
        "ar",
      );
      expect(screen.getByText(text)).toBeInTheDocument();
      unmount();
    }
  });

  describe("history", () => {
    const columns = [
      { id: "mon", label: "Monday", value: 100 },
      { id: "tue", label: "Tuesday", value: 400 },
      { id: "wed", label: "Wednesday", value: 0 },
      { id: "thu", label: "Thursday", value: null },
    ];

    it("lists every column in words, marks those above even use, and stubs those to come", () => {
      renderIn(
        <UsageMeter
          title="Credits"
          total={800}
          used={500}
          formatQuantity={credits}
          history={{ label: "Each day", columns }}
        />,
      );
      const list = screen.getByRole("list", { name: "Each day. Even use: 200 credits a day" });
      expect(
        within(list)
          .getAllByRole("listitem")
          .map((item) => item.getAttribute("aria-label")),
      ).toEqual([
        "Monday: 100 credits",
        "Tuesday: 400 credits, above even use",
        "Wednesday: 0 credits",
        "Thursday: not yet",
      ]);
      const tue = list.querySelector('[data-column-id="tue"]');
      expect(tue).toHaveAttribute("data-above", "");
      expect(list.querySelector('[data-column-id="thu"]')).toHaveAttribute("data-upcoming", "");
      const even = document.querySelector<HTMLElement>(".eulen-usage-meter-even");
      expect(Number(even?.style.getPropertyValue("--at"))).toBe(0.5);
    });

    it("takes a page's own even-use line, or none", () => {
      const { unmount } = renderIn(
        <UsageMeter
          title="Credits"
          total={800}
          used={500}
          history={{ label: "Each day", columns, allowance: 400, unit: "week" }}
        />,
      );
      expect(screen.getByText("Even use: 400 a week")).toBeInTheDocument();
      unmount();
      renderIn(
        <UsageMeter
          title="Credits"
          total={800}
          used={500}
          history={{ label: "Each day", columns, allowance: false }}
        />,
      );
      expect(document.querySelector(".eulen-usage-meter-even")).not.toBeInTheDocument();
      expect(screen.getByRole("list", { name: "Each day" })).toBeInTheDocument();
    });

    it("is one tab stop; the arrows follow the reading direction and the header reads the column", async () => {
      const user = userEvent.setup();
      renderIn(
        <UsageMeter
          title="Credits"
          total={800}
          used={500}
          formatQuantity={credits}
          history={{ label: "Each day", columns }}
        />,
      );
      await user.tab();
      expect(document.activeElement).toHaveAttribute("data-column-id", "mon");
      await user.keyboard("{ArrowRight}");
      expect(document.activeElement).toHaveAttribute("data-column-id", "tue");
      const header = document.querySelector(".eulen-usage-meter-history-header");
      expect(header).toHaveTextContent("Tuesday400 credits");
      await user.keyboard("{End}");
      expect(document.activeElement).toHaveAttribute("data-column-id", "thu");
      expect(header).toHaveTextContent("ThursdayNot yet");
      await user.keyboard("{Home}");
      expect(document.activeElement).toHaveAttribute("data-column-id", "mon");
      await user.tab();
      expect(header).toHaveTextContent("Each dayEven use: 200 credits a day");
    });

    it("turns the arrows around in Arabic", async () => {
      const user = userEvent.setup();
      renderIn(
        <UsageMeter
          title="الأرصدة"
          total={800}
          used={500}
          history={{ label: "كل يوم", columns }}
        />,
        "ar",
      );
      await user.tab();
      await user.keyboard("{ArrowLeft}");
      expect(document.activeElement).toHaveAttribute("data-column-id", "tue");
    });
  });

  describe("limits", () => {
    const limits = [
      { id: "seats", label: "Seats", used: 5, total: 5 },
      { id: "keys", label: "Keys", used: 3, total: 10 },
      {
        id: "storage",
        label: "Storage",
        used: 41.5,
        total: 50,
        format: { style: "unit", unit: "gigabyte", maximumFractionDigits: 1 } as const,
      },
      { id: "projects", label: "Projects", used: 12, total: null },
    ];

    it("draws small whole caps as pips, others as a track, and no cap as words", () => {
      renderIn(<UsageMeter title="Workspace" total={250} used={96} limits={limits} />);
      const shapes = [...document.querySelectorAll<HTMLElement>(".eulen-usage-meter-limit")].map(
        (limit) => limit.dataset["shape"],
      );
      expect(shapes).toEqual(["pips", "pips", "track", "unlimited"]);
      const seats = document.querySelectorAll(".eulen-usage-meter-limit")[0];
      expect(seats?.querySelectorAll(".eulen-usage-meter-pip")).toHaveLength(5);
      expect(seats?.querySelectorAll(".eulen-usage-meter-pip[data-filled]")).toHaveLength(5);
      expect(screen.getByText("Unlimited", { exact: false })).toHaveTextContent("12 · Unlimited");
    });

    it("names each capped meter and says when it is near, full or over, in words", () => {
      renderIn(
        <UsageMeter
          title="Workspace"
          total={250}
          used={96}
          limits={[...limits, { id: "groups", label: "Groups", used: 7, total: 6 }]}
        />,
      );
      expect(screen.getByRole("meter", { name: "Seats" })).toHaveAttribute(
        "aria-valuetext",
        "5 of 5, Full",
      );
      expect(screen.getByRole("meter", { name: "Keys" })).toHaveAttribute(
        "aria-valuetext",
        "3 of 10",
      );
      expect(screen.getByRole("meter", { name: "Storage" })).toHaveAttribute(
        "aria-valuetext",
        "41.5 of 50 GB, Almost full",
      );
      expect(screen.getByRole("meter", { name: "Groups" })).toHaveAttribute(
        "aria-valuetext",
        "7 of 6, Over",
      );
      expect(screen.getByRole("meter", { name: "Groups" })).toHaveAttribute("aria-valuemax", "7");
      expect(screen.queryByRole("meter", { name: "Projects" })).not.toBeInTheDocument();
    });
  });

  describe("footer", () => {
    it("receives the meter's state", () => {
      const footer = vi.fn<(state: UsageMeterState) => ReactNode>(() => (
        <button type="button">Next</button>
      ));
      renderIn(
        <UsageMeter
          title="Credits"
          total={10_000}
          used={6200}
          startsAt={START}
          resetsAt={RESET}
          now={NOW}
          footer={footer}
        />,
      );
      expect(screen.getByRole("button", { name: "Next" })).toBeInTheDocument();
      expect(footer).toHaveBeenLastCalledWith(
        expect.objectContaining({
          status: "ok",
          used: 6200,
          total: 10_000,
          remaining: 3800,
          overage: 0,
          share: 0.62,
          forecast: expect.objectContaining({ runsOutAt: expect.any(Date) }),
        }),
      );
    });
  });

  describe("loading", () => {
    it("holds the place of values not yet here, and announces loading once", () => {
      renderIn(<UsageMeter title="Credits" status="pending" />);
      expect(screen.getByRole("region")).toHaveAttribute("aria-busy", "true");
      expect(screen.queryByRole("meter")).not.toBeInTheDocument();
      expect(document.querySelector(".eulen-usage-meter-first-load")).toHaveTextContent("Loading");
      expect(document.querySelector("output")).toHaveTextContent("Loading");
    });

    it("dims values already shown, then announces them once they arrive", () => {
      const { rerender } = renderIn(
        <UsageMeter title="Credits" total={100} used={40} status="pending" />,
      );
      expect(screen.getByRole("region")).toHaveAttribute("data-pending", "");
      expect(document.querySelector("output")).toHaveTextContent("Loading");
      rerender(
        <I18nProvider locale="en">
          <div dir="ltr">
            <UsageMeter title="Credits" total={100} used={90} />
          </div>
        </I18nProvider>,
      );
      expect(screen.getByRole("region")).not.toHaveAttribute("data-pending");
      expect(document.querySelector("output")).toHaveTextContent(
        "90 of 100 (90%), 10 left. Close to the end of your allowance",
      );
    });
  });

  it("ticks its own clock each minute when the page gives none", () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    vi.setSystemTime(RESET - 61 * 60_000);
    renderIn(<UsageMeter title="Credits" total={100} used={10} resetsAt={RESET} />);
    expect(screen.getByText("Resets in 2 hours")).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(2 * 60_000);
    });
    expect(screen.getByText("Resets in 59 minutes")).toBeInTheDocument();
  });
});
