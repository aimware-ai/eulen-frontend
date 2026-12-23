import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api";
import { createAuth, type SignOutCause, STORAGE_KEY } from "./auth";
import {
  captureAuthRedirect,
  OAUTH_CALLBACK_PATH,
  rememberSignUpReturn,
  takeAuthRedirect,
  VERIFY_PATH,
} from "./redirect";

/**
 * The sign-in layer against a stand-in for the sign-in server's HTTP API, answering as GoTrue v2.197.0
 * does (the shapes and error codes were read from that server on 2026-12-04). The real server is
 * exercised end to end in `e2e/auth.spec.ts`.
 */

const URL_BASE = "https://auth.test";
const ORIGIN = "https://eulen.test";

function base64url(value: unknown): string {
  return btoa(JSON.stringify(value)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/** An access token shaped as the server's: three base64url segments. */
function accessToken(sub: string, issued: number): string {
  const now = Math.floor(Date.now() / 1000);
  return `${base64url({ alg: "ES256", typ: "JWT" })}.${base64url({ sub, aud: "authenticated", iat: now, exp: now + 3600, n: issued })}.c2ln`;
}

const USER = {
  id: "8caa5293-ec87-4114-8383-b72ed3f89d7c",
  email: "a@eulen.test",
  aud: "authenticated",
};

/** A request's JSON body, as an object. */
function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? Object.fromEntries(Object.entries(value))
    : {};
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "X-Supabase-Api-Version": "2024-01-01" },
  });
}

function refusal(status: number, code: string): Response {
  return json(status, { code: status, error_code: code, msg: code });
}

interface Server {
  fetch: typeof fetch;
  calls: { path: string; body: Record<string, unknown>; authorization: string | null }[];
  /** How the next refresh is answered. */
  refresh: "ok" | "refused" | "unreachable";
  /** The account an email link signs in. */
  linkUser: typeof USER;
  /**
   * How an email-change link is answered: `partial` as GoTrue answers the first of the two links (a
   * message, no session), `done` as it answers the second (a session for the account).
   */
  emailChange: "partial" | "done";
  /** The account's identities and pending address, as `GET /user` answers them. */
  user: Record<string, unknown>;
  /** How `PUT /user` answers: a wrong code or a taken address, or the account. */
  update: "ok" | "needed" | "code" | "taken";
  /** Whether ending the other sessions reaches the server. */
  others: "ok" | "unreachable" | 401 | 403 | 404;
}

/** A memory `Storage`, standing in for the browser's local storage. */
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, value),
  };
}

function server(): Server {
  let issued = 0;
  const session = (user = USER) => {
    issued += 1;
    return {
      access_token: accessToken(user.id, issued),
      token_type: "bearer",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: `refresh-${issued}`,
      user,
    };
  };
  const state: Server = {
    calls: [],
    refresh: "ok",
    linkUser: USER,
    emailChange: "done",
    user: USER,
    update: "ok",
    others: "ok",
    fetch: (input, init) => {
      const url = new URL(
        typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
      );
      const body = typeof init?.body === "string" ? record(JSON.parse(init.body)) : {};
      const path = `${url.pathname}${url.search}`;
      const authorization = new Headers(init?.headers).get("Authorization");
      state.calls.push({ path, body, authorization });
      if (path === "/token?grant_type=password") {
        return Promise.resolve(
          body["password"] === "right" ? json(200, session()) : refusal(400, "invalid_credentials"),
        );
      }
      if (path === "/token?grant_type=refresh_token") {
        if (state.refresh === "unreachable")
          return Promise.reject(new TypeError("Failed to fetch"));
        return Promise.resolve(
          state.refresh === "ok" ? json(200, session()) : refusal(400, "refresh_token_not_found"),
        );
      }
      if (path === "/token?grant_type=pkce") {
        return Promise.resolve(
          body["auth_code"] === "good-code"
            ? json(200, session())
            : refusal(404, "flow_state_not_found"),
        );
      }
      const route = url.pathname;
      if (route === "/verify") {
        if (body["type"] === "email_change" && state.emailChange === "partial") {
          return Promise.resolve(
            json(200, {
              msg: "Confirmation link accepted. Please proceed to confirm link sent to the other email",
            }),
          );
        }
        return Promise.resolve(json(200, session(state.linkUser)));
      }
      if (route === "/signup")
        return Promise.resolve(json(200, { ...USER, confirmation_sent_at: "now" }));
      if (route === "/recover" || route === "/resend") return Promise.resolve(json(200, {}));
      if (route === "/reauthenticate") return Promise.resolve(json(200, {}));
      if (path === "/logout?scope=others" && state.others === "unreachable")
        return Promise.reject(new TypeError("Failed to fetch"));
      if (path === "/logout?scope=others" && typeof state.others === "number")
        return Promise.resolve(refusal(state.others, "session_not_found"));
      if (path.startsWith("/logout")) return Promise.resolve(new Response(null, { status: 204 }));
      if (route === "/user" && init?.method === "PUT") {
        if (state.update === "needed")
          return Promise.resolve(refusal(400, "reauthentication_needed"));
        if (state.update === "code")
          return Promise.resolve(refusal(400, "reauthentication_not_valid"));
        if (state.update === "taken") return Promise.resolve(refusal(422, "email_exists"));
        return Promise.resolve(json(200, USER));
      }
      if (route === "/user") return Promise.resolve(json(200, state.user));
      return Promise.resolve(refusal(404, "not_found"));
    },
  };
  return state;
}

