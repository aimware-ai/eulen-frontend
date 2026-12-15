import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<(name: string) => void>(),
  soundInput: () => "keyboard",
}));

const { IconButton } = await import("../button");
const { Tooltip } = await import("./index");

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

describe("Tooltip", () => {
  it("shows an icon button's name on keyboard focus, and closes on Escape", async () => {
    const user = userEvent.setup();
    renderIn(
      <Tooltip label="Copy">
        <IconButton label="Copy">
          <svg />
        </IconButton>
      </Tooltip>,
    );
    await user.tab();
    const button = screen.getByRole("button", { name: "Copy" });
    expect(button).toHaveFocus();
    await waitFor(() =>
      expect(screen.getByText("Copy", { selector: ".eulen-tooltip" })).toBeVisible(),
    );
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByText("Copy", { selector: ".eulen-tooltip" })).not.toBeInTheDocument(),
    );
  });

  it("leaves the trigger's own name as its only name, with no second description", async () => {
    const user = userEvent.setup();
    renderIn(
      <Tooltip label="Answer again">
        <IconButton label="Answer again">
          <svg />
        </IconButton>
      </Tooltip>,
    );
    await user.tab();
    const button = screen.getByRole("button", { name: "Answer again" });
    await waitFor(() => expect(document.querySelector(".eulen-tooltip")).not.toBeNull());
    expect(button).not.toHaveAttribute("aria-describedby");
    expect(button).not.toHaveAttribute("aria-labelledby");
  });

  it("keeps the interface's language and direction where it renders", async () => {
    const user = userEvent.setup();
    renderIn(
      <Tooltip label="نسخ">
        <IconButton label="نسخ">
          <svg />
        </IconButton>
      </Tooltip>,
      "ar",
    );
    await user.tab();
    await waitFor(() => {
      const popup = document.querySelector(".eulen-tooltip");
      expect(popup).toHaveAttribute("dir", "rtl");
      expect(popup).toHaveAttribute("lang", "ar");
    });
  });

  it("does not open while disabled", async () => {
    const user = userEvent.setup();
    renderIn(
      <Tooltip label="Rename" disabled>
        <IconButton label="Rename">
          <svg />
        </IconButton>
      </Tooltip>,
    );
    await user.tab();
    expect(screen.getByRole("button", { name: "Rename" })).toHaveFocus();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(document.querySelector(".eulen-tooltip")).toBeNull();
  });
});
