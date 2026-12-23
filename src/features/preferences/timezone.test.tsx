import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { z } from "../../lib/api/zod";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { currentLocale, setDeviceLocale } from "../../lib/i18n/preference";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));

const { useAccountLanguage, useAccountTimeZone, useSetLanguage } = await import("./usePreferences");

/**
 * The time zone the device gives an account that has none (23-settings-account.md §5) is saved in the
 * background, outside the preferences' ordered writes: its answer, arriving late, must not put back
 * what the student changed meanwhile.
 */
const ME = {
  id: "5f0e3c1a-7c5b-4f8e-9d3a-0c1b2a3d4e5f",
  email: "student@example.com",
  email_verified: true,
  role: "student",
  display_name: null,
  picture: null,
  presence_mode: "automatic",
  picture_suspended: false,
  residence: null,
  university: null,
  major: null,
  country: "JO",
  academic_year: null,
  profile_missing: [],
  preferred_language: "en",
  web_search_enabled: false,
  sounds_enabled: true,
  reduce_motion: false,
  auto_resume: true,
  reasoning_default: "low",
  council_reasoning_default: "low",
  timezone: null as string | null,
  created_at: "2026-12-03T09:00:00+00:00",
};

const fetchMock = vi.fn<typeof fetch>();

/** A request's body as sent: the JSON text, or nothing. */
function bodyOf(init: RequestInit | undefined): string {
  return typeof init?.body === "string" ? init.body : "";
}
let account = { ...ME };
/** Holds the time zone's answer until the test lets it go. */
let releaseTimeZone: () => void = () => undefined;

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  account = { ...ME };
  setDeviceLocale("en");
  fetchMock.mockImplementation(async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (init?.method === "PATCH" && url.endsWith("/v1/me/preferences")) {
      const body = z
        .object({ timezone: z.string().optional(), preferred_language: z.string().optional() })
        .parse(JSON.parse(bodyOf(init)));
      if (body.timezone !== undefined) {
        // Answered as the account stood when it was asked: before the language changed.
        const answer = { ...account, timezone: body.timezone };
        await new Promise<void>((resolve) => {
          releaseTimeZone = resolve;
        });
        account = { ...account, timezone: body.timezone };
        return json(answer);
      }
      if (body.preferred_language !== undefined) {
        account = { ...account, preferred_language: body.preferred_language };
      }
      return json(account);
    }
    return json(account);
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function wrapper() {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("t"),
      refreshAccessToken: () => Promise.resolve("t"),
    },
    language: () => "en",
  });
  const queryClient = createQueryClient();
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <ApiProvider client={client} queryClient={queryClient}>
        <I18nProvider locale="en">{children}</I18nProvider>
      </ApiProvider>
    );
  };
}

describe("the account's time zone, saved from the device", () => {
  it("is saved once, and its late answer does not undo a language chosen meanwhile", async () => {
    const { result } = renderHook(
      () => {
        useAccountLanguage();
        useAccountTimeZone();
        return useSetLanguage();
      },
      { wrapper: wrapper() },
    );
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([, init]) => bodyOf(init).includes("timezone"))).toBe(true),
    );
    act(() => result.current("ar"));
    await waitFor(() => expect(account.preferred_language).toBe("ar"));
    expect(currentLocale()).toBe("ar");

    await act(async () => {
      releaseTimeZone();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(currentLocale()).toBe("ar");
    expect(
      fetchMock.mock.calls.filter(([, init]) => bodyOf(init).includes("timezone")),
    ).toHaveLength(1);
  });
});