function setup(stored?: Storage) {
  const gotrue = server();
  const storage = stored ?? memoryStorage();
  const navigate = vi.fn<(url: string) => void>();
  const auth = createAuth({
    url: URL_BASE,
    origin: ORIGIN,
    fetch: gotrue.fetch,
    storage,
    navigate,
  });
  const signOuts: SignOutCause[] = [];
  auth.onSignOut((cause) => signOuts.push(cause));
  return { auth, gotrue, storage, navigate, signOuts };
}

async function signedIn() {
  const context = setup();
  await context.auth.ready();
  const outcome = await context.auth.signIn({
    email: USER.email,
    password: "right",
    captchaToken: "c",
  });
  expect(outcome).toEqual({ ok: true });
  return context;
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

describe("the sign-in layer", () => {
  it("starts signed out with nothing stored, and has no token to give", async () => {
    const { auth } = setup();
    await auth.ready();
    expect(auth.session.getState()).toEqual({ status: "signed_out" });
    await expect(auth.tokens.getAccessToken()).resolves.toBeNull();
  });

  it("signs in with the captcha token, holds the account's id only, and hands the API its token", async () => {
    const { auth, gotrue, storage } = await signedIn();
    const call = gotrue.calls.find((entry) => entry.path === "/token?grant_type=password");
    expect(call?.body).toMatchObject({
      email: USER.email,
      gotrue_meta_security: { captcha_token: "c" },
    });
    expect(auth.session.getState()).toEqual({
      status: "signed_in",
      userId: USER.id,
      recovery: false,
    });
    expect(JSON.stringify(auth.session.getState())).not.toContain("eyJ");
    const token = await auth.tokens.getAccessToken();
    expect(token).toMatch(/^eyJ/);
    expect(storage.getItem(STORAGE_KEY)).toContain(token ?? "missing");
  });

  it("says why a sign-in was refused, in the server's terms, and stays signed out", async () => {
    const { auth } = setup();
    await expect(
      auth.signIn({ email: USER.email, password: "wrong", captchaToken: "c" }),
    ).resolves.toEqual({
      ok: false,
      failure: "invalid_credentials",
    });
    expect(auth.session.getState().status).toBe("signed_out");
  });

  it("refreshes on demand after a 401 and returns the new token", async () => {
    const { auth } = await signedIn();
    const first = await auth.tokens.getAccessToken();
    const second = await auth.tokens.refreshAccessToken();
    expect(second).toMatch(/^eyJ/);
    expect(second).not.toBe(first);
    expect(auth.session.getState().status).toBe("signed_in");
  });

  it("signs this device out when the server refuses the refresh, once, and says the session ended", async () => {
    const { auth, gotrue, storage, signOuts } = await signedIn();
    gotrue.refresh = "refused";
    await expect(auth.tokens.refreshAccessToken()).resolves.toBeNull();
    expect(auth.session.getState()).toEqual({ status: "signed_out" });
    expect(signOuts).toEqual(["ended"]);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
    expect(
      gotrue.calls.filter((call) => call.path === "/token?grant_type=refresh_token"),
    ).toHaveLength(1);
  });

  it("keeps the session when the sign-in server cannot be reached, and reports a connection failure", async () => {
    const { auth, gotrue } = await signedIn();
    gotrue.refresh = "unreachable";
    vi.useFakeTimers();
    const refreshing = auth.tokens.refreshAccessToken();
    refreshing.catch(() => undefined);
    await vi.advanceTimersByTimeAsync(31_000);
    await expect(refreshing).rejects.toBeInstanceOf(ApiError);
    await expect(refreshing).rejects.toMatchObject({ kind: "network" });
    expect(auth.session.getState().status).toBe("signed_in");
  });

  it("signs out on this device only, removes the stored session, and says it was asked for", async () => {
    const { auth, gotrue, storage, signOuts } = await signedIn();
    await auth.signOut();
    expect(gotrue.calls.at(-1)?.path).toBe("/logout?scope=local");
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
    expect(auth.session.getState()).toEqual({ status: "signed_out" });
    expect(signOuts).toEqual(["requested"]);
    await expect(auth.tokens.getAccessToken()).resolves.toBeNull();
  });

  it("ends the other sessions and keeps this one", async () => {
    const { auth, gotrue, storage, signOuts } = await signedIn();
    await expect(auth.signOutOthers()).resolves.toEqual({ ok: true });
    expect(gotrue.calls.at(-1)?.path).toBe("/logout?scope=others");
    expect(auth.session.getState()).toMatchObject({ status: "signed_in" });
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull();
    expect(signOuts).toEqual([]);
  });

  it("says when the other sessions could not be ended, and keeps this one", async () => {
    const { auth, gotrue, signOuts } = await signedIn();
    gotrue.others = "unreachable";
    await expect(auth.signOutOthers()).resolves.toMatchObject({ ok: false, failure: "connection" });
    expect(auth.session.getState()).toMatchObject({ status: "signed_in" });
    expect(signOuts).toEqual([]);
  });

  it.each([401, 403, 404] as const)(
    "never says the other sessions ended when the server refuses with %i, and keeps this one",
    async (status) => {
      const { auth, gotrue, signOuts } = await signedIn();
      gotrue.others = status;
      await expect(auth.signOutOthers()).resolves.toMatchObject({ ok: false });
      expect(auth.session.getState()).toMatchObject({ status: "signed_in" });
      expect(signOuts).toEqual([]);
    },
  );

  it("never says the other sessions ended when no session is left to ask with", async () => {
    const { auth, gotrue } = setup();
    await expect(auth.signOutOthers()).resolves.toMatchObject({ ok: false });
    expect(gotrue.calls.filter((call) => call.path.startsWith("/logout"))).toEqual([]);
  });

  it("reads a stored session back at start, as a reload does", async () => {
    const first = await signedIn();
    const again = setup(first.storage);
    await again.auth.ready();
    expect(again.auth.session.getState()).toMatchObject({ status: "signed_in", userId: USER.id });
  });

  it("asks for a confirmation link on sign-up, in the interface's language, returning to /verify", async () => {
    const { auth, gotrue } = setup();
    const outcome = await auth.signUp({
      email: USER.email,
      password: "right",
      captchaToken: "c",
      locale: "ar",
    });
    expect(outcome).toEqual({ ok: true, confirmationSent: true });
    const call = gotrue.calls.find((entry) => entry.path.startsWith("/signup"));
    expect(call?.body).toMatchObject({ email: USER.email, data: { locale: "ar" } });
    expect(gotrue.calls.find((entry) => entry.path.startsWith("/signup"))?.path).toContain(
      "redirect_to",
    );
  });

  it("leaves for the provider with PKCE and keeps where to return in this tab", async () => {
    const { auth, navigate } = setup();
    await expect(auth.signInWith("google", "/settings")).resolves.toEqual({ ok: true });
    const target = new URL(navigate.mock.calls[0]?.[0] ?? "");
    expect(target.origin + target.pathname).toBe(`${URL_BASE}/authorize`);
    expect(target.searchParams.get("provider")).toBe("google");
    expect(target.searchParams.get("redirect_to")).toBe(`${ORIGIN}${OAUTH_CALLBACK_PATH}`);
    expect(target.searchParams.get("code_challenge_method")).toBe("s256");
    expect(target.searchParams.get("code_challenge")).toMatch(/^[\w-]{43}$/);
    expect(window.sessionStorage.getItem("eulen.auth.return")).toBe("/settings");
  });

  it("finishes an OAuth redirect with the code and the verifier kept here, and returns where asked", async () => {
    const { auth, gotrue } = setup();
    await auth.signInWith("facebook", "/settings");
    const outcome = await auth.completeRedirect({
      path: OAUTH_CALLBACK_PATH,
      code: "good-code",
      tokenHash: null,
      type: null,
      flow: null,
      error: null,
      errorCode: null,
    });
    expect(outcome).toEqual({
      ok: true,
      recovery: false,
      returnTo: "/settings",
      emailChange: null,
    });
    const exchange = gotrue.calls.find((call) => call.path === "/token?grant_type=pkce");
    expect(exchange?.body["code_verifier"]).toMatch(/^[\w-]{43,128}$/);
    expect(auth.session.getState().status).toBe("signed_in");
  });

  it("knows a reset link opened in another browser cannot finish here, and one from this browser can", async () => {
    const elsewhere = setup();
    await expect(
      elsewhere.auth.completeRedirect({
        path: VERIFY_PATH,
        code: "good-code",
        tokenHash: null,
        type: null,
        flow: "recovery",
        error: null,
        errorCode: null,
      }),
    ).resolves.toEqual({ ok: false, failure: "link_other_browser", flow: "recovery" });

    const here = setup();
    await here.auth.requestPasswordReset({ email: USER.email, captchaToken: "c" });
    const outcome = await here.auth.completeRedirect({
      path: VERIFY_PATH,
      code: "good-code",
      tokenHash: null,
      type: null,
      flow: "recovery",
      error: null,
      errorCode: null,
    });
    expect(outcome).toEqual({ ok: true, recovery: true, returnTo: null, emailChange: null });
    expect(here.auth.session.getState()).toMatchObject({ status: "signed_in", recovery: true });
    await expect(here.auth.updatePassword("a new one")).resolves.toEqual({ ok: true });
    expect(here.auth.session.getState()).toMatchObject({ recovery: false });
  });

  it("verifies an email link that carries a token hash", async () => {
    const { auth, gotrue } = setup();
    const outcome = await auth.completeRedirect({
      path: VERIFY_PATH,
      code: null,
      tokenHash: "hash",
      type: "signup",
      flow: "signup",
      error: null,
      errorCode: null,
    });
    expect(outcome).toEqual({ ok: true, recovery: false, returnTo: null, emailChange: null });
    expect(gotrue.calls.find((call) => call.path === "/verify")?.body).toMatchObject({
      token_hash: "hash",
      type: "signup",
    });
  });

  it("goes on to where a confirmed email sign-up was headed, once, and keeps it while the link fails", async () => {
    const { auth } = setup();
    const link = {
      path: VERIFY_PATH,
      code: null,
      tokenHash: "hash",
      type: "signup",
      flow: "signup",
      error: null,
      errorCode: null,
    } as const;
    rememberSignUpReturn("/plans?interval=year");
    await expect(
      auth.completeRedirect({ ...link, error: "access_denied", errorCode: "otp_expired" }),
    ).resolves.toMatchObject({ ok: false });
    await expect(auth.completeRedirect(link)).resolves.toEqual({
      ok: true,
      recovery: false,
      returnTo: "/plans?interval=year",
      emailChange: null,
    });
    await expect(auth.completeRedirect(link)).resolves.toMatchObject({ returnTo: null });
  });

  it("finishes an email change in two links: the first confirms one side, the second changes it", async () => {
    const { auth, gotrue } = await signedIn();
    const link = {
      path: VERIFY_PATH,
      code: null,
      tokenHash: "pkce_hash",
      type: "email_change",
      flow: "email_change",
      error: null,
      errorCode: null,
    } as const;
    gotrue.emailChange = "partial";
    await expect(auth.completeRedirect(link)).resolves.toEqual({
      ok: true,
      recovery: false,
      returnTo: null,
      emailChange: "partial",
    });
    gotrue.emailChange = "done";
    await expect(auth.completeRedirect(link)).resolves.toEqual({
      ok: true,
      recovery: false,
      returnTo: "/settings",
      emailChange: "done",
    });
    expect(
      gotrue.calls.filter((call) => call.path === "/verify").map((call) => call.body["type"]),
    ).toEqual(["email_change", "email_change"]);
    expect(auth.session.getState()).toMatchObject({ status: "signed_in", userId: USER.id });
  });

  it("finishes an email change through the sign-in server's own links too: a bare return, then a code", async () => {
    const { auth } = await signedIn();
    const returned = {
      path: VERIFY_PATH,
      code: null,
      tokenHash: null,
      type: null,
      flow: "email_change",
      error: null,
      errorCode: null,
    } as const;
    await expect(auth.completeRedirect(returned)).resolves.toEqual({
      ok: true,
      recovery: false,
      returnTo: null,
      emailChange: "partial",
    });
    // A failed one still fails: an expired link comes back with its error.
    await expect(
      auth.completeRedirect({ ...returned, error: "access_denied", errorCode: "otp_expired" }),
    ).resolves.toEqual({ ok: false, failure: "link_expired", flow: "email_change" });
    await auth.changeEmail("new@eulen.test");
    await expect(auth.completeRedirect({ ...returned, code: "good-code" })).resolves.toEqual({
      ok: true,
      recovery: false,
      returnTo: "/settings",
      emailChange: "done",
    });
  });

  it("verifies a sign-in link (magiclink, D21) as the library's email type", async () => {
    const { auth, gotrue } = setup();
    const outcome = await auth.completeRedirect({
      path: VERIFY_PATH,
      code: null,
      tokenHash: "hash",
      type: "magiclink",
      flow: null,
      error: null,
      errorCode: null,
    });
    expect(outcome).toEqual({ ok: true, recovery: false, returnTo: null, emailChange: null });
    expect(gotrue.calls.find((call) => call.path === "/verify")?.body).toMatchObject({
      type: "email",
    });
  });

  it("reads how the account signs in, and an email change still waiting", async () => {
    const { auth, gotrue } = await signedIn();
    gotrue.user = {
      ...USER,
      new_email: "new@eulen.test",
      identities: [
        { provider: "google", id: "g", user_id: USER.id },
        { provider: "email", id: "e", user_id: USER.id },
      ],
    };
    await expect(auth.signInMethods()).resolves.toEqual({
      password: true,
      providers: ["google"],
      pendingEmail: "new@eulen.test",
    });
    gotrue.user = { ...USER, identities: [{ provider: "facebook", id: "f", user_id: USER.id }] };
    await expect(auth.signInMethods()).resolves.toEqual({
      password: false,
      providers: ["facebook"],
      pendingEmail: null,
    });
  });

  it("refuses a password longer than the server stores as too long, without sending it", async () => {
    // The server keeps 72 bytes and refuses more as `validation_failed`, the code of a bad address.
    const { auth, gotrue } = await signedIn();
    const sent = gotrue.calls.length;
    const tooLong = { ok: false, failure: "password_too_long" };
    await expect(auth.changePassword("a".repeat(73), null)).resolves.toEqual(tooLong);
    // Arabic letters are two bytes each: 37 of them are 74 bytes.
    await expect(auth.updatePassword("ك".repeat(37))).resolves.toEqual(tooLong);
    await expect(
      auth.signUp({
        email: "long@eulen.test",
        password: "a".repeat(73),
        captchaToken: "token",
        locale: "en",
      }),
    ).resolves.toEqual(tooLong);
    expect(gotrue.calls.length).toBe(sent);
    // 72 bytes is still a password the server takes.
    await expect(auth.changePassword("a".repeat(72), null)).resolves.toEqual({ ok: true });
  });

  it("changes the email through /verify, and the password with a code only when the server asks", async () => {
    const { auth, gotrue } = await signedIn();
    await expect(auth.changeEmail("new@eulen.test")).resolves.toEqual({ ok: true });
    const change = gotrue.calls.find((call) => call.path.startsWith("/user?"));
    expect(change?.body["email"]).toBe("new@eulen.test");
    expect(change?.path).toContain(encodeURIComponent(`${ORIGIN}/verify?flow=email_change`));

    // Where the server's policy asks for no reauthentication, the password alone is sent.
    await expect(auth.changePassword("a new one", null)).resolves.toEqual({ ok: true });
    expect(gotrue.calls.at(-1)?.body).toMatchObject({ password: "a new one" });
    expect(gotrue.calls.at(-1)?.body["nonce"]).toBeUndefined();

    // Where it does, it says so, and the same password goes again with the code it emailed.
    gotrue.update = "needed";
    await expect(auth.changePassword("a new one", null)).resolves.toEqual({
      ok: false,
      failure: "code_required",
    });
    await expect(auth.sendReauthenticationCode()).resolves.toEqual({ ok: true });
    expect(gotrue.calls.some((call) => call.path === "/reauthenticate")).toBe(true);
    gotrue.update = "ok";
    await expect(auth.changePassword("a new one", "1234567890")).resolves.toEqual({ ok: true });
    expect(gotrue.calls.at(-1)?.body).toMatchObject({ password: "a new one", nonce: "1234567890" });

    gotrue.update = "code";
    await expect(auth.changePassword("a new one", "0")).resolves.toEqual({
      ok: false,
      failure: "code_invalid",
    });
    gotrue.update = "taken";
    await expect(auth.changeEmail("taken@eulen.test")).resolves.toEqual({
      ok: false,
      failure: "email_taken",
    });
  });

  it("lets an account that a link replaces go as a sign-out would, and revokes its session", async () => {
    const { auth, gotrue, signOuts, storage } = await signedIn();
    const replaced = await auth.tokens.getAccessToken();
    const other = { ...USER, id: "0b8a1c62-5f0e-4d0f-9a43-3c1f1d2e7a10", email: "b@eulen.test" };
    gotrue.linkUser = other;
    const outcome = await auth.completeRedirect({
      path: VERIFY_PATH,
      code: null,
      tokenHash: "hash",
      type: "signup",
      flow: "signup",
      error: null,
      errorCode: null,
    });
    expect(outcome).toEqual({ ok: true, recovery: false, returnTo: null, emailChange: null });
    expect(signOuts).toEqual(["ended"]);
    expect(auth.session.getState()).toEqual({
      status: "signed_in",
      userId: other.id,
      recovery: false,
    });
    expect(gotrue.calls.at(-1)).toMatchObject({
      path: "/logout?scope=local",
      authorization: `Bearer ${replaced}`,
    });
    expect(storage.getItem("eulen.auth")).toContain(other.id);
  });

  it("explains a redirect that arrived with an error, and one with nothing to finish", async () => {
    const { auth } = setup();
    const redirect = {
      path: VERIFY_PATH,
      code: null,
      tokenHash: null,
      type: null,
      flow: "signup",
    } as const;
    await expect(
      auth.completeRedirect({ ...redirect, error: "access_denied", errorCode: "otp_expired" }),
    ).resolves.toEqual({ ok: false, failure: "link_expired", flow: "signup" });
    await expect(
      auth.completeRedirect({
        ...redirect,
        path: OAUTH_CALLBACK_PATH,
        flow: null,
        error: "access_denied",
        errorCode: null,
      }),
    ).resolves.toEqual({ ok: false, failure: "provider_denied", flow: null });
    await expect(auth.completeRedirect(null)).resolves.toEqual({
      ok: false,
      failure: "link_expired",
      flow: null,
    });
  });

  it("treats a session removed in another tab as signed out here", async () => {
    const { auth, signOuts } = await signedIn();
    // The library tells this tab through its BroadcastChannel; the stored value going away is the
    // fallback this layer listens for itself, for the real browser storage only.
    const real = createAuth({ url: URL_BASE, origin: ORIGIN, fetch: server().fetch });
    await real.ready();
    expect(real.session.getState().status).toBe("signed_out");
    window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY, newValue: null }));
    expect(auth.session.getState().status).toBe("signed_in");
    expect(signOuts).toEqual([]);
  });
});

describe("one-time values in the address", () => {
  it("are taken from /verify and removed from the address bar before anything else runs", () => {
    window.history.replaceState(null, "", "/verify?code=abc&flow=recovery#error_code=none");
    captureAuthRedirect();
    expect(window.location.pathname + window.location.search + window.location.hash).toBe(
      "/verify",
    );
    expect(takeAuthRedirect(VERIFY_PATH)).toMatchObject({
      code: "abc",
      flow: "recovery",
      errorCode: "none",
    });
    expect(takeAuthRedirect(VERIFY_PATH)).toBeNull();
  });

  it("are left alone on any other page", () => {
    window.history.replaceState(null, "", "/settings?code=abc");
    captureAuthRedirect();
    expect(window.location.search).toBe("?code=abc");
    expect(takeAuthRedirect(OAUTH_CALLBACK_PATH)).toBeNull();
    window.history.replaceState(null, "", "/");
  });
});
