import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { createIntl } from "react-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { LOCALES } from "../../lib/i18n/locales";
import type { AttachmentItem } from "./AttachmentChip";
import { fileKind, formatFileSize, splitName } from "./file";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({
  cue,
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { AttachmentChip, AttachmentList, AttachmentPreview } = await import("./index");

beforeEach(() => {
  cue.mockClear();
});

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

const PDF: AttachmentItem = {
  id: "a",
  name: "Lecture 7 — membranes and transport.pdf",
  size: 2_400_000,
  mime: "application/pdf",
  status: "ready",
};

describe("file helpers", () => {
  it("keeps the extension apart from the stem, and a name without one whole", () => {
    expect(splitName("Lecture 7.final.pdf")).toEqual({
      stem: "Lecture 7.final",
      extension: ".pdf",
    });
    expect(splitName("README")).toEqual({ stem: "README", extension: "" });
    expect(splitName(".env")).toEqual({ stem: ".env", extension: "" });
  });

  it("reads the kind from the type, then the extension", () => {
    expect(fileKind("image/png", "x.png")).toBe("image");
    expect(fileKind("application/pdf", "x")).toBe("document");
    expect(fileKind("application/octet-stream", "data.xlsx")).toBe("spreadsheet");
    expect(fileKind("", "mystery")).toBe("other");
  });

  it("writes a size in the interface's digits", () => {
    const en = createIntl({ locale: LOCALES.en.intlLocale });
    const ar = createIntl({ locale: LOCALES.ar.intlLocale });
    expect(formatFileSize(2_400_000, en)).toBe("2.4 MB");
    expect(formatFileSize(840_000, en)).toBe("840 kB");
    expect(formatFileSize(2_400_000, ar)).toMatch(/٢٫٤/);
  });
});

describe("AttachmentChip", () => {
  it("names the file, says where it is, and shows its size once ready", () => {
    renderIn(
      <ul>
        <AttachmentChip attachment={PDF} onRemove={() => undefined} />
      </ul>,
    );
    expect(screen.getByRole("listitem")).toHaveTextContent(
      "Lecture 7 — membranes and transport.pdf",
    );
    expect(screen.getByRole("listitem")).toHaveTextContent("2.4 MB");
    expect(
      screen.getByRole("button", { name: "Remove Lecture 7 — membranes and transport.pdf" }),
    ).toBeInTheDocument();
  });

  it("shows an upload's progress when it is known, and a spinner when it is not", () => {
    const { rerender } = renderIn(
      <ul>
        <AttachmentChip attachment={{ ...PDF, status: "uploading", progress: 0.45 }} />
      </ul>,
    );
    const bar = screen.getByRole("progressbar", { name: `Uploading ${PDF.name}` });
    expect(bar).toHaveAttribute("value", "45");
    expect(screen.getByRole("listitem")).toHaveTextContent("Uploading, 45%");
    rerender(
      <I18nProvider locale="en">
        <ul>
          <AttachmentChip attachment={{ ...PDF, status: "uploading", progress: null }} />
        </ul>
      </I18nProvider>,
    );
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(document.querySelector(".eulen-spinner")).not.toBeNull();
  });

  it("sounds when work starts and ends, never for a file that arrives settled", () => {
    const item = { ...PDF, status: "uploading" as const };
    const { rerender } = renderIn(
      <ul>
        <AttachmentChip attachment={{ ...PDF, status: "pending" }} />
      </ul>,
    );
    expect(cue).not.toHaveBeenCalled();
    const step = (attachment: AttachmentItem) =>
      rerender(
        <I18nProvider locale="en">
          <ul>
            <AttachmentChip attachment={attachment} />
          </ul>
        </I18nProvider>,
      );
    step(item);
    expect(cue).toHaveBeenLastCalledWith("loading", { emphasis: "subtle" });
    step({ ...PDF, status: "processing" });
    expect(cue).toHaveBeenCalledTimes(1);
    step({ ...PDF, status: "ready" });
    expect(cue).toHaveBeenLastCalledWith("success", { emphasis: "subtle" });
  });

  it("says why it failed, in the caller's words, and offers to try again", async () => {
    const onRetry = vi.fn<() => void>();
    renderIn(
      <ul>
        <AttachmentChip
          attachment={{ ...PDF, status: "failed", error: "This file couldn’t be read." }}
          onRetry={onRetry}
        />
      </ul>,
    );
    expect(screen.getByRole("listitem")).toHaveTextContent("This file couldn’t be read.");
    await userEvent.click(screen.getByRole("button", { name: `Try ${PDF.name} again` }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

function Files({ onEmptied }: { onEmptied: () => void }) {
  const [items, setItems] = useState<AttachmentItem[]>([
    PDF,
    { id: "b", name: "cells.png", size: 120_000, mime: "image/png", status: "processing" },
  ]);
  return (
    <>
      <button
        type="button"
        onClick={() => setItems((all) => all.map((item) => ({ ...item, status: "ready" })))}
      >
        Finish
      </button>
      <AttachmentList
        items={items}
        onRemove={(id) => setItems((all) => all.filter((item) => item.id !== id))}
        onEmptied={onEmptied}
      />
    </>
  );
}

describe("AttachmentList", () => {
  it("announces a file that becomes ready, once, in one region", async () => {
    renderIn(<Files onEmptied={() => undefined} />);
    expect(screen.getByRole("list", { name: "Attachments" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(screen.getByRole("status")).toHaveTextContent("cells.png is ready.");
  });

  it("moves focus to the next chip after a removal, and away when none is left", async () => {
    const onEmptied = vi.fn<() => void>();
    renderIn(<Files onEmptied={onEmptied} />);
    await userEvent.click(screen.getByRole("button", { name: `Remove ${PDF.name}` }));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(screen.getByRole("button", { name: "Remove cells.png" })).toHaveFocus();
    expect(cue).toHaveBeenCalledWith("close", { emphasis: "subtle" });
    await userEvent.click(screen.getByRole("button", { name: "Remove cells.png" }));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(onEmptied).toHaveBeenCalledTimes(1);
  });

  it("leaves focus where the student put it after a removal, before the list moves it", async () => {
    const onEmptied = vi.fn<() => void>();
    renderIn(<Files onEmptied={onEmptied} />);
    // Removed, then straight on to somewhere else (the message field, in the composer) before the
    // next frame: the list does not pull focus back to a chip.
    fireEvent.click(screen.getByRole("button", { name: `Remove ${PDF.name}` }));
    screen.getByRole("button", { name: "Finish" }).focus();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(screen.getByRole("button", { name: "Finish" })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Remove cells.png" }));
    screen.getByRole("button", { name: "Finish" }).focus();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(screen.getByRole("button", { name: "Finish" })).toHaveFocus();
    expect(onEmptied).not.toHaveBeenCalled();
  });
});

describe("AttachmentPreview", () => {
  it("opens from anywhere on the card, named by the file, with its pages and size", async () => {
    const onOpen = vi.fn<() => void>();
    renderIn(
      <AttachmentPreview
        name="Thesis.pdf"
        size={3_100_000}
        mime="application/pdf"
        pages={42}
        onOpen={onOpen}
      />,
    );
    expect(screen.getByText("42 pages, 3.1 MB")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thesis.pdf" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(cue).toHaveBeenCalledWith("open", { emphasis: "subtle" });
  });

  it("shows an image the caller holds, and counts pages in Arabic's plural forms", () => {
    const { container } = renderIn(
      <>
        <AttachmentPreview name="cells.png" size={120_000} mime="image/png" src="blob:cells" />
        <AttachmentPreview name="notes.pdf" size={1_000} mime="application/pdf" pages={2} />
      </>,
      "ar",
    );
    expect(container.querySelector("img")).toHaveAttribute("src", "blob:cells");
    expect(container.querySelector("img")).toHaveAttribute("alt", "");
    expect(screen.getByText(/صفحتان/)).toBeInTheDocument();
  });
});
