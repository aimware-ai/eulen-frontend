import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));

const { Rail } = await import("./Rail");

function renderRail(count: number, locale: "en" | "ar" = "en") {
  render(
    <I18nProvider locale={locale}>
      <Rail
        newChatHref="/"
        surfaces={[
          { id: "chat", label: "Chat", icon: null, href: "/" },
          {
            id: "notifications",
            label: "Notifications",
            icon: null,
            href: "/notifications",
            badge: { count, label: `${count} new notifications` },
          },
        ]}
        threads={null}
      />
    </I18nProvider>,
  );
}

describe("Rail", () => {
  it("reads a surface's count with its name, and draws it at the row's end", () => {
    renderRail(3);
    const link = screen.getByRole("link", { name: "Notifications 3 new notifications" });
    expect(link).toHaveAttribute("href", "/notifications");
    expect(link.querySelector(".eulen-rail-badge")).toHaveTextContent("3");
  });

  it("caps a large count", () => {
    renderRail(140);
    expect(
      screen
        .getByRole("link", { name: "Notifications 140 new notifications" })
        .querySelector(".eulen-rail-badge"),
    ).toHaveTextContent("99+");
  });

  it("draws no badge for none", () => {
    renderRail(0);
    const link = screen.getByRole("link", { name: "Notifications" });
    expect(link.querySelector(".eulen-rail-badge")).toBeNull();
  });
});
