import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";
import type { SplitBarSegment } from "./split";

const cue = vi.fn<(name: string, options?: { direction?: string; emphasis?: string }) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { SplitBar, LEGEND_LIMIT } = await import("./SplitBar");

beforeEach(() => {
  cue.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function renderIn(ui: ReactNode, locale: Locale = "en") {
  const wrap = (node: ReactNode) => (
    <I18nProvider locale={locale}>
      <div dir={locale === "ar" ? "rtl" : "ltr"}>{node}</div>
    </I18nProvider>
  );
  const result = render(wrap(ui));
  return { ...result, rerender: (node: ReactNode) => result.rerender(wrap(node)) };
}

const tickets = (value: number) =>
  `${new Intl.NumberFormat("en").format(value)} ${value === 1 ? "ticket" : "tickets"}`;

const CHANNELS: SplitBarSegment[] = [
  { id: "email", label: "Email", value: 500 },
  { id: "chat", label: "Chat", value: 300 },
  { id: "phone", label: "Phone", value: 200 },
];

const EMPTY = { message: "Nothing yet." };

const bar = () => screen.getByRole("list", { name: "Channels" });
const legend = () => screen.getByRole("list", { name: "Parts of Channels" });
const toggle = (name: RegExp) => within(legend()).getByRole("button", { name });
const segment = (id: string) => {
  const element = document.querySelector(`[data-segment-id="${id}"]`);
  if (!(element instanceof HTMLElement)) throw new Error(`no segment ${id}`);
  return element;
};
const entries = () => within(legend()).getAllByRole("button");
const readout = () => document.querySelector(".eulen-split-bar-readout-slot");
const status = () => document.querySelector("output");

/** A bar whose parts turned off are held by the page, with a way to bring them back. */
function Controlled() {
  const [hidden, setHidden] = useState<string[]>(["chat"]);
  return (
    <>
      <SplitBar
        title="Channels"
        segments={CHANNELS}
        hidden={hidden}
        onHiddenChange={setHidden}
        empty={EMPTY}
      />
      <button type="button" onClick={() => setHidden([])}>
        Reset
      </button>
    </>
  );
}

/** What an element says, without the drawings hidden from assistive technology. */
function spoken(element: Element | null): string {
  const copy = element?.cloneNode(true);
  if (!(copy instanceof Element)) return "";
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
  return copy.textContent ?? "";
}

describe("SplitBar", () => {
  it("names the bar by its title, says the total, and reads each part in words", () => {
    renderIn(
      <SplitBar
        title="Channels"
        totalLabel="All tickets"
        segments={CHANNELS}
        formatQuantity={tickets}
        empty={EMPTY}
      />,
    );
    const items = within(bar()).getAllByRole("listitem");
    expect(items.map((item) => item.getAttribute("aria-label"))).toEqual([
      "Email: 50.0%, 500 tickets of 1,000 tickets",
      "Chat: 30.0%, 300 tickets of 1,000 tickets",
      "Phone: 20.0%, 200 tickets of 1,000 tickets",
    ]);
    expect(bar()).toHaveAccessibleDescription("All tickets: 1,000 tickets");
    expect(screen.getByRole("figure", { name: "Channels" })).toBeInTheDocument();
  });

  it("ends each part where the shares so far end, earlier parts on top", () => {
    renderIn(<SplitBar title="Channels" segments={CHANNELS} empty={EMPTY} />);
    expect(segment("email").style.getPropertyValue("--end")).toBe("0.5");
    expect(segment("chat").style.getPropertyValue("--end")).toBe("0.8");
    expect(segment("phone").style.getPropertyValue("--end")).toBe("1");
    expect(segment("phone")).toHaveAttribute("data-to-end");
    expect(Number(segment("email").style.getPropertyValue("--layer"))).toBeGreaterThan(
      Number(segment("phone").style.getPropertyValue("--layer")),
    );
  });

  it("lists a part of zero at 0% without drawing it, and leaves out negative and invalid values", () => {
    renderIn(
      <SplitBar
        title="Channels"
        segments={[
          ...CHANNELS,
          { id: "social", label: "Social", value: 0 },
          { id: "refunds", label: "Refunds", value: -40 },
          { id: "broken", label: "Broken", value: Number.NaN },
        ]}
        empty={EMPTY}
      />,
    );
    expect(within(bar()).getAllByRole("listitem")).toHaveLength(3);
    expect(segment("social")).toHaveAttribute("aria-hidden", "true");
    expect(segment("social")).not.toHaveAttribute("tabindex");
    expect(toggle(/Social/)).toHaveTextContent("Social0.0%");
    expect(screen.queryByText("Refunds")).not.toBeInTheDocument();
    expect(screen.queryByText("Broken")).not.toBeInTheDocument();
    expect(bar()).toHaveAccessibleDescription("Total: 1,000");
  });

  it("writes a share above zero but under a tenth of a percent as 'under 0.1%'", () => {
    renderIn(
      <SplitBar
        title="Channels"
        segments={[
          { id: "a", label: "Most", value: 99_999 },
          { id: "b", label: "Few", value: 1 },
        ]}
        empty={EMPTY}
      />,
    );
    expect(toggle(/Few/)).toHaveTextContent("Fewunder 0.1%");
  });

  it("turns a part off from the legend: the rest stretch, the total follows, and it is said", async () => {
    const user = userEvent.setup();
    const onHiddenChange = vi.fn<(hidden: string[]) => void>();
    renderIn(
      <SplitBar
        title="Channels"
        segments={CHANNELS}
        formatQuantity={tickets}
        onHiddenChange={onHiddenChange}
        empty={EMPTY}
      />,
    );
    expect(toggle(/Email/)).toHaveAttribute("aria-pressed", "true");
    await user.click(toggle(/Email/));
    expect(onHiddenChange).toHaveBeenLastCalledWith(["email"]);
    expect(toggle(/Email/)).toHaveAttribute("aria-pressed", "false");
    expect(toggle(/Email/)).toHaveTextContent("EmailOff");
    expect(toggle(/Chat/)).toHaveTextContent("Chat60.0%");
    expect(segment("email")).toHaveAttribute("aria-hidden", "true");
    expect(segment("email").style.getPropertyValue("--end")).toBe("0");
    expect(segment("chat").style.getPropertyValue("--end")).toBe("0.6");
    expect(within(bar()).getAllByRole("listitem")).toHaveLength(2);
    expect(bar()).toHaveAccessibleDescription("Total: 500 tickets");
    expect(status()).toHaveTextContent("Email hidden. Total: 500 tickets");
    expect(cue).toHaveBeenCalledWith("toggle", expect.objectContaining({ direction: "back" }));

    await user.click(toggle(/Email/));
    expect(onHiddenChange).toHaveBeenLastCalledWith([]);
    expect(status()).toHaveTextContent("Email shown. Total: 1,000 tickets");
    expect(cue).toHaveBeenLastCalledWith(
      "toggle",
      expect.objectContaining({ direction: "forward" }),
    );
  });

  it("follows the page's own list of parts turned off", async () => {
    const user = userEvent.setup();
    renderIn(<Controlled />);
    expect(toggle(/Chat/)).toHaveAttribute("aria-pressed", "false");
    expect(toggle(/Email/)).toHaveTextContent("Email71.4%");
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(toggle(/Chat/)).toHaveAttribute("aria-pressed", "true");
  });

  it("with every part off, says so and offers them all back", async () => {
    const user = userEvent.setup();
    renderIn(
      <SplitBar
        title="Channels"
        segments={CHANNELS}
        defaultHidden={["email", "chat"]}
        empty={EMPTY}
      />,
    );
    await user.click(toggle(/Phone/));
    expect(status()).toHaveTextContent("Phone hidden. Every part is hidden");
    expect(screen.getByText("Every part is hidden")).toBeInTheDocument();
    expect(within(bar()).queryAllByRole("listitem")).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Show all" }));
    expect(within(bar()).getAllByRole("listitem")).toHaveLength(3);
    expect(status()).toHaveTextContent("Every part shown. Total: 1,000");
  });

  it("shows the page's empty message and next step when no part is above zero", () => {
    renderIn(
      <SplitBar
        title="Channels"
        segments={[{ id: "a", label: "A", value: 0 }]}
        empty={{ message: "No tickets yet.", action: <button type="button">Open a ticket</button> }}
      />,
    );
    expect(screen.getByText("No tickets yet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open a ticket" })).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("shows the page's failure message and next step, or a general one", () => {
    const { rerender } = renderIn(
      <SplitBar
        title="Channels"
        segments={CHANNELS}
        status="error"
        error={{ message: "Tickets couldn’t load.", action: <button type="button">Retry</button> }}
        empty={EMPTY}
      />,
    );
    expect(screen.getByText("Tickets couldn’t load.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    rerender(<SplitBar title="Channels" segments={CHANNELS} status="error" empty={EMPTY} />);
    expect(screen.getByText("These numbers couldn’t load.")).toBeInTheDocument();
  });

  it("while loading: busy, says Loading once, holds the bar's place, then says the total", () => {
    const { rerender } = renderIn(
      <SplitBar title="Channels" segments={[]} status="pending" empty={EMPTY} />,
    );
    expect(screen.getByRole("figure")).toHaveAttribute("aria-busy", "true");
    expect(document.querySelector(".eulen-split-bar-first-load")).toBeInTheDocument();
    expect(screen.queryByText("Nothing yet.")).not.toBeInTheDocument();
    expect(status()).toHaveTextContent("Loading");
    rerender(<SplitBar title="Channels" segments={CHANNELS} empty={EMPTY} />);
    expect(screen.getByRole("figure")).not.toHaveAttribute("aria-busy");
    expect(status()).toHaveTextContent("Total: 1,000");
  });

  it("is one tab stop; arrows follow the reading direction, Home and End go to either end", async () => {
    const user = userEvent.setup();
    renderIn(<SplitBar title="Channels" segments={CHANNELS} empty={EMPTY} />);
    const items = within(bar()).getAllByRole("listitem");
    expect(items.map((item) => item.tabIndex)).toEqual([0, -1, -1]);
    await user.tab();
    expect(segment("email")).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(segment("chat")).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(segment("phone")).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(segment("phone")).toHaveFocus();
    await user.keyboard("{Home}");
    expect(segment("email")).toHaveFocus();
    await user.keyboard("{End}");
    expect(segment("phone")).toHaveFocus();
    expect(segment("phone").tabIndex).toBe(0);
  });

  it("turns the arrows around in Arabic", async () => {
    const user = userEvent.setup();
    renderIn(<SplitBar title="Channels" segments={CHANNELS} empty={EMPTY} />, "ar");
    await user.tab();
    await user.keyboard("{ArrowLeft}");
    expect(segment("chat")).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(segment("email")).toHaveFocus();
  });

  it("reads the part focused in the readout: name, share, value and total; it widens", async () => {
    const user = userEvent.setup();
    renderIn(
      <SplitBar title="Channels" segments={CHANNELS} formatQuantity={tickets} empty={EMPTY} />,
    );
    expect(readout()).toHaveTextContent("Total");
    await user.tab();
    await user.keyboard("{End}");
    expect(segment("phone")).toHaveAttribute("data-active");
    expect(readout()).toHaveTextContent("Phone20.0%200 tickets of 1,000 tickets");
    expect(Number(segment("phone").style.getPropertyValue("--width"))).toBeGreaterThan(0.2);
    await user.tab();
    // Focus moves on to the legend, whose first entry now holds the highlight.
    expect(toggle(/Email/)).toHaveFocus();
    expect(segment("email")).toHaveAttribute("data-active");
  });

  it("highlights a part when its legend entry is pointed at, and lets go when the pointer leaves", async () => {
    const user = userEvent.setup();
    renderIn(<SplitBar title="Channels" segments={CHANNELS} empty={EMPTY} />);
    await user.hover(toggle(/Chat/));
    expect(segment("chat")).toHaveAttribute("data-active");
    expect(readout()).toHaveTextContent("Chat30.0%300 of 1,000");
    await user.unhover(toggle(/Chat/));
    expect(segment("chat")).not.toHaveAttribute("data-active");
  });

  it("keeps each part's element and moves it to its new share when values change", () => {
    const { rerender } = renderIn(<SplitBar title="Channels" segments={CHANNELS} empty={EMPTY} />);
    const chat = segment("chat");
    rerender(
      <SplitBar
        title="Channels"
        segments={[
          { id: "email", label: "Email", value: 100 },
          { id: "chat", label: "Chat", value: 700 },
          { id: "phone", label: "Phone", value: 200 },
        ]}
        empty={EMPTY}
      />,
    );
    expect(segment("chat")).toBe(chat);
    expect(Number(chat.style.getPropertyValue("--end"))).toBeCloseTo(0.8);
    expect(Number(chat.style.getPropertyValue("--width"))).toBeCloseTo(0.7);
  });

  it("writes values with the page's format, in Arabic words and Arabic-Indic digits", () => {
    renderIn(
      <SplitBar
        title="Channels"
        segments={CHANNELS}
        format={{ style: "unit", unit: "hour" }}
        empty={EMPTY}
      />,
      "ar",
    );
    const label = within(bar()).getAllByRole("listitem")[0]?.getAttribute("aria-label") ?? "";
    expect(label).toContain("Email");
    expect(label).toContain("٥٠٫٠٪");
    expect(label).toContain("من أصل");
    expect(label).toMatch(/٥٠٠/);
    expect(label).not.toMatch(/[0-9]/);
    // The readout is drawn for the eye; each part's name and the summary say the same.
    expect(readout()).toHaveAttribute("aria-hidden", "true");
    expect(spoken(readout()?.parentElement ?? null)).toBe("Channels");
  });

  it("lists the first parts of a long legend, keeps the rest behind a button, and stripes past six", async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 14 }, (_, index) => ({
      id: `p${index}`,
      label: `Part ${index + 1}`,
      value: 20 - index,
    }));
    renderIn(<SplitBar title="Channels" segments={many} defaultHidden={["p12"]} empty={EMPTY} />);
    // Seven, and the one turned off past them, so it can be turned back on.
    expect(entries()).toHaveLength(LEGEND_LIMIT);
    expect(entries().at(-1)).toHaveTextContent("Part 13Off");
    const more = screen.getByRole("button", { name: "Show 6 more" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    await user.click(more);
    expect(entries()).toHaveLength(14);
    expect(screen.getByRole("button", { name: "Show fewer" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(segment("p0")).toHaveAttribute("data-round", "0");
    expect(segment("p6")).toHaveAttribute("data-round", "1");
    expect(segment("p6").style.getPropertyValue("--part-color")).toBe(
      "var(--color-chart-series-1)",
    );
    expect(segment("p12")).toHaveAttribute("data-round", "2");
  });

  it("plays the toggle for a legend press, and the rolling total stays silent for it", async () => {
    const user = userEvent.setup();
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    renderIn(<SplitBar title="Channels" segments={CHANNELS} empty={EMPTY} />);
    now = 5000;
    await user.click(toggle(/Phone/));
    expect(cue.mock.calls.map(([name]) => name)).toEqual(["toggle"]);
  });

  it("shows a part's name and share where both fit, the share alone, or nothing", () => {
    // jsdom lays nothing out: give the bar 600 px and each word 7 px a letter.
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element,
    ) {
      const width = this.classList.contains("eulen-split-bar-bar")
        ? 600
        : this.closest(".eulen-split-bar-measure") && this.childElementCount === 0
          ? (this.textContent?.length ?? 0) * 7
          : 0;
      return DOMRect.fromRect({ width, height: 20 });
    });
    renderIn(
      <SplitBar
        title="Channels"
        segments={[
          { id: "wide", label: "Wide part", value: 80 },
          { id: "mid", label: "Middle part", value: 12 },
          { id: "thin", label: "Thin part", value: 0.5 },
          { id: "rest", label: "Rest", value: 7.5 },
        ]}
        empty={EMPTY}
      />,
    );
    // 80% of 600 px holds "Wide part" and "80.0%"; 12% (72 px) only "12.0%"; 0.5% (3 px, held at 6) nothing.
    expect(segment("wide")).toHaveAttribute("data-fit", "full");
    expect(segment("mid")).toHaveAttribute("data-fit", "share");
    expect(segment("thin")).toHaveAttribute("data-fit", "none");
    expect(Number(segment("thin").style.getPropertyValue("--width"))).toBeCloseTo(6 / 600);
    act(() => {
      segment("mid").focus();
    });
    // Highlighted, it widens until its name fits.
    expect(segment("mid")).toHaveAttribute("data-fit", "full");
  });

  it("leaves the legend out when asked, keeping every part in the bar", () => {
    renderIn(<SplitBar title="Channels" segments={CHANNELS} legend={false} empty={EMPTY} />);
    expect(screen.queryByRole("list", { name: "Parts of Channels" })).not.toBeInTheDocument();
    expect(within(bar()).getAllByRole("listitem")).toHaveLength(3);
  });

  it("fills the bar with a single part", () => {
    renderIn(
      <SplitBar title="Channels" segments={[{ id: "a", label: "Only", value: 4 }]} empty={EMPTY} />,
    );
    expect(segment("a").style.getPropertyValue("--width")).toBe("1");
    expect(segment("a").getAttribute("aria-label")).toBe("Only: 100.0%, 4 of 4");
  });
});
