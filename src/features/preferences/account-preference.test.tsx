import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { z } from "../../lib/api/zod";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));

const { useMe, useSetAccountPreference } = await import("./usePreferences");

/**
 * A preference the backend acts on (`useSetAccountPreference`) is shown as chosen at once and saved in
 * order. When a save fails, only the latest choice may be undone, and only back to what the backend
 * last confirmed: never to an earlier choice that was itself never saved, and never over a later choice
 * still being saved.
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
  web_search_enabled: true,
  sounds_enabled: true,
  reduce_motion: false,
  auto_resume: true,
  reasoning_default: "low",
  council_reasoning_default: "low",
  timezone: "Asia/Riyadh",
  created_at: "2026-12-03T09:00:00+00:00",
};

const fetchMock = vi.fn<typeof fetch>();
let account = { ...ME };
/** How each write of `web_search_enabled` is answered, in the order they are made. */
let answers: ("ok" | "refused" | Promise<"ok" | "refused">)[] = [];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** A gate a test opens when it chooses: the answer the write waits for. */
function gate(): { answer: Promise<"ok" | "refused">; open: (to: "ok" | "refused") => void } {
  const { promise, resolve } = Promise.withResolvers<"ok" | "refused">();
  return { answer: promise, open: resolve };
}

beforeEach(() => {
  account = { ...ME };
  answers = [];
  fetchMock.mockImplementation(async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (init?.method === "PATCH" && url.endsWith("/v1/me/preferences")) {
      const body = z
        .object({ web_search_enabled: z.boolean() })
        .parse(JSON.parse(typeof init.body === "string" ? init.body : ""));
      const outcome = await (answers.shift() ?? "ok");
      if (outcome === "refused") {
        // Not retried by the client: the write fails at once.
        return json({ error: { code: "invalid_request", message: null } }, 422);
      }
      account = { ...account, web_search_enabled: body.web_search_enabled };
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

function render() {
  return renderHook(() => ({ me: useMe(), set: useSetAccountPreference("web_search_enabled") }), {
    wrapper: wrapper(),
  });
}

const writes = () => fetchMock.mock.calls.filter(([, init]) => init?.method === "PATCH").length;

describe("a preference the backend acts on, when its saves fail", () => {
  it("goes back to what the backend confirmed, not to an earlier choice never saved", async () => {
    const { result } = render();
    await waitFor(() => expect(result.current.me.data?.web_search_enabled).toBe(true));
    answers = ["refused", "refused"];

    act(() => result.current.set(false));
    act(() => result.current.set(true));
    await waitFor(() => expect(writes()).toBe(2));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    expect(account.web_search_enabled).toBe(true);
    expect(result.current.me.data?.web_search_enabled).toBe(true);
  });

  it("keeps a later choice still being saved when an earlier save fails", async () => {
    const { result } = render();
    await waitFor(() => expect(result.current.me.data?.web_search_enabled).toBe(true));
    const second = gate();
    const third = gate();
    answers = ["refused", second.answer, third.answer];

    act(() => result.current.set(false));
    act(() => result.current.set(true));
    act(() => result.current.set(false));
    // The first save has failed; the latest choice, off, is still on its way.
    await waitFor(() => expect(writes()).toBe(2));
    expect(result.current.me.data?.web_search_enabled).toBe(false);

    // The second save's answer describes the account before the third: the third's choice stays.
    await act(async () => {
      second.open("ok");
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(result.current.me.data?.web_search_enabled).toBe(false);

    await act(async () => {
      third.open("ok");
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(account.web_search_enabled).toBe(false);
    expect(result.current.me.data?.web_search_enabled).toBe(false);
  });
});

describe("auto-resume, from a backend that has not published it", () => {
  it("reads the account without it, so nothing offers a switch the backend would not honour", async () => {
    const { meSchema } = await import("./api");
    const { auto_resume: _, ...older } = ME;
    expect(meSchema.parse(older).auto_resume).toBeUndefined();
    expect(meSchema.parse(ME).auto_resume).toBe(true);
  });
});
