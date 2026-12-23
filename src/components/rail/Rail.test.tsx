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

  it("announces a surface's shortcut with its link, and keeps the keycap out of its name", () => {
    render(
      <I18nProvider locale="en">
        <Rail
          newChatHref="/"
          surfaces={[
            {
              id: "search",
              label: "Search",
              icon: null,
              href: "/search",
              shortcut: { shown: "Ctrl K", aria: "Control+K" },
            },
          ]}
          threads={null}
        />
      </I18nProvider>,
    );
    const link = screen.getByRole("link", { name: "Search" });
    expect(link).toHaveAttribute("aria-keyshortcuts", "Control+K");
    expect(link.querySelector("kbd")).toHaveTextContent("Ctrl K");
  });

  it("sets a new group apart by space, keeping one list in order", () => {
    render(
      <I18nProvider locale="en">
        <Rail
          newChatHref="/"
          surfaces={[
            { id: "search", group: "find", label: "Search", icon: null, href: "/search" },
            { id: "chat", group: "chat", label: "Chat", icon: null, href: "/" },
            { id: "dashboard", group: "chat", label: "Dashboard", icon: null, href: "/dashboard" },
            { id: "library", group: "material", label: "Library", icon: null, href: "/library" },
          ]}
          threads={null}
        />
      </I18nProvider>,
    );
    const items = screen.getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Search",
      "Chat",
      "Dashboard",
      "Library",
    ]);
    expect(items.map((item) => item.hasAttribute("data-group-start"))).toEqual([
      false,
      true,
      false,
      true,
    ]);
  });
});
