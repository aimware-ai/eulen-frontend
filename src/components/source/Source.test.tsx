import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { SourceListProps } from "./index";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { SourceChip, SourceList, SourcePanel } = await import("./index");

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

/** The list as a screen holds it: closed until opened. */
function Listing({ expanded = false, ...props }: Partial<SourceListProps>) {
  const [open, setOpen] = useState(expanded);
  return <SourceList sources={SOURCES} {...props} expanded={open} onExpandedChange={setOpen} />;
}

const RETRACTED = SOURCES.map((source) => ({ ...source, retracted: source.id === "2" }));

describe("a retracted paper", () => {
  it("is said on the closed line, and beside its own title alone once opened", async () => {
    renderIn(<Listing sources={RETRACTED} onOpen={vi.fn<(id: string) => void>()} />);
    await userEvent.click(screen.getByRole("button", { name: "2 sources, 1 retracted" }));
    const [first, second] = screen.getAllByRole("listitem");
    expect(first).not.toHaveTextContent("Retracted paper");
    expect(second).toHaveTextContent("Retracted paper");
    // Reached by its button alone, a source still says it.
    expect(
      screen.getByRole("button", { name: "Cell Biology, 3rd edition" }),
    ).toHaveAccessibleDescription("Retracted paper");
    expect(
      screen.getByRole("button", { name: "Chilling Injury of Grapefruit" }),
    ).not.toHaveAccessibleDescription();
  });

  it.each([
    [1, 1, "مصدر واحد مسحوب"],
    [2, 1, "مصدران، أحدهما مسحوب"],
    [2, 2, "مصدران، كلاهما مسحوب"],
    [5, 2, "٥ مصادر، منها مصدران مسحوبان"],
    [12, 3, "١٢ مصدرًا، منها ٣ مصادر مسحوبة"],
  ])("counts %i sources, %i retracted, as Arabic does", (count, retracted, words) => {
    const sources = Array.from({ length: count }, (_, index) => ({
      id: String(index),
      title: "Cell Biology",
      retracted: index < retracted,
    }));
    renderIn(<Listing sources={sources} />, "ar");
    expect(screen.getByRole("button", { name: words })).toBeInTheDocument();
  });

  it("opened by itself, says what that means; any other source says nothing of it", () => {
    const panel = {
      title: "Cell Biology",
      quote: "pits form",
      picture: { status: "none" },
    } as const;
    const view = renderIn(<SourcePanel {...panel} retracted />);
    expect(
      screen.getByText(/^The paper in this source was retracted after it was published/),
    ).toBeVisible();
    view.unmount();
    renderIn(<SourcePanel {...panel} />);
    expect(screen.queryByText(/retracted/i)).toBeNull();
  });
});

describe("SourceList", () => {
  it("is closed to one line that counts the sources, and opens to all of them", async () => {
    renderIn(<Listing />);
    const list = screen.getByRole("region", { name: "Sources" });
    const line = within(list).getByRole("button", { name: "2 sources" });
    expect(line).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("listitem")).toBeNull();
    await userEvent.click(line);
    expect(line).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Page 14")).toBeInTheDocument();
    expect(screen.getByText("pits form")).toBeInTheDocument();
    // Read only without `onOpen`: the rows are not buttons, and nothing is highlighted.
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(document.querySelector(".eulen-highlight")).toBeNull();
  });

  it("closes from the list's foot, giving focus and the view back to the line that opens it", async () => {
    const scrolled = vi.fn<(options?: ScrollIntoViewOptions) => void>();
    Element.prototype.scrollIntoView = scrolled;
    renderIn(<Listing expanded />);
    await userEvent.click(screen.getByRole("button", { name: "Hide sources" }));
    const line = screen.getByRole("button", { name: "2 sources" });
    expect(line).toHaveAttribute("aria-expanded", "false");
    expect(line).toHaveFocus();
    expect(scrolled.mock.contexts).toEqual([line]);
    expect(cue).toHaveBeenCalledWith("toggle", {
      emphasis: "subtle",
      direction: "back",
      input: "mouse",
    });
    await waitFor(() => expect(screen.queryByRole("listitem")).toBeNull());
  });

  it("opens a source's passage from its row, with `open`, and slides one highlight between rows", async () => {
    const onOpen = vi.fn<(id: string) => void>();
    renderIn(<Listing expanded onOpen={onOpen} />);
    await userEvent.click(screen.getByRole("button", { name: "Cell Biology, 3rd edition" }));
    expect(onOpen).toHaveBeenCalledWith("2");
    expect(cue).toHaveBeenCalledWith("open", { input: "mouse", emphasis: "subtle" });
    expect(document.querySelectorAll(".eulen-highlight")).toHaveLength(1);
  });

  it("carries the one highlight on to the list's foot, so it never goes out beside it", async () => {
    renderIn(<Listing expanded onOpen={() => undefined} />);
    const highlight = document.querySelector(".eulen-highlight");
    await userEvent.hover(screen.getByRole("button", { name: "Cell Biology, 3rd edition" }));
    expect(highlight).toHaveAttribute("data-visible");
    await userEvent.hover(screen.getByRole("button", { name: "Hide sources" }));
    expect(highlight).toHaveAttribute("data-visible");
  });

  it("draws nothing for an answer with no sources", () => {
    const { container } = renderIn(<Listing sources={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("counts in Arabic's own forms, and keeps a page's own digits", () => {
    renderIn(<Listing expanded />, "ar");
    expect(screen.getByRole("region", { name: "المصادر" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "مصدران" })).toBeInTheDocument();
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
