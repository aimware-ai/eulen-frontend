import { onlineManager } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "../../lib/api/zod";
import { ApiProvider, createApiClient, createQueryClient } from "../../lib/api";
import { I18nProvider } from "../../lib/i18n/I18nProvider";

vi.mock("../../lib/sound/sound", () => ({ cue: vi.fn<() => void>(), soundInput: () => "mouse" }));

const { PreferenceSwitches } = await import("./PreferenceSwitches");
const { useAccountPreferences } = await import("./usePreferences");
const { Toaster } = await import("../../components/toast/Toaster");
const { toast } = await import("../../components/toast/toast");
const motion = await import("../../lib/motion/preference");
const sound = await import("../../lib/sound/preference");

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
  sounds_enabled: false,
  reduce_motion: false,
  auto_resume: true,
  reasoning_default: "medium",
  council_reasoning_default: "medium",
  timezone: null,
  created_at: "2026-12-03T09:00:00+00:00",
};

type Answer = () => Promise<Response> | Response;

/** What a held answer is released with before the request that holds it is sent. */
function unanswered(_response: Response): void {}

/** A request that never reached the server. */
function offline(): Promise<Response> {
  return Promise.reject(new TypeError("Failed to fetch"));
}

const fetchMock = vi.fn<typeof fetch>();
/** The account as the backend holds it. */
let account = { ...ME };
/** How the next PATCHes are answered, in order; once empty, they succeed. */
let patchAnswers: Answer[] = [];

function json(
  status: number,
  body: unknown,
  correlationId = "corr-ok",
  contentLanguage?: string,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "X-Correlation-ID": correlationId,
      ...(contentLanguage === undefined ? {} : { "Content-Language": contentLanguage }),
    },
  });
}

function patches() {
  return fetchMock.mock.calls.filter(([, init]) => init?.method === "PATCH");
}

function patchBody(index: number): unknown {
  const body = patches()[index]?.[1]?.body;
  return typeof body === "string" ? JSON.parse(body) : undefined;
}

function succeed(body: Record<string, boolean>): Response {
  account = { ...account, ...body };
  return json(200, account);
}

beforeEach(() => {
  window.localStorage.clear();
  account = { ...ME };
  patchAnswers = [];
  // Retries wait a random share of their backoff; none, here.
  vi.spyOn(Math, "random").mockReturnValue(0);
  fetchMock.mockImplementation(async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (init?.method === "GET" && url.endsWith("/v1/me")) return json(200, account);
    if (init?.method === "PATCH" && url.endsWith("/v1/me/preferences")) {
      const body = z
        .record(z.string(), z.boolean())
        .parse(JSON.parse(typeof init.body === "string" ? init.body : "{}"));
      const answer = patchAnswers.shift();
      if (answer) return answer();
      return succeed(body);
    }
    return json(404, { error: { code: "not_found", message: null } });
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  act(() => toast.dismiss());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
  motion.setAccountReduceMotion(null);
  sound.setAccountSoundsEnabled(null);
  motion.setDeviceReduceMotion(false);
  sound.setDeviceSoundsEnabled(true);
  onlineManager.setOnline(true);
});

function Account({ signedIn }: { signedIn: boolean }) {
  return signedIn ? <SignedIn /> : null;
}

function SignedIn() {
  useAccountPreferences();
  return <PreferenceSwitches />;
}

function setup({ refresh = "token" }: { refresh?: string | null } = {}) {
  const client = createApiClient({
    baseUrl: "https://api.test",
    tokens: {
      getAccessToken: () => Promise.resolve("token"),
      refreshAccessToken: () => Promise.resolve(refresh),
    },
    language: () => "en",
  });
  const queryClient = createQueryClient();
  const tree = (signedIn: boolean) => (
    <I18nProvider locale="en">
      <ApiProvider client={client} queryClient={queryClient}>
        <Account signedIn={signedIn} />
      </ApiProvider>
      <Toaster />
    </I18nProvider>
  );
  const view = render(tree(true));
  return {
    ...view,
    queryClient,
    user: userEvent.setup(),
    /** Signs out: the account's components unmount, as at sign-out. */
    signOut: () => view.rerender(tree(false)),
  };
}

const sounds = () => screen.getByRole("switch", { name: "Sounds" });
const reduceMotion = () => screen.getByRole("switch", { name: "Reduce motion" });

/** The failure or success toast on screen, ignoring any Base UI keeps mounted while it leaves. */
function card(): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>(".eulen-toast")].find(
    (element) => !element.hasAttribute("data-ending-style"),
  );
}

