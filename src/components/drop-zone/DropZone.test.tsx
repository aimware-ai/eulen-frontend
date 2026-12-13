import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<(name: string) => void>(),
  soundInput: () => "mouse",
}));

const { DropZone } = await import("./index");

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

const NOTES = new File(["notes"], "notes.pdf", { type: "application/pdf" });
const SLIDES = new File(["slides"], "slides.pdf", { type: "application/pdf" });

function carrying(files: File[]) {
  return { dataTransfer: { types: ["Files"], files, dropEffect: "none" } };
}

function zone(): HTMLElement {
  const element = document.querySelector<HTMLElement>(".eulen-drop-zone");
  if (!element) throw new Error("no drop zone");
  return element;
}

describe("DropZone", () => {
  it("says what may be added on the button that every input can reach", () => {
    renderIn(<DropZone onFiles={() => {}} hint="PDF or Word, up to 50 MB each" />);
    expect(screen.getByText("Drag files here")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose files" })).toHaveAccessibleDescription(
      "PDF or Word, up to 50 MB each",
    );
  });

  it("hands on the files the picker chose, with the picker's accept", async () => {
    const user = userEvent.setup();
    const onFiles = vi.fn<(files: File[]) => void>();
    renderIn(<DropZone onFiles={onFiles} accept=".pdf,application/pdf" />);
    const input = zone().querySelector<HTMLInputElement>("input[type=file]");
    if (!input) throw new Error("no picker");
    expect(input).toHaveAttribute("accept", ".pdf,application/pdf");
    expect(input).toHaveAttribute("multiple");
    await user.upload(input, [NOTES, SLIDES]);
    expect(onFiles).toHaveBeenCalledExactlyOnceWith([NOTES, SLIDES]);
  });

  it("takes files dropped on it, and changes its words in place while they are held over it", () => {
    const onFiles = vi.fn<(files: File[]) => void>();
    renderIn(<DropZone onFiles={onFiles} />);
    fireEvent.dragEnter(window, carrying([NOTES]));
    expect(zone()).toHaveAttribute("data-reach", "near");
    fireEvent.dragEnter(zone(), carrying([NOTES]));
    expect(zone()).toHaveAttribute("data-reach", "over");
    expect(zone()).toHaveTextContent("Drop to add them");
    fireEvent.drop(zone(), carrying([NOTES]));
    expect(onFiles).toHaveBeenCalledExactlyOnceWith([NOTES]);
    expect(zone()).toHaveAttribute("data-reach", "idle");
  });

  it("lets go of its edge when the files leave", () => {
    renderIn(<DropZone onFiles={() => {}} />);
    fireEvent.dragEnter(zone(), carrying([NOTES]));
    expect(zone()).toHaveAttribute("data-reach", "over");
    fireEvent.dragLeave(zone(), carrying([NOTES]));
    expect(zone()).not.toHaveAttribute("data-reach", "over");
  });

  it("ignores a drag that carries no files", () => {
    renderIn(<DropZone onFiles={() => {}} />);
    fireEvent.dragEnter(zone(), { dataTransfer: { types: ["text/plain"], files: [] } });
    expect(zone()).toHaveAttribute("data-reach", "idle");
  });

  it("refuses several files where one is asked for, and says so each time", async () => {
    const onFiles = vi.fn<(files: File[]) => void>();
    renderIn(<DropZone onFiles={onFiles} multiple={false} hint="One PDF, up to 10 MB" />);
    expect(screen.getByRole("button", { name: "Choose a file" })).toBeInTheDocument();
    fireEvent.drop(zone(), carrying([NOTES, SLIDES]));
    expect(onFiles).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Add one file at a time."),
    );
    // A second refusal in a row empties the region and fills it again, so it is heard again.
    fireEvent.drop(zone(), carrying([NOTES, SLIDES]));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Add one file at a time."),
    );
    // What may be added stays beside the refusal: it is what the student needs next.
    expect(screen.getByRole("button", { name: "Choose a file" })).toHaveAccessibleDescription(
      "Add one file at a time. One PDF, up to 10 MB",
    );
    fireEvent.drop(zone(), carrying([NOTES]));
    expect(onFiles).toHaveBeenCalledExactlyOnceWith([NOTES]);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(screen.getByRole("button", { name: "Choose a file" })).toHaveAccessibleDescription(
      "One PDF, up to 10 MB",
    );
  });

  it("takes nothing while disabled", () => {
    const onFiles = vi.fn<(files: File[]) => void>();
    renderIn(<DropZone onFiles={onFiles} disabled hint="You’ve attached 10 files, the most." />);
    // It does not invite a drag it would not take; the hint says why.
    expect(screen.queryByText("Drag files here")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose files" })).toHaveAccessibleDescription(
      "You’ve attached 10 files, the most.",
    );
    fireEvent.dragEnter(zone(), carrying([NOTES]));
    expect(zone()).toHaveAttribute("data-reach", "idle");
    fireEvent.drop(zone(), carrying([NOTES]));
    expect(onFiles).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Choose files" })).toBeDisabled();
  });

  it("keeps the browser from leaving the page for files let go beside it", () => {
    renderIn(<DropZone onFiles={() => {}} />);
    const transfer = { types: ["Files"], dropEffect: "copy" };
    const over = new Event("dragover", { cancelable: true });
    Object.assign(over, { dataTransfer: transfer });
    act(() => {
      window.dispatchEvent(over);
    });
    expect(over.defaultPrevented).toBe(true);
    expect(transfer.dropEffect).toBe("none");
    const drop = new Event("drop", { cancelable: true });
    Object.assign(drop, { dataTransfer: { types: ["Files"] } });
    act(() => {
      window.dispatchEvent(drop);
    });
    expect(drop.defaultPrevented).toBe(true);
  });

  it("speaks Arabic in Arabic", () => {
    renderIn(<DropZone onFiles={() => {}} />, "ar");
    expect(screen.getByText("اسحب الملفات إلى هنا")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "اختر ملفات" })).toBeInTheDocument();
  });
});
