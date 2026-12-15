import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { History, MessageSquareText, UserPen } from "lucide-react";
import { type ReactNode, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";

const cue = vi.fn<(name: string, options?: { direction?: string; emphasis?: string }) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { Timeline } = await import("./Timeline");
type Point = import("./Timeline").TimelinePoint;

const POINTS: Point[] = [
  {
    id: "c",
    icon: MessageSquareText,
    title: "Eulen’s change",
    at: "2026-12-13T09:41:00Z",
    detail: "You asked: “Make it shorter”",
    note: "Current version",
  },
  { id: "b", icon: UserPen, title: "Your edits", at: "2026-12-12T18:05:00Z" },
  { id: "a", icon: History, title: "Created", at: "2026-12-01T08:00:00Z" },
];

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

function Chooser({ initial = null }: { initial?: string | null }) {
  const [selected, setSelected] = useState<string | null>(initial);
  return (
    <Timeline
      label="Versions"
      points={POINTS}
      selected={selected}
      onSelect={setSelected}
      timeZone="UTC"
    />
  );
}

beforeEach(() => {
  cue.mockClear();
});

describe("Timeline", () => {
  it("is a named list of points, newest first, each a button named by every word it shows", () => {
    renderIn(<Chooser />);
    const list = screen.getByRole("list", { name: "Versions" });
    const buttons = within(list).getAllByRole("button");
    expect(buttons).toHaveLength(3);
    // Its title, time, detail and note, kept apart: the name holds what is seen (WCAG 2.5.3).
    expect(buttons[0]).toHaveAccessibleName(
      "Eulen’s change Dec 13, 2026, 9:41 AM You asked: “Make it shorter” Current version",
    );
    expect(buttons[0]).not.toHaveAttribute("aria-label");
    expect(buttons[0]?.querySelector("time")).toHaveAttribute("datetime", "2026-12-13T09:41:00Z");
    expect(buttons[2]).toHaveAccessibleName("Created Dec 1, 2026, 8:00 AM");
  });

  it("marks the chosen point and sounds a quiet select only when the choice changes", async () => {
    const user = userEvent.setup();
    renderIn(<Chooser initial="c" />);
    const created = screen.getByRole("button", { name: /^Created/ });
    await user.click(created);
    expect(created).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("button", { name: /^Eulen’s change/ })).not.toHaveAttribute(
      "aria-current",
    );
    expect(cue.mock.calls).toEqual([["select", { emphasis: "subtle" }]]);
    await user.click(created);
    expect(cue).toHaveBeenCalledTimes(1);
  });

  it("is one tab stop, on the chosen point, and the arrow keys, Home and End move between points", async () => {
    const user = userEvent.setup();
    renderIn(
      <>
        <button type="button">Before</button>
        <Chooser initial="b" />
      </>,
    );
    const [newest, middle, oldest] = within(screen.getByRole("list")).getAllByRole("button");
    await user.click(screen.getByRole("button", { name: "Before" }));
    await user.tab();
    expect(middle).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(oldest).toHaveFocus();
    // Past the oldest, focus stays.
    await user.keyboard("{ArrowDown}");
    expect(oldest).toHaveFocus();
    await user.keyboard("{Home}");
    expect(newest).toHaveFocus();
    await user.keyboard("{End}");
    expect(oldest).toHaveFocus();
    await user.keyboard("{ArrowUp}{Enter}");
    expect(middle).toHaveAttribute("aria-current", "true");
    // Moving focus chose nothing; Enter chose the point it reached.
    expect(cue).not.toHaveBeenCalled();
    await user.keyboard("{ArrowUp}{Enter}");
    expect(newest).toHaveAttribute("aria-current", "true");
    expect(cue).toHaveBeenCalledWith("select", { emphasis: "subtle" });
    expect(
      within(screen.getByRole("list"))
        .getAllByRole("button")
        .filter((b) => b.tabIndex === 0),
    ).toEqual([newest]);
  });

  it("writes times in the interface's language and digits, in the given time zone", () => {
    renderIn(
      <Timeline
        label="النسخ"
        points={POINTS.slice(1, 2)}
        selected={null}
        onSelect={() => undefined}
        timeZone="Asia/Riyadh"
      />,
      "ar",
    );
    // 18:05 UTC is 21:05 in Riyadh.
    expect(screen.getByRole("button").querySelector("time")?.textContent).toMatch(/٩:٠٥/u);
  });
});
