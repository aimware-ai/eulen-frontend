import { render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { z } from "../../lib/api/zod";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));

const { NotificationsSection } = await import("./NotificationsSection");

/** The account as the backend sends it: the time with its seconds. */
let me: Record<string, unknown>;
let dashboard: string;
const patches: unknown[] = [];
const changeSchema = z.record(z.string(), z.unknown());

const ME = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "student@example.com",
  email_verified: true,
  role: "student",
  display_name: null,
  picture: null,
  picture_suspended: false,
  presence_mode: "automatic",
  residence: null,
  country: "JO",
  university: null,
  major: null,
  academic_year: null,
  profile_missing: [],
  preferred_language: "en",
  web_search_enabled: false,
  sounds_enabled: true,
  reduce_motion: false,
  auto_resume: true,
  study_reminder_time: null,
  reasoning_default: "low",
  council_reasoning_default: "low",
  timezone: "Asia/Amman",
  created_at: "2026-12-03T09:00:00+00:00",
};

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  me = { ...ME };
  dashboard = "none";
  patches.length = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (input, init) => {
      const request = new Request(input, init);
      if (request.url.endsWith("/v1/me/preferences")) {
        const change = changeSchema.parse(await request.json());
        patches.push(change);
        me = { ...me, ...change };
        return json(me);
      }
      if (request.url.endsWith("/v1/me")) return json(me);
      if (request.url.endsWith("/v1/capabilities")) {
        const matrix = {
          reasoning_levels: ["none"],
          deep_research: "none",
          council: false,
          agent_tasks: false,
          study_groups: false,
          study_group_membership: true,
          weekly_recap: false,
          dashboard,
          writer: "document",
        };
        return json({
          tier: "idle",
          held_tier: "idle",
          status: "active",
          dormant: false,
          capabilities: matrix,
          reasoning: { levels: ["none"], default: "none" },
          tiers: {},
          plans: [],
          default_interval: "year",
        });
      }
      return json(
        ["streak_milestone", "study_reminder", "billing"].map((category) => ({
          category,
          in_app: true,
          email: true,
        })),
      );
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

function setup() {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve("token"),
    },
    language: () => "en",
  });
  render(
    <I18nProvider locale="en">
      <ApiProvider client={client} queryClient={createQueryClient()}>
        <NotificationsSection />
      </ApiProvider>
    </I18nProvider>,
  );
}

describe("the study reminder in Settings", () => {
  it("is off until a time is chosen, and offers no switches or way to turn it off before", async () => {
    setup();
    await screen.findByRole("group", { name: "Billing" });
    expect(await screen.findByRole("button", { name: /Study reminder/ })).toBeEnabled();
    expect(screen.queryByRole("group", { name: "Study reminder" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Turn off reminder" })).toBeNull();
    // Idle has no Dashboard, so nothing about a streak is offered either.
    expect(screen.queryByRole("group", { name: "Streak milestones" })).toBeNull();
  });

  it("saves the time chosen, on a plan with no Dashboard", async () => {
    setup();
    await userEvent.click(await screen.findByRole("button", { name: /Study reminder/ }));
    const hours = await screen.findByRole("listbox", { name: /hour/i });
    await userEvent.click(within(hours).getByRole("option", { name: "6" }));
    await waitFor(() => expect(patches).toEqual([{ study_reminder_time: "06:00" }]));
    expect(await screen.findByRole("group", { name: "Study reminder" })).toBeInTheDocument();
  });

  it("shows the time saved, with where it goes, and turns it off", async () => {
    me = { ...ME, study_reminder_time: "18:30:00" };
    setup();
    expect(await screen.findByRole("button", { name: /Study reminder/ })).toHaveTextContent(
      /6:30\sPM/,
    );
    const group = await screen.findByRole("group", { name: "Study reminder" });
    expect(within(group).getAllByRole("switch")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "Turn off reminder" }));
    await waitFor(() => expect(patches).toEqual([{ study_reminder_time: null }]));
    expect(screen.queryByRole("group", { name: "Study reminder" })).toBeNull();
  });

  it("asks for a time zone first where the account has none", async () => {
    me = { ...ME, timezone: null };
    setup();
    expect(await screen.findByRole("button", { name: /Study reminder/ })).toBeDisabled();
    expect(screen.getByText("Set your time zone first, under Eulen.")).toBeInTheDocument();
  });

  it("is absent where the backend has not published it", async () => {
    me = { ...ME, study_reminder_time: undefined };
    setup();
    await screen.findByRole("group", { name: "Billing" });
    expect(screen.queryByRole("button", { name: /Study reminder/ })).toBeNull();
  });
});
