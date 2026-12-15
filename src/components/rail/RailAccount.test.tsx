import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<(name: string) => void>(),
  soundInput: () => "mouse",
}));

const { Avatar } = await import("../avatar");
const { Dropdown, DropdownContent, DropdownItem, DropdownTrigger } = await import("../dropdown");
const { RailAccount } = await import("./index");

function renderIn(ui: ReactNode, locale: "en" | "ar" = "en") {
  return render(<I18nProvider locale={locale}>{ui}</I18nProvider>);
}

describe("RailAccount", () => {
  it("holds the avatar, then the name, and is named by the name alone", () => {
    renderIn(<RailAccount avatar={<Avatar name="Lina Haddad" size="sm" />} name="Lina Haddad" />);
    const button = screen.getByRole("button", { name: "Lina Haddad" });
    const [avatar, name] = [...button.children];
    expect(avatar).toHaveAttribute("aria-hidden", "true");
    expect(name).toHaveTextContent("Lina Haddad");
    expect(name).toHaveAttribute("dir", "auto");
  });

  it("is the account menu's trigger, keeping its avatar and name", async () => {
    const user = userEvent.setup();
    renderIn(
      <Dropdown>
        <DropdownTrigger
          render={<RailAccount avatar={<Avatar name="لينا حداد" size="sm" />} name="لينا حداد" />}
        >
          {null}
        </DropdownTrigger>
        <DropdownContent>
          <DropdownItem>الإعدادات</DropdownItem>
        </DropdownContent>
      </Dropdown>,
      "ar",
    );
    const trigger = screen.getByRole("button", { name: "لينا حداد" });
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    await user.click(trigger);
    expect(await screen.findByRole("menuitem", { name: "الإعدادات" })).toBeInTheDocument();
  });
});