async function loaded() {
  await waitFor(() => expect(sounds()).not.toBeChecked());
}

/** A request held until the test answers it; `answer` is replaced once the request is sent. */
function held() {
  const hold = { answer: unanswered };
  const respond = (): Promise<Response> =>
    new Promise<Response>((resolve) => (hold.answer = resolve));
  return { hold, respond };
}

const unavailable = () =>
  json(503, { error: { code: "provider_unavailable", message: null } }, "corr-503");

describe("preferences", () => {
  it("says it is loading until GET /v1/me answers, and draws no switch from the device's values", async () => {
    const me = held();
    fetchMock.mockImplementationOnce(me.respond);
    setup();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("status")).toHaveTextContent("Loading your settings…");
    expect(screen.queryByRole("switch")).toBeNull();

    await act(async () => me.hold.answer(json(200, ME)));
    await loaded();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("says when the settings did not load, and loads them on Try again", async () => {
    fetchMock.mockImplementationOnce(offline);
    fetchMock.mockImplementationOnce(offline);
    fetchMock.mockImplementationOnce(offline);
    const { user } = setup();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Your settings didn’t load");
    expect(alert).toHaveTextContent("Check your connection, then try again.");
    expect(screen.queryByRole("switch")).toBeNull();

    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    await loaded();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("applies the account's values from GET /v1/me, and hands back to the device on sign-out", async () => {
    account = { ...ME, sounds_enabled: false, reduce_motion: true };
    const { signOut } = setup();
    await waitFor(() => expect(reduceMotion()).toBeChecked());
    expect(sounds()).not.toBeChecked();
    expect(sound.soundsEnabled()).toBe(false);
    expect(motion.reduceMotionSetting()).toBe(true);

    signOut();
    expect(sound.soundsEnabled()).toBe(true);
    expect(motion.reduceMotionSetting()).toBe(false);
  });

  it("applies a change at once and writes only that preference, repeatably", async () => {
    const { user } = setup();
    await loaded();
    const write = held();
    patchAnswers = [write.respond];

    await user.click(reduceMotion());

    expect(reduceMotion()).toBeChecked();
    expect(motion.reduceMotionSetting()).toBe(true);
    await waitFor(() => expect(patches()).toHaveLength(1));
    expect(patchBody(0)).toEqual({ reduce_motion: true });
    const headers = new Headers(patches()[0]?.[1]?.headers);
    expect(headers.get("Idempotency-Key")).toMatch(/^[0-9a-f-]{36}$/);
    expect(headers.get("Authorization")).toBe("Bearer token");

    await act(async () => write.hold.answer(succeed({ reduce_motion: true })));
    await waitFor(() => expect(account.reduce_motion).toBe(true));
    expect(reduceMotion()).toBeChecked();
    expect(card()).toBeUndefined();
  });

  it("goes back after the client's retries and says so with a next step and the reference; a retry saves it in place", async () => {
    const { user } = setup();
    await loaded();
    patchAnswers = [unavailable, unavailable, unavailable];

    await user.click(sounds());

    await waitFor(() => expect(card()).toHaveTextContent("Sounds setting not saved"));
    const failure = card();
    if (!failure) throw new Error("no toast");
    expect(failure).toHaveTextContent("The switch is back where it was. Try again in a moment.");
    expect(failure).toHaveTextContent("corr-503");
    expect(patches()).toHaveLength(3);
    expect(sounds()).not.toBeChecked();
    expect(sound.soundsEnabled()).toBe(false);

    await user.click(within(failure).getByText("Try again"));
    await waitFor(() => expect(card()).toHaveTextContent("Sounds setting saved"));
    expect(document.querySelectorAll(".eulen-toast:not([data-ending-style])")).toHaveLength(1);
    expect(sounds()).toBeChecked();
    expect(account.sounds_enabled).toBe(true);
    expect(patchBody(3)).toEqual({ sounds_enabled: true });
  });

  it("offers no retry for a failure a repeat cannot fix, and shows the backend's own words", async () => {
    const { user } = setup();
    await loaded();
    patchAnswers = [
      () => json(422, { detail: [{ type: "bool_parsing" }] }, "corr-422"),
      () =>
        json(
          403,
          { error: { code: "not_entitled", message: "Your plan doesn't include this." } },
          "corr-403",
          "en",
        ),
    ];

    await user.click(reduceMotion());
    await waitFor(() => expect(card()).toHaveTextContent("Something went wrong on our side."));
    expect(within(card() ?? document.body).queryByText("Try again")).toBeNull();
    expect(card()).toHaveTextContent("corr-422");
    expect(patches()).toHaveLength(1);

    await user.click(reduceMotion());
    await waitFor(() => expect(card()).toHaveTextContent("Your plan doesn't include this."));
    expect(card()?.querySelector(".eulen-toast-description")).toHaveAttribute("lang", "en");
    expect(reduceMotion()).not.toBeChecked();
  });

  it("writes the backend's message in its own language and direction when it differs from the interface's", async () => {
    // The account reads Arabic, so the backend answers in Arabic; this interface is English.
    const message = "خطأ في الخادم، حاول مرة أخرى بعد قليل.";
    const { user } = setup();
    await loaded();
    patchAnswers = [() => json(409, { error: { code: "conflict", message } }, "corr-409", "ar")];

    await user.click(reduceMotion());

    await waitFor(() => expect(card()).toHaveTextContent(message));
    const description = card()?.querySelector(".eulen-toast-description");
    expect(description).toHaveTextContent(message);
    expect(description).toHaveAttribute("lang", "ar");
    expect(description).toHaveAttribute("dir", "rtl");
    // The title, from the interface's catalog, stays English.
    expect(card()).toHaveTextContent("Reduce motion setting not saved");
  });

  it("takes the message's language from the backend's word for it, never from its letters", async () => {
    // Latin letters, but the backend says Arabic: the stated language decides.
    const stated = "Eulen 2";
    const { user } = setup();
    await loaded();
    patchAnswers = [
      () => json(409, { error: { code: "conflict", message: stated } }, "corr-a", "ar"),
      () => json(409, { error: { code: "conflict", message: "بلا لغة مذكورة" } }, "corr-b"),
    ];

    await user.click(reduceMotion());
    await waitFor(() => expect(card()).toHaveTextContent(stated));
    expect(card()?.querySelector(".eulen-toast-description")).toHaveAttribute("lang", "ar");

    // No language named: the message keeps no stated language and resolves its own direction.
    await user.click(reduceMotion());
    await waitFor(() => expect(card()).toHaveTextContent("بلا لغة مذكورة"));
    const description = card()?.querySelector(".eulen-toast-description");
    expect(description).not.toHaveAttribute("lang");
    expect(description).toHaveAttribute("dir", "auto");
  });

  it("retries a lost connection, then says to check it", async () => {
    const { user } = setup();
    await loaded();
    patchAnswers = [offline, offline, offline];

    await user.click(reduceMotion());

    await waitFor(() => expect(card()).toHaveTextContent("Reduce motion setting not saved"));
    expect(card()).toHaveTextContent("Check your connection, then try again.");
    // The client's three attempts, all with the same key.
    expect(patches()).toHaveLength(3);
    const keys = patches().map(([, init]) => new Headers(init?.headers).get("Idempotency-Key"));
    expect(new Set(keys).size).toBe(1);
    expect(reduceMotion()).not.toBeChecked();
    expect(motion.reduceMotionSetting()).toBe(false);
  });

  it("fails and goes back while the device reports no connection, instead of waiting unseen", async () => {
    const { user } = setup();
    await loaded();
    onlineManager.setOnline(false);
    patchAnswers = [offline, offline, offline];

    await user.click(reduceMotion());

    await waitFor(() => expect(card()).toHaveTextContent("Check your connection, then try again."));
    expect(reduceMotion()).not.toBeChecked();
  });

  it("asks to sign in again when the session has ended, with nothing to retry", async () => {
    const { user } = setup({ refresh: null });
    await loaded();
    patchAnswers = [() => json(401, { error: { code: "unauthenticated", message: null } })];

    await user.click(reduceMotion());

    await waitFor(() => expect(card()).toHaveTextContent("Sign in again to change it."));
    expect(within(card() ?? document.body).queryByText("Try again")).toBeNull();
    expect(reduceMotion()).not.toBeChecked();
  });

  it("writes one at a time in order, and an older failure never undoes a newer choice", async () => {
    const { user } = setup();
    await loaded();
    const first = held();
    patchAnswers = [first.respond];

    // On, off, on: the newest choice differs from what the backend holds.
    await user.click(reduceMotion());
    await user.click(reduceMotion());
    await user.click(reduceMotion());
    expect(reduceMotion()).toBeChecked();
    // The later writes wait for the first.
    await waitFor(() => expect(patches()).toHaveLength(1));

    await act(async () =>
      first.hold.answer(json(400, { error: { code: "invalid_scope", message: null } }, "corr-400")),
    );
    await waitFor(() => expect(account.reduce_motion).toBe(true));
    expect(patches().map((_, index) => patchBody(index))).toEqual([
      { reduce_motion: true },
      { reduce_motion: false },
      { reduce_motion: true },
    ]);
    expect(reduceMotion()).toBeChecked();
    expect(motion.reduceMotionSetting()).toBe(true);
    expect(card()).toBeUndefined();
  });

  it("keeps the student's choice when a read of the account answers while a write is in flight", async () => {
    const { user, queryClient } = setup();
    await loaded();
    const write = held();
    patchAnswers = [write.respond];

    await user.click(reduceMotion());
    await waitFor(() => expect(patches()).toHaveLength(1));
    // A read that crossed the write, answered with the account as it was before it.
    await act(() => queryClient.refetchQueries({ queryKey: ["me"] }));
    expect(reduceMotion()).toBeChecked();

    await act(async () => write.hold.answer(succeed({ reduce_motion: true })));
    await waitFor(() => expect(account.reduce_motion).toBe(true));
    expect(reduceMotion()).toBeChecked();
    // The write's answer is now what the cache holds, so a later equal read changes nothing.
    expect(queryClient.getQueryData<{ reduce_motion: boolean }>(["me"])?.reduce_motion).toBe(true);
  });

  it("after sign-out, closes its failure toast and changes nothing a late write reports", async () => {
    const { user, signOut } = setup();
    await loaded();
    patchAnswers = [unavailable, unavailable, unavailable];
    await user.click(sounds());
    await waitFor(() => expect(card()).toHaveTextContent("Sounds setting not saved"));

    const late = held();
    patchAnswers = [late.respond];
    await user.click(reduceMotion());
    await waitFor(() => expect(patches()).toHaveLength(4));

    signOut();
    await waitFor(() => expect(card()).toBeUndefined());
    expect(motion.reduceMotionSetting()).toBe(false);

    await act(async () => late.hold.answer(succeed({ reduce_motion: true })));
    await waitFor(() => expect(account.reduce_motion).toBe(true));
    // The device's value still applies, and nothing appeared.
    expect(motion.reduceMotionSetting()).toBe(false);
    expect(card()).toBeUndefined();
  });
});
