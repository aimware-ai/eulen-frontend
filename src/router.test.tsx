import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStore } from "zustand/vanilla";
import { createApiClient } from "./lib/api";
import { type Auth, AuthProvider, type SessionState, type SignOutCause } from "./lib/auth";
import { setDeviceLocale } from "./lib/i18n/preference";
import { createAppRouter } from "./router";

/** A sign-in step these tests never take. */
function unused() {
  return Promise.resolve({ ok: false as const, failure: "unexpected" as const, flow: null });
}

/**
 * The route guards, against a stand-in sign-in layer whose session the test sets: where each address
 * leads signed out and signed in, and what happens when the session changes while a page is open.
 */
function fakeAuth(initial: SessionState): Auth & { end(cause: SignOutCause): void; enter(): void } {
  const session = createStore<SessionState>(() => initial);
  const listeners = new Set<(cause: SignOutCause) => void>();
  return {
    session,
    tokens: {
      getAccessToken: () => Promise.resolve(null),
      refreshAccessToken: () => Promise.resolve(null),
    },
    ready: () => Promise.resolve(),
    signUp: unused,
    signIn: unused,
    signInWith: unused,
    resendConfirmation: unused,
    requestPasswordReset: unused,
    updatePassword: unused,
    signInMethods: () => Promise.resolve({ password: false, providers: [], pendingEmail: null }),
    changeEmail: unused,
    sendReauthenticationCode: unused,
    changePassword: unused,
    completeRedirect: unused,
    signOut: () => Promise.resolve(),
    signOutOthers: unused,
    onSignOut: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    end(cause) {
      for (const listener of listeners) listener(cause);
      session.setState({ status: "signed_out" }, true);
    },
    enter() {
      session.setState({ status: "signed_in", userId: "u-1", recovery: false }, true);
    },
  };
}

const SIGNED_IN: SessionState = { status: "signed_in", userId: "u-1", recovery: false };

async function renderAt(path: string, auth: ReturnType<typeof fakeAuth>) {
  const api = createApiClient({
    baseUrl: "https://api.test",
    tokens: auth.tokens,
    language: () => "en",
  });
  const router = createAppRouter({
    context: { auth, api },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(
    <AuthProvider auth={auth}>
      <RouterProvider router={router} />
    </AuthProvider>,
  );
  // Screens load as their own chunks; under a full test run that can take longer than a second.
  await waitFor(() => expect(router.state.status).toBe("idle"), { timeout: 5000 });
  return router;
}

beforeEach(() => {
  // Signed-in screens ask the API for the account; these tests only follow where the router goes.
  vi.stubGlobal("fetch", () => new Promise<Response>(() => undefined));
  setDeviceLocale("en");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the routes", () => {
  it("send someone signed out to sign-in, keeping the address they asked for", async () => {
    const router = await renderAt("/settings", fakeAuth({ status: "signed_out" }));
    expect(router.state.location.pathname).toBe("/sign-in");
    expect(router.state.location.search).toEqual({ next: "/settings" });
    expect(
      await screen.findByRole("heading", { level: 1, name: "Sign in to Eulen" }, { timeout: 5000 }),
    ).toBeVisible();
  });

  it("send someone signed in away from sign-in, to where they were headed", async () => {
    const router = await renderAt("/sign-in?next=%2Fsettings", fakeAuth(SIGNED_IN));
    expect(router.state.location.pathname).toBe("/settings");
  });

  it("ignore a return address that leaves the app", async () => {
    const router = await renderAt("/sign-in?next=%2F%2Fevil.example", fakeAuth(SIGNED_IN));
    expect(router.state.location.pathname).toBe("/");
  });

  it("show the not-found screen for an address with no screen, in words", async () => {
    await renderAt("/an-address-with-no-screen", fakeAuth({ status: "signed_out" }));
    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: "This page doesn’t exist" },
        { timeout: 5000 },
      ),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Go to the home page" })).toHaveAttribute("href", "/");
  });

  it("leave the signed-in pages at once when the session ends elsewhere, keeping the page", async () => {
    const auth = fakeAuth(SIGNED_IN);
    const router = await renderAt("/settings", auth);
    act(() => auth.end("ended"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/sign-in"));
    expect(router.state.location.search).toEqual({ next: "/settings" });
  });

  it("go to sign-in without a return address after signing out on purpose", async () => {
    const auth = fakeAuth(SIGNED_IN);
    const router = await renderAt("/settings", auth);
    act(() => auth.end("requested"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/sign-in"));
    expect(router.state.location.search).toEqual({ next: undefined });
  });

  it("move on from sign-in when another tab signs in", async () => {
    const auth = fakeAuth({ status: "signed_out" });
    const router = await renderAt("/sign-in?next=%2Fsettings", auth);
    act(() => auth.enter());
    await waitFor(() => expect(router.state.location.pathname).toBe("/settings"));
  });
});
