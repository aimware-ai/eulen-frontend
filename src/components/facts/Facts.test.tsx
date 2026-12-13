import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";

const cue = vi.fn<(name: string, options?: { direction?: string; emphasis?: string }) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { Facts } = await import("./Facts");

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

describe("Facts", () => {
  it("is a description list of labels and values, leaving out facts that do not apply", () => {
    const { container } = renderIn(
      <Facts
        aria-label="Plus includes"
        facts={[
          { id: "schedule", label: "Schedule", value: "Every day at 9:00 AM" },
          false,
          null,
          { id: "zone", label: "Time zone", value: "Asia/Riyadh", dir: "ltr" },
        ]}
      />,
    );
    const list = container.querySelector("dl");
    if (list === null) throw new Error("No description list");
    expect(list).toHaveAttribute("aria-label", "Plus includes");
    expect(list).toHaveAttribute("data-layout", "rows");
    expect(
      within(list)
        .getAllByRole("term")
        .map((term) => term.textContent),
    ).toEqual(["Schedule", "Time zone"]);
    const values = within(list).getAllByRole("definition");
    expect(values.map((value) => value.textContent)).toEqual([
      "Every day at 9:00 AM",
      "Asia/Riyadh",
    ]);
    // The value reads left to right in a span of its own; the cell keeps the page's direction.
    expect(values[1]).not.toHaveAttribute("dir");
    expect(values[1]?.firstElementChild).toHaveAttribute("dir", "ltr");
    expect(values[0]?.firstElementChild).toBeNull();
  });

  it("renders nothing when no fact applies", () => {
    const { container } = renderIn(<Facts facts={[false, null]} />);
    expect(container.querySelector("dl")).toBeNull();
  });

  it("writes a number in the interface's digits, read whole, and rolls it silently when it changes", () => {
    const { rerender } = renderIn(
      <Facts
        layout="figures"
        facts={[
          { id: "actions", label: "Actions", value: 1204 },
          { id: "credits", label: "Credits", value: 12.25, format: { maximumFractionDigits: 1 } },
        ]}
      />,
      "ar",
    );
    const figures = screen.getAllByRole("definition");
    // The drawn digits are hidden; the exact value is what is read.
    expect(figures[0]?.querySelector(".eulen-visually-hidden")?.textContent).toBe("١٬٢٠٤");
    expect(figures[1]?.querySelector(".eulen-visually-hidden")?.textContent).toBe("١٢٫٣");
    expect(figures[0]?.querySelector("[aria-hidden='true']")).not.toBeNull();
    rerender(
      <I18nProvider locale="ar">
        <Facts layout="figures" facts={[{ id: "actions", label: "Actions", value: 1300 }]} />
      </I18nProvider>,
    );
    expect(
      screen.getByRole("definition").querySelector(".eulen-visually-hidden")?.textContent,
    ).toBe("١٬٣٠٠");
    expect(cue).not.toHaveBeenCalled();
  });

  it("resolves each label's and value's direction from its own words, inside cells in the page's", () => {
    renderIn(
      <Facts facts={[{ id: "owner", label: "المالك", value: "Lina", dir: "auto" }]} />,
      "ar",
    );
    for (const cell of [screen.getByRole("term"), screen.getByRole("definition")]) {
      expect(cell).not.toHaveAttribute("dir");
      expect(cell.firstElementChild).toHaveAttribute("dir", "auto");
    }
  });
});
