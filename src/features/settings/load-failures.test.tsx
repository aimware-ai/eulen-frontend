import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStore } from "zustand/vanilla";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { type Auth, AuthProvider, type SessionState } from "../../lib/auth";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import type { Me } from "../preferences";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));

const { AccountSection } = await import("./AccountSection");
const { NotificationsSection } = await import("./NotificationsSection");
const { CAPABILITIES_KEY } = await import("../capabilities");

/**
 * What Settings reads beside the account can fail on its own (23-settings-account.md §8): how the
 * account signs in, and which notifications the plan can produce. Each failure is said in place with Try again,
 * never left as a missing row or a placeholder that does not end.
 */
const ME: Me = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "student@example.com",
  email_verified: true,
  role: null,
  display_name: null,
  picture: null,
  presence_mode: "automatic",
  picture_suspended: false,
  residence: null,
  university: null,
  major: null,
  preferred_language: "en",
  web_search_enabled: false,
  sounds_enabled: true,
  reduce_motion: false,
  auto_resume: true,
  reasoning_default: "low",
  council_reasoning_default: "low",
  timezone: "Asia/Riyadh",
  created_at: "2026-12-03T09:00:00+00:00",
  country: "JO",
  academic_year: null,
  profile_missing: [],
  institution_admin: false,
  university_unlisted: false,
};

const MATRIX = {
  reasoning_levels: ["none", "low", "high", "max"],
  deep_research: "limited",
  council: false,
  agent_tasks: false,
  study_groups: false,
  study_group_membership: true,
  weekly_recap: true,
  dashboard: "basic",
  writer: "structured",
};

const CAPABILITIES = {
  tier: "plus",
  held_tier: "plus",
  status: "active",
  dormant: false,
  capabilities: MATRIX,
  reasoning: { levels: ["none", "low", "high", "max"], default: "high" },
  tiers: { plus: MATRIX },
  plans: [],
  default_interval: "year",
};

const fetchMock = vi.fn<typeof fetch>();
/** Whether the plan's read fails, until a test lets it answer. */
let planFails = true;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  planFails = true;
  fetchMock.mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.endsWith("/v1/capabilities")) {
      return planFails
        ? json({ error: { code: "invalid_request", message: null } }, 422)
        : json(CAPABILITIES);
    }
    if (url.endsWith("/v1/notifications/preferences")) {
      return json([{ category: "weekly_recap", in_app: true, email: true }]);
    }
    return json({});
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

/** A sign-in step these tests never take. */
function unused() {
  return Promise.resolve({ ok: false as const, failure: "unexpected" as const, flow: null });
}

/** A signed-in stand-in for the sign-in layer, with how the account signs in as given. */
function fakeAuth(signInMethods: Auth["signInMethods"]): Auth {
  return {
    session: createStore<SessionState>(() => ({
      status: "signed_in",
      userId: ME.id,
      recovery: false,
    })),
    tokens: {
      getAccessToken: () => Promise.resolve("t"),
      refreshAccessToken: () => Promise.resolve("t"),
    },
    ready: () => Promise.resolve(),
    signUp: unused,
    signIn: unused,
    signInWith: unused,
    resendConfirmation: unused,
    requestPasswordReset: unused,
    updatePassword: unused,
    signInMethods,
    changeEmail: unused,
    sendReauthenticationCode: unused,
    changePassword: unused,
    completeRedirect: unused,
    signOut: () => Promise.resolve(),
    signOutOthers: unused,
    onSignOut: () => () => undefined,
  };
}

function Providers({
  auth,
  children,
  queryClient = createQueryClient(),
}: {
  auth: Auth;
  children: ReactNode;
  queryClient?: ReturnType<typeof createQueryClient>;
}) {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("t"),
      refreshAccessToken: () => Promise.resolve("t"),
    },
    language: () => "en",
  });
  return (
    <AuthProvider auth={auth}>
      <ApiProvider client={client} queryClient={queryClient}>
        <I18nProvider locale="en">{children}</I18nProvider>
      </ApiProvider>
    </AuthProvider>
  );
}

describe("Settings, when a read beside the account fails", () => {
  it("says how the account signs in could not be read, and reads it again", async () => {
    const signInMethods = vi
      .fn<() => Promise<{ password: boolean; providers: string[]; pendingEmail: string | null }>>()
      .mockRejectedValueOnce(new Error("unreachable"))
      .mockResolvedValue({ password: true, providers: [], pendingEmail: null });
    const auth = fakeAuth(signInMethods);
    render(
      <Providers auth={auth}>
        <AccountSection me={ME} />
      </Providers>,
    );
    await screen.findByText("Couldn’t load how this account signs in.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() =>
      expect(screen.queryByText("Couldn’t load how this account signs in.")).toBeNull(),
    );
    expect(signInMethods).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Password")).toBeDefined();
  });

  it("says the notification settings could not be loaded when the plan's read fails, and reads it again", async () => {
    const auth = fakeAuth(() =>
      Promise.resolve({ password: true, providers: [], pendingEmail: null }),
    );
    render(
      <Providers auth={auth}>
        <NotificationsSection />
      </Providers>,
    );
    await screen.findByText("Couldn’t load your notification settings.");
    planFails = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() =>
      expect(screen.queryByText("Couldn’t load your notification settings.")).toBeNull(),
    );
    // The plan has the weekly recap: its two switches, in Eulen and by email.
    expect(await screen.findByRole("switch", { name: "In Eulen" })).toBeDefined();
    expect(screen.getByRole("switch", { name: "Email" })).toBeDefined();
  });

  it("keeps the notification switches shown when a later refresh of the plan fails", async () => {
    planFails = false;
    const queryClient = createQueryClient();
    const auth = fakeAuth(() =>
      Promise.resolve({ password: true, providers: [], pendingEmail: null }),
    );
    render(
      <Providers auth={auth} queryClient={queryClient}>
        <NotificationsSection />
      </Providers>,
    );
    await screen.findByRole("switch", { name: "In Eulen" });
    planFails = true;
    await act(() => queryClient.refetchQueries({ queryKey: CAPABILITIES_KEY }));
    // The refresh failed, and the plan already read is kept.
    expect(queryClient.getQueryState(CAPABILITIES_KEY)?.status).toBe("error");
    // The query tells the screen on a later tick: let it redraw before looking.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(screen.getAllByRole("switch")).toHaveLength(2);
    expect(screen.queryByText("Couldn’t load your notification settings.")).toBeNull();
  });
});
