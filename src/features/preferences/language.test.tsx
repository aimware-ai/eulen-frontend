import { act, renderHook, screen, waitFor } from "@testing-library/react";
import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { currentLocale, setDeviceLocale } from "../../lib/i18n/preference";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));

const { ME_KEY, useAccountLanguage, useSetLanguage } = await import("./usePreferences");
const { Toaster } = await import("../../components/toast/Toaster");

/**
 * The account's language: it becomes the interface's while the account is signed in, the device's
 * again at sign-out, and changing it is saved to the account, undone with a toast if that fails.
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
  preferred_language: "ar",
  web_search_enabled: true,
  sounds_enabled: true,
  reduce_motion: false,
  auto_resume: true,
  reasoning_default: "medium",
  council_reasoning_default: "medium",
  timezone: null,
  created_at: "2026-12-03T09:00:00+00:00",
};

const fetchMock = vi.fn<typeof fetch>();
let account = { ...ME };
let failPatch = false;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "X-Correlation-ID": "corr-lang" },
  });
}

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
        <I18nProvider locale="en">
          {children}
          <Toaster />
        </I18nProvider>
      </ApiProvider>
    );
  };
}

beforeEach(() => {
  account = { ...ME };
  failPatch = false;
  setDeviceLocale("en");
  vi.spyOn(Math, "random").mockReturnValue(0);
  fetchMock.mockImplementation((input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.endsWith("/v1/me")) return Promise.resolve(json(200, account));
    if (url.endsWith("/v1/me/preferences") && init?.method === "PATCH") {
      if (failPatch)
        return Promise.resolve(json(422, { error: { code: "invalid", message: null } }));
      const body: unknown = typeof init.body === "string" ? JSON.parse(init.body) : {};
      account = { ...account, ...(typeof body === "object" && body !== null ? body : {}) };
      return Promise.resolve(json(200, account));
    }
    return Promise.resolve(json(404, { error: { code: "not_found", message: null } }));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  setDeviceLocale("en");
});

describe("the account's language", () => {
  it("becomes the interface's while signed in, stays on the device, and hands back at sign-out", async () => {
    const view = renderHook(() => useAccountLanguage(), { wrapper: wrapper() });
    await waitFor(() => expect(currentLocale()).toBe("ar"));
    expect(document.documentElement).toHaveAttribute("lang", "ar");
    expect(document.documentElement).toHaveAttribute("dir", "rtl");
    expect(window.localStorage.getItem("eulen.locale")).toBe("ar");
    view.unmount();
    // The device keeps the account's last language, so the next visit opens in it.
    expect(currentLocale()).toBe("ar");
  });

  it("changes at once and is saved to the account", async () => {
    const view = renderHook(
      () => {
        useAccountLanguage();
        return useSetLanguage();
      },
      { wrapper: wrapper() },
    );
    await waitFor(() => expect(currentLocale()).toBe("ar"));
    act(() => view.result.current("en"));
    expect(currentLocale()).toBe("en");
    await waitFor(() => expect(account.preferred_language).toBe("en"));
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === "PATCH");
    expect(patch?.[1]?.body).toBe(JSON.stringify({ preferred_language: "en" }));
    expect(currentLocale()).toBe("en");
  });

  it("goes back to the saved language, with a toast saying so, when saving fails", async () => {
    const view = renderHook(
      () => {
        useAccountLanguage();
        return useSetLanguage();
      },
      { wrapper: wrapper() },
    );
    await waitFor(() => expect(currentLocale()).toBe("ar"));
    failPatch = true;
    act(() => view.result.current("en"));
    expect(currentLocale()).toBe("en");
    await waitFor(() => expect(currentLocale()).toBe("ar"));
    expect(await screen.findAllByText("Language not saved")).not.toHaveLength(0);
  });

  it("keeps the new language when a read of the account from before the save answers after it", async () => {
    const view = renderHook(
      () => {
        useAccountLanguage();
        return { set: useSetLanguage(), queryClient: useQueryClient() };
      },
      { wrapper: wrapper() },
    );
    await waitFor(() => expect(currentLocale()).toBe("ar"));

    // The save waits until a read of the account has started; that read answers with the account
    // as it was before the save, and only after the save's own answer.
    const before = { ...account };
    const patch = Promise.withResolvers<void>();
    const read = Promise.withResolvers<void>();
    fetchMock.mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith("/v1/me/preferences") && init?.method === "PATCH") {
        await patch.promise;
        account = { ...account, preferred_language: "en" };
        return json(200, account);
      }
      if (url.endsWith("/v1/me")) {
        await read.promise;
        return json(200, before);
      }
      return json(404, { error: { code: "not_found", message: null } });
    });

    act(() => view.result.current.set("en"));
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([, init]) => init?.method === "PATCH")).toBe(true),
    );
    // Started while the save is on its way, as a screen mounting in the new language does.
    void view.result.current.queryClient.refetchQueries({ queryKey: ME_KEY });
    await act(async () => {
      patch.resolve();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(currentLocale()).toBe("en");
    await act(async () => {
      read.resolve();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(currentLocale()).toBe("en");
  });
});
