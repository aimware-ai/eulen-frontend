import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { WorkspacePlace } from "./routing";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));
vi.mock("../capabilities", () => ({ useCapabilities: () => ({ data: undefined }) }));
vi.mock("../notifications", () => ({ useUnreadCount: () => ({ data: 0 }) }));
vi.mock("../preferences/usePreferences", () => ({ useMe: () => ({ data: undefined }) }));
vi.mock("../study-groups/useStudyGroups", () => ({ useStudyGroups: () => ({ data: [] }) }));
vi.mock("./focus", () => ({ useComposerField: () => ({ current: null }) }));
vi.mock("./RailParts", () => ({ Threads: () => null, Account: () => null }));

const { WorkspaceRail } = await import("./WorkspaceRail");

function renderRail(page: WorkspacePlace["page"], locale: "en" | "ar" = "en") {
  const place: WorkspacePlace = {
    threadId: null,
    branch: null,
    source: null,
    at: null,
    page,
    groupId: null,
  };
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => <WorkspaceRail place={place} onNavigate={() => undefined} />,
    }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(
    <I18nProvider locale={locale}>
      <RouterProvider router={router} />
    </I18nProvider>,
  );
}

describe("WorkspaceRail", () => {
  it("lists Flashcards right after the Library, on any plan, with no count", async () => {
    renderRail(null);
    const library = await screen.findByRole("link", { name: "Library" });
    const flashcards = screen.getByRole("link", { name: "Flashcards" });
    expect(flashcards).toHaveAttribute("href", "/cards");
    expect(flashcards.querySelector(".eulen-rail-badge")).toBeNull();
    const links = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(links.indexOf("/cards")).toBe(links.indexOf("/library") + 1);
    expect(library).not.toHaveAttribute("aria-current");
  });

  it("marks Flashcards current on its pages, and names it in Arabic", async () => {
    renderRail("cards", "ar");
    expect(await screen.findByRole("link", { name: "البطاقات" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
