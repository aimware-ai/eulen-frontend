import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { type Capabilities, capabilitiesSchema } from "../capabilities/api";
import type { WorkspacePlace } from "./routing";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));
/** The plan the rail reads; `undefined` until a test sets one, as before the first read. */
let plan: Capabilities | undefined;
vi.mock("../capabilities", async () => ({
  useCapabilities: () => ({ data: plan }),
  surfaceAccess: (await import("../capabilities/surfaces")).surfaceAccess,
}));
vi.mock("../notifications", () => ({ useUnreadCount: () => ({ data: 0 }) }));
/** The account the rail reads: `institution_admin` and the role are all it asks of it. */
let admin: boolean | undefined;
let role: "student" | "lecturer" | "researcher" = "student";
vi.mock("../preferences/usePreferences", () => ({
  useMe: () => ({ data: admin === undefined ? undefined : { institution_admin: admin, role } }),
}));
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
    documentId: null,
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

const matrix = (overrides: Record<string, unknown> = {}) => ({
  reasoning_levels: ["low"],
  deep_research: "none",
  council: false,
  agent_tasks: false,
  study_groups: false,
  study_group_membership: false,
  dashboard: "none",
  writer: "document",
  ...overrides,
});

function planOf(overrides: Record<string, unknown>): Capabilities {
  return capabilitiesSchema.parse({
    tier: "idle",
    held_tier: "idle",
    status: "active",
    dormant: false,
    capabilities: matrix(),
    reasoning: { levels: ["low"], default: "low" },
    tiers: { idle: matrix(), max: matrix({ council: true, agent_tasks: true }) },
    plans: [],
    default_interval: "year",
    ...overrides,
  });
}

beforeEach(() => {
  plan = undefined;
  admin = undefined;
  role = "student";
});

describe("WorkspaceRail", () => {
  it("lists Courses for those who study or teach them, and never for a researcher", async () => {
    admin = false;
    for (const each of ["student", "lecturer"] as const) {
      role = each;
      renderRail(null);
      expect(await screen.findByRole("link", { name: "Courses" })).toHaveAttribute(
        "href",
        "/courses",
      );
      cleanup();
    }
    role = "researcher";
    renderRail(null);
    await screen.findByRole("link", { name: "Library" });
    expect(screen.queryByRole("link", { name: "Courses" })).toBeNull();
  });

  it("sets the name beside the mark in the link home, in Latin letters in Arabic too, read once", async () => {
    renderRail(null, "ar");
    const home = await screen.findByRole("link", { name: "الصفحة الرئيسية في Eulen" });
    const name = home.querySelector(".eulen-wordmark");
    expect(name).toHaveTextContent("Eulen");
    expect(name).toHaveAttribute("lang", "en");
    expect(name).toHaveAttribute("dir", "ltr");
    // The link's name already says Eulen: the drawn name is not read a second time.
    expect(name).toHaveAttribute("aria-hidden", "true");
  });

  it("lists Tasks after Flashcards on a plan with them, and never Council, a mode of Chat (D40)", async () => {
    plan = planOf({
      tier: "max",
      held_tier: "max",
      capabilities: matrix({ council: true, agent_tasks: true }),
    });
    renderRail("tasks");
    const tasks = await screen.findByRole("link", { name: "Tasks" });
    expect(tasks).toHaveAttribute("aria-current", "page");
    const links = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(links.indexOf("/tasks")).toBe(links.indexOf("/cards") + 1);
    expect(links).not.toContain("/council");
  });

  it("keeps Tasks while the plan that has them is paused, and leaves them out otherwise", async () => {
    plan = planOf({ held_tier: "max", status: "paused", dormant: true });
    renderRail(null);
    expect(await screen.findByRole("link", { name: "Tasks" })).toHaveAttribute("href", "/tasks");
    cleanup();
    plan = planOf({});
    renderRail(null);
    await screen.findByRole("link", { name: "Library" });
    expect(screen.queryByRole("link", { name: "Council" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Tasks" })).toBeNull();
  });

  it("lists the Writer right after the Library and Flashcards after it, on any plan, with no count", async () => {
    renderRail(null);
    const library = await screen.findByRole("link", { name: "Library" });
    const writer = screen.getByRole("link", { name: "Writer" });
    const flashcards = screen.getByRole("link", { name: "Flashcards" });
    expect(writer).toHaveAttribute("href", "/writer");
    expect(flashcards).toHaveAttribute("href", "/cards");
    expect(flashcards.querySelector(".eulen-rail-badge")).toBeNull();
    const links = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(links.indexOf("/writer")).toBe(links.indexOf("/library") + 1);
    expect(links.indexOf("/cards")).toBe(links.indexOf("/writer") + 1);
    expect(library).not.toHaveAttribute("aria-current");
  });

  it("marks the Writer current on its pages, and names it in Arabic", async () => {
    renderRail("writer", "ar");
    expect(await screen.findByRole("link", { name: "الكتابة" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("marks Flashcards current on its pages, and names it in Arabic", async () => {
    renderRail("cards", "ar");
    expect(await screen.findByRole("link", { name: "البطاقات" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("lists Institution last, after Notifications, only for the institution's admin", async () => {
    admin = true;
    renderRail("institution");
    const institution = await screen.findByRole("link", { name: "Institution" });
    expect(institution).toHaveAttribute("href", "/institution");
    expect(institution).toHaveAttribute("aria-current", "page");
    const links = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(links.indexOf("/institution")).toBe(links.indexOf("/notifications") + 1);
    cleanup();
    for (const value of [false, undefined]) {
      admin = value;
      renderRail(null);
      await screen.findByRole("link", { name: "Library" });
      expect(screen.queryByRole("link", { name: "Institution" })).toBeNull();
      cleanup();
    }
  });

  it("names Institution in Arabic", async () => {
    admin = true;
    renderRail(null, "ar");
    expect(await screen.findByRole("link", { name: "المؤسسة" })).toBeInTheDocument();
  });

  it("lists the Dashboard right after Chat where the plan has one, and leaves it out otherwise", async () => {
    plan = planOf({
      tier: "plus",
      held_tier: "plus",
      capabilities: matrix({ dashboard: "basic" }),
    });
    renderRail("dashboard");
    const dashboard = await screen.findByRole("link", { name: "Dashboard" });
    expect(dashboard).toHaveAttribute("href", "/dashboard");
    expect(dashboard).toHaveAttribute("aria-current", "page");
    const links = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    // Search under New chat; then Chat with its Dashboard; then the student's material, Courses first,
    // since a course gathers the rest (46-courses.md §3).
    expect(links.indexOf("/search")).toBeLessThan(links.indexOf("/dashboard"));
    expect(links.indexOf("/dashboard")).toBe(links.indexOf("/courses") - 1);
    expect(links.indexOf("/courses")).toBe(links.indexOf("/library") - 1);
    const chat = screen.getByRole("link", { name: "Chat" });
    expect(chat.compareDocumentPosition(dashboard) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    cleanup();
    // Idle, and a plan paused on one that has it: the backend has no dashboard to give, so no link.
    plan = planOf({ held_tier: "plus", status: "paused", dormant: true });
    renderRail(null);
    await screen.findByRole("link", { name: "Library" });
    expect(screen.queryByRole("link", { name: "Dashboard" })).toBeNull();
    cleanup();
    plan = planOf({ tier: "max", held_tier: "max", capabilities: matrix({ dashboard: "full" }) });
    renderRail(null, "ar");
    expect(await screen.findByRole("link", { name: "لوحة المتابعة" })).toBeInTheDocument();
  });
});
