import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Locale } from "../../lib/i18n/locales";

const cue = vi.fn<(name: string, options?: { direction?: string; emphasis?: string }) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue }));

const { Slider } = await import("./Slider");

function renderIn(ui: ReactNode, locale: Locale = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

beforeEach(() => {
  cue.mockClear();
});

describe("Slider", () => {
  it("is a slider named by its label and described by its hint, with its value and range", () => {
    renderIn(<Slider label="Volume" description="For sounds only." defaultValue={60} />);
    const thumb = screen.getByRole("slider", { name: "Volume" });
    expect(thumb).toHaveAccessibleDescription("For sounds only.");
    expect(thumb).toHaveAttribute("aria-valuenow", "60");
    expect(thumb).toHaveAttribute("aria-valuetext", "60");
    expect(thumb).toHaveAttribute("min", "0");
    expect(thumb).toHaveAttribute("max", "100");
    expect(thumb).toHaveAttribute("type", "range");
  });

  it("shows the live value at the end of the label line, hidden from assistive technology", () => {
    const { container } = renderIn(<Slider label="Volume" defaultValue={60} />);
    const value = container.querySelector(".eulen-slider-value");
    expect(value).toHaveTextContent("60");
    expect(value).toHaveAttribute("aria-hidden", "true");
  });

  it("writes its value in the format and digits of the interface", () => {
    const format = { style: "percent", maximumFractionDigits: 0 } as const;
    const { container } = renderIn(
      <Slider label="الشفافية" defaultValue={0.6} min={0} max={1} step={0.01} format={format} />,
      "ar",
    );
    // CLDR writes the Arabic percent sign with the letter mark that keeps it beside its number.
    const written = new Intl.NumberFormat("ar-u-nu-arab", format).format(0.6);
    expect(written).toMatch(/^٦٠٪/);
    expect(container.querySelector(".eulen-slider-value")).toHaveTextContent(written);
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuetext", written);
  });

  it("names each thumb of a range, and writes the range as one span", () => {
    const format = { style: "currency", currency: "USD", maximumFractionDigits: 0 } as const;
    const { container } = renderIn(
      <Slider label="Price" defaultValue={[200, 750]} max={1000} step={10} format={format} />,
    );
    const [low, high] = screen.getAllByRole("slider");
    expect(low).toHaveAccessibleName("Price, minimum");
    expect(high).toHaveAccessibleName("Price, maximum");
    expect(low).toHaveAttribute("aria-valuetext", "$200");
    expect(container.querySelector(".eulen-slider-value")).toHaveTextContent("$200 – $750");
  });

  it("names a range's thumbs in Arabic", () => {
    renderIn(<Slider label="السعر" defaultValue={[2, 8]} max={10} />, "ar");
    expect(screen.getAllByRole("slider")[0]).toHaveAccessibleName("السعر، الحد الأدنى");
  });

  it("steps with the arrow keys and by ten steps with Page Up, sounding count with its direction", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: number) => void>();
    renderIn(<Slider label="Volume" defaultValue={60} onValueChange={onValueChange} />);
    const thumb = screen.getByRole("slider");
    await user.tab();
    expect(thumb).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenLastCalledWith(61, expect.anything());
    expect(cue).toHaveBeenLastCalledWith("count", { emphasis: "subtle", direction: "forward" });
    await user.keyboard("{PageDown}");
    expect(onValueChange).toHaveBeenLastCalledWith(51, expect.anything());
    expect(cue).toHaveBeenLastCalledWith("count", { emphasis: "subtle", direction: "back" });
    await user.keyboard("{End}");
    expect(thumb).toHaveAttribute("aria-valuenow", "100");
  });

  it("follows the page's value when the page holds it", () => {
    const view = renderIn(<Slider label="Volume" value={60} />);
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "60");
    view.rerender(
      <I18nProvider locale="en">
        <Slider label="Volume" value={30} />
      </I18nProvider>,
    );
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "30");
  });

  it("writes its value in the page's own words, shown and read alike", () => {
    const words = ["Easy", "Medium", "Hard"];
    const { container } = renderIn(
      <Slider
        label="Difficulty"
        defaultValue={2}
        min={1}
        max={3}
        getValueText={(value) => words[value - 1] ?? ""}
      />,
    );
    expect(container.querySelector(".eulen-slider-value")).toHaveTextContent("Medium");
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuetext", "Medium");
  });

  it("writes a range in words as one span, each thumb read in its own words", () => {
    const words = ["Easy", "Medium", "Hard"];
    const { container } = renderIn(
      <Slider
        label="Difficulty"
        defaultValue={[1, 3]}
        min={1}
        max={3}
        getValueText={(value) => words[value - 1] ?? ""}
      />,
    );
    expect(container.querySelector(".eulen-slider-value")).toHaveTextContent("Easy – Hard");
    expect(screen.getAllByRole("slider")[1]).toHaveAttribute("aria-valuetext", "Hard");
  });

  it("takes an aria-label and shows no value line without a label", () => {
    const { container } = renderIn(<Slider aria-label="Volume" defaultValue={10} />);
    expect(screen.getByRole("slider", { name: "Volume" })).toBeInTheDocument();
    expect(container.querySelector(".eulen-slider-value")).toBeNull();
  });

  it("runs vertically when asked", () => {
    renderIn(<Slider label="Session" orientation="vertical" defaultValue={25} size="lg" />);
    const thumb = screen.getByRole("slider");
    expect(thumb).toHaveAttribute("aria-orientation", "vertical");
    expect(thumb.closest(".eulen-slider")).toHaveAttribute("data-size", "lg");
  });

  it("cannot be reached or moved when disabled, and stays quiet", async () => {
    const user = userEvent.setup();
    renderIn(<Slider label="Volume" defaultValue={40} disabled />);
    const thumb = screen.getByRole("slider");
    expect(thumb).toBeDisabled();
    await user.tab();
    expect(thumb).not.toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(thumb).toHaveAttribute("aria-valuenow", "40");
    expect(cue).not.toHaveBeenCalled();
  });

  it("submits its value under its name", async () => {
    const user = userEvent.setup();
    let submitted: FormData | null = null;
    renderIn(
      <form
        aria-label="Sound"
        onSubmit={(event) => {
          event.preventDefault();
          submitted = new FormData(event.currentTarget);
        }}
      >
        <Slider label="Volume" name="volume" defaultValue={40} />
        <button type="submit">Save</button>
      </form>,
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(submitted!.get("volume")).toBe("40");
  });
});
