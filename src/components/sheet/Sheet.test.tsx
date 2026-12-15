import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useRef, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

const cue = vi.fn<(name: string, options?: Record<string, unknown>) => void>();
vi.mock("../../lib/sound/sound", () => ({ cue, soundInput: () => "keyboard" }));

const { Sheet } = await import("./index");

beforeEach(() => {
  cue.mockClear();
});

function Harness({ hideTitle = false }: { hideTitle?: boolean }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={opener} type="button" onClick={() => setOpen(true)}>
        Conversations
      </button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        side="start"
        title="Conversations"
        hideTitle={hideTitle}
        finalFocus={opener}
      >
        <a href="#thread">Thermo HW 3</a>
      </Sheet>
    </>
  );
}

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

describe("Sheet", () => {
  it("opens as a named dialog, moves focus in, and sounds `open`, subtle", async () => {
    const user = userEvent.setup();
    renderIn(<Harness />);
    await user.click(screen.getByRole("button", { name: "Conversations" }));
    const dialog = await screen.findByRole("dialog", { name: "Conversations" });
    expect(dialog).toBeVisible();
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    expect(cue).toHaveBeenCalledWith("open", { emphasis: "subtle" });
  });

  it("closes on Escape, sounds `close`, and returns focus to what opened it", async () => {
    const user = userEvent.setup();
    renderIn(<Harness />);
    const opener = screen.getByRole("button", { name: "Conversations" });
    await user.click(opener);
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(cue).toHaveBeenLastCalledWith("close", { emphasis: "subtle" });
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("has a close button named in the interface's language", async () => {
    const user = userEvent.setup();
    renderIn(<Harness />, "ar");
    await user.click(screen.getByRole("button", { name: "Conversations" }));
    await screen.findByRole("dialog");
    expect(screen.getByRole("button", { name: "إغلاق" })).toBeInTheDocument();
  });

  it("keeps a hidden title as the dialog's name", async () => {
    const user = userEvent.setup();
    renderIn(<Harness hideTitle />);
    await user.click(screen.getByRole("button", { name: "Conversations" }));
    expect(await screen.findByRole("dialog", { name: "Conversations" })).toBeInTheDocument();
    expect(screen.getByText("Conversations", { selector: "h2" })).toHaveClass(
      "eulen-visually-hidden",
    );
  });
});
