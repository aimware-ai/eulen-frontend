import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { type Me, useMe } from "../preferences";

vi.mock("../../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { AnswersSection } = await import("./AnswersSection");

/**
 * Settings → Answers' auto-resume switch (23-settings-account.md): shown with the account's value and
 * saved through `PATCH /v1/me/preferences`, and not offered by a backend that does not publish it. The
 * real backend's behaviour is held by `e2e/backend/settings.spec.ts`.
 */
const ME: Me = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "student@example.com",
  email_verified: true,
  role: "student",
  display_name: "Lina",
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
  timezone: "Africa/Cairo",
  created_at: "2026-12-03T09:00:00+00:00",
  country: "JO",
  academic_year: null,
  profile_missing: [],
  institution_admin: false,
  university_unlisted: false,
};

const fetchMock = vi.fn<typeof fetch>();
const patches: unknown[] = [];
let account: Me = ME;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  patches.length = 0;
  fetchMock.mockImplementation(async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (init?.method === "PATCH" && url.endsWith("/v1/me/preferences")) {
      const body: unknown = JSON.parse(typeof init.body === "string" ? init.body : "{}");
      patches.push(body);
      // A choice made about web search ends what was coming by default.
      return json(
        typeof body === "object" && body !== null
          ? { ...ME, ...body, web_search_on_from: null }
          : ME,
      );
    }
    if (url.endsWith("/v1/me")) return json(account);
    return json({ error: { code: "not_found", message: null } }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

/** The section with the account as it is held now, as the Settings screen draws it. */
function Current() {
  const { data } = useMe();
  return data === undefined ? null : <AnswersSection me={data} />;
}

function renderSection(me: Me) {
  account = me;
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("t"),
      refreshAccessToken: () => Promise.resolve("t"),
    },
    language: () => "en",
  });
  const queryClient = createQueryClient();
  // The Settings screen reads the account before drawing a section: the cache holds it.
  queryClient.setQueryData(["me"], me);
  render(
    <ApiProvider client={client} queryClient={queryClient}>
      <I18nProvider locale="en">
        <Current />
      </I18nProvider>
    </ApiProvider>,
  );
}

describe("auto-resume in Settings", () => {
  it("shows the account's value and saves a change", async () => {
    renderSection(ME);
    const toggle = screen.getByRole("switch", { name: "Continue when your allowance is back" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    await userEvent.click(toggle);
    await waitFor(() => expect(patches).toEqual([{ auto_resume: false }]));
  });

  it("offers no switch when the backend does not publish the setting", () => {
    const { auto_resume: _, ...older } = ME;
    renderSection(older);
    expect(
      screen.queryByRole("switch", { name: "Continue when your allowance is back" }),
    ).not.toBeInTheDocument();
    // The rest of the section is drawn as before.
    expect(
      screen.getByRole("switch", { name: "Search the web when it helps" }),
    ).toBeInTheDocument();
  });
});

describe("web search in Settings", () => {
  const COMING = "From February 8, 2027, I’ll search the web unless you keep this off.";

  it("says when web search turns on, and keeps it off for good when asked", async () => {
    renderSection({ ...ME, web_search_on_from: "2027-02-08" });
    expect(screen.getByText(COMING)).toBeInTheDocument();
    const toggle = screen.getByRole("switch", { name: "Search the web when it helps" });
    await userEvent.click(screen.getByRole("button", { name: "Keep it off" }));
    await waitFor(() => expect(patches).toEqual([{ web_search_enabled: false }]));
    await waitFor(() => expect(screen.queryByText(COMING)).not.toBeInTheDocument());
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(toggle).toHaveFocus();
  });

  it.each([null, undefined])("says nothing where nothing is coming (%s)", (from) => {
    renderSection({ ...ME, web_search_on_from: from });
    expect(screen.queryByRole("button", { name: "Keep it off" })).not.toBeInTheDocument();
  });
});
