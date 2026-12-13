import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "mouse" }));

const { ProgressBar } = await import("./index");

function inEnglish(ui: ReactNode) {
  return <I18nProvider locale="en">{ui}</I18nProvider>;
}

beforeEach(() => {
  cue.mockClear();
});

describe("ProgressBar", () => {
  it("is a progress bar named by its label, with the share done in words", () => {
    render(inEnglish(<ProgressBar label="Uploading notes.pdf" value={0.42} />));
    const bar = screen.getByRole("progressbar", { name: "Uploading notes.pdf" });
    expect(bar).toHaveAttribute("aria-valuemin", "0");
    expect(bar).toHaveAttribute("aria-valuemax", "1");
    expect(bar).toHaveAttribute("aria-valuenow", "0.42");
    expect(bar).toHaveAttribute("aria-valuetext", "42%");
    expect(bar.closest(".eulen-progress")).toHaveAttribute("data-status", "working");
  });

  it("never rounds up: 99.6% done reads 99%, and only all of it reads 100%", () => {
    const { rerender } = render(
      inEnglish(<ProgressBar label="Exporting" value={996} max={1000} />),
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "99%");
    rerender(inEnglish(<ProgressBar label="Exporting" value={1000} max={1000} />));
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "100%");
  });

  it("floors the true share, not a binary fraction's error: 0.58 reads 58%, 29 of 100 reads 29%", () => {
    const { rerender } = render(inEnglish(<ProgressBar label="Uploading" value={0.58} />));
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "58%");
    rerender(inEnglish(<ProgressBar label="Uploading" value={29} max={100} />));
    const bar = screen.getByRole("progressbar");
    // The value itself, as reported: no share multiplied back into noise.
    expect(bar).toHaveAttribute("aria-valuenow", "29");
    expect(bar).toHaveAttribute("aria-valuetext", "29%");
    rerender(inEnglish(<ProgressBar label="Uploading" value={518_000} max={7_400_000} />));
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "518000");
  });

  it("holds its values to the track: below zero is none, past the end is all", () => {
    const { rerender } = render(inEnglish(<ProgressBar label="Uploading" value={-3} />));
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    rerender(inEnglish(<ProgressBar label="Uploading" value={4} />));
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
  });

  it("draws nothing it does not know: without a value it is pending, with no value spoken", () => {
    render(inEnglish(<ProgressBar label="Getting your file" value={null} />));
    const bar = screen.getByRole("progressbar", { name: "Getting your file" });
    expect(bar).not.toHaveAttribute("aria-valuenow");
    expect(bar).not.toHaveAttribute("aria-valuetext");
    const root = bar.closest(".eulen-progress");
    expect(root).toHaveAttribute("data-status", "pending");
    expect(root?.querySelector(".eulen-spinner")).not.toBeNull();
    expect(root?.querySelector("[data-shimmer]")).not.toBeNull();
  });

  it("speaks the caller's words for the value when a share is not the clearest", () => {
    render(
      inEnglish(
        <ProgressBar
          label="Uploading slides.pdf"
          value={3.1}
          max={7.4}
          valueText="3.1 of 7.4 MB"
        />,
      ),
    );
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuetext", "3.1 of 7.4 MB");
    expect(bar.closest(".eulen-progress")).toHaveTextContent("3.1 of 7.4 MB");
  });

  it("is described by its detail line, and carries its action", () => {
    render(
      inEnglish(
        <ProgressBar
          label="Uploading notes.pdf"
          value={0.2}
          detail="Keep this page open until it finishes."
          action={<button type="button">Cancel</button>}
        />,
      ),
    );
    expect(screen.getByRole("progressbar")).toHaveAccessibleDescription(
      "Keep this page open until it finishes.",
    );
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
  });

  it("shows its share in Arabic-Indic digits in Arabic", () => {
    render(
      <I18nProvider locale="ar">
        <ProgressBar label="جارٍ الرفع" value={0.42} />
      </I18nProvider>,
    );
    // Intl's Arabic percent ends in a direction mark, which keeps the sign beside its number.
    expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toMatch(/^٤٢٪/);
  });

  it("ends in place: filled on success, said politely and heard once", () => {
    const { rerender } = render(inEnglish(<ProgressBar label="Uploading notes.pdf" value={0.8} />));
    expect(cue).not.toHaveBeenCalled();
    rerender(inEnglish(<ProgressBar label="Uploaded notes.pdf" value={0.8} status="success" />));
    const bar = screen.getByRole("progressbar", { name: "Uploaded notes.pdf" });
    expect(bar).toHaveAttribute("aria-valuenow", "1");
    expect(bar.closest(".eulen-progress")).toHaveAttribute("data-status", "success");
    expect(screen.getByRole("status")).toHaveTextContent("Uploaded notes.pdf");
    expect(screen.getByRole("alert")).toBeEmptyDOMElement();
    expect(cue).toHaveBeenCalledExactlyOnceWith("success", { emphasis: "subtle" });
  });

  it("ends in place on failure: held where it stopped, with the reason said at once", () => {
    const { rerender } = render(inEnglish(<ProgressBar label="Uploading notes.pdf" value={0.6} />));
    rerender(
      inEnglish(
        <ProgressBar
          label="Couldn’t upload notes.pdf"
          value={0.6}
          status="failure"
          detail="Check your connection and try again."
        />,
      ),
    );
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "0.6");
    expect(bar.closest(".eulen-progress")).toHaveAttribute("data-status", "failure");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Couldn’t upload notes.pdf. Check your connection and try again.",
    );
    expect(cue).toHaveBeenCalledExactlyOnceWith("error");
  });

  it("claims no share for a failure before anything was reported", () => {
    const { rerender } = render(
      inEnglish(<ProgressBar label="Uploading notes.pdf" value={null} />),
    );
    rerender(
      inEnglish(<ProgressBar label="Couldn’t upload notes.pdf" value={null} status="failure" />),
    );
    const bar = screen.getByRole("progressbar", { name: "Couldn’t upload notes.pdf" });
    expect(bar).not.toHaveAttribute("aria-valuenow");
    expect(bar).not.toHaveAttribute("aria-valuetext");
    expect(bar.closest(".eulen-progress")).toHaveAttribute("data-status", "failure");
  });

  it("sounds `loading` and says so when work starts again after it ended", () => {
    const { rerender } = render(
      inEnglish(<ProgressBar label="Couldn’t upload" value={0.6} status="failure" />),
    );
    rerender(inEnglish(<ProgressBar label="Uploading" value={0} />));
    expect(cue).toHaveBeenCalledExactlyOnceWith("loading", { emphasis: "subtle" });
    expect(screen.getByRole("status")).toHaveTextContent("Uploading");
    expect(screen.getByRole("alert")).toBeEmptyDOMElement();
  });

  it("is silent and says nothing for a bar that arrives settled, or when told to be silent", () => {
    const { rerender } = render(
      inEnglish(<ProgressBar label="Uploaded" value={1} status="success" />),
    );
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(cue).not.toHaveBeenCalled();
    rerender(inEnglish(<ProgressBar label="Uploading" value={0.1} silent />));
    rerender(inEnglish(<ProgressBar label="Uploaded" value={1} status="success" silent />));
    expect(cue).not.toHaveBeenCalled();
  });
});
