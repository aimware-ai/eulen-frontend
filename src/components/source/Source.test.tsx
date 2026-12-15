import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { SourceChip, SourceList } = await import("./index");

beforeEach(() => {
  cue.mockClear();
});

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

const SOURCES = [
  { id: "1", label: "1", title: "Chilling Injury of Grapefruit", page: 14, quote: "pits form" },
  { id: "2", label: "2", title: "Cell Biology, 3rd edition", page: null },
];

describe("SourceList", () => {
  it("lists each source with its number, title and page, under its heading", () => {
    renderIn(<SourceList sources={SOURCES} />);
    const list = screen.getByRole("region", { name: "Sources" });
    expect(list).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Page 14")).toBeInTheDocument();
    expect(screen.getByText("pits form")).toBeInTheDocument();
    // Read only without `onOpen`: no buttons, no highlight.
    expect(screen.queryByRole("button")).toBeNull();
    expect(document.querySelector(".eulen-highlight")).toBeNull();
  });

  it("opens a source's passage from its row, with `open`, and slides one highlight between rows", async () => {
    const onOpen = vi.fn<(id: string) => void>();
    renderIn(<SourceList sources={SOURCES} onOpen={onOpen} />);
    await userEvent.click(screen.getByRole("button", { name: "Cell Biology, 3rd edition" }));
    expect(onOpen).toHaveBeenCalledWith("2");
    expect(cue).toHaveBeenCalledWith("open", { input: "mouse", emphasis: "subtle" });
    expect(document.querySelectorAll(".eulen-highlight")).toHaveLength(1);
  });

  it("draws nothing for an answer with no sources", () => {
    const { container } = renderIn(<SourceList sources={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("keeps a page's own digits in Arabic", () => {
    renderIn(<SourceList sources={SOURCES} />, "ar");
    expect(screen.getByRole("region", { name: "المصادر" })).toBeInTheDocument();
    expect(screen.getByText("صفحة 14")).toBeInTheDocument();
  });
});

describe("SourceChip", () => {
  it("is one button named by what it shows, and opens its source", async () => {
    const onOpen = vi.fn<() => void>();
    renderIn(<SourceChip label="2" title="Cell Biology" page={41} onOpen={onOpen} />);
    const chip = screen.getByRole("button", { name: "2 Cell Biology Page 41" });
    await userEvent.click(chip);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(cue).toHaveBeenCalledWith("open", { input: "mouse", emphasis: "subtle" });
  });
});
