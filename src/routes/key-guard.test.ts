import { isRedirect } from "@tanstack/react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { forgetKey, keepKey, markKeyOffered, waitingKey } from "../features/institution/key";

vi.mock("../lib/sound/sound", () => ({
  cue: vi.fn<() => void>(),
  soundInput: () => "mouse",
  TYPING_FIELD_PROPS: {},
}));

const { Route: KeyRoute } = await import("./key");
const { Route: AppRoute } = await import("./_app");

type Status = "signed_in" | "signed_out";

function contextOf(status: Status) {
  const state =
    status === "signed_in"
      ? { status, userId: "user-lina", recovery: false }
      : { status: "signed_out" as const };
  return { auth: { ready: () => Promise.resolve(), session: { getState: () => state } } };
}

/** Runs a route's guard as the router would, and returns the redirect it threw, or null. */
async function guard(
  beforeLoad: unknown,
  status: Status,
  location: { pathname: string; href: string },
): Promise<unknown> {
  if (typeof beforeLoad !== "function") throw new Error("no guard");
  try {
    // oxlint-disable-next-line typescript/no-unsafe-call -- the route's own guard, called as the router calls it.
    await beforeLoad({ context: contextOf(status), location });
    return null;
  } catch (thrown) {
    if (!isRedirect(thrown)) throw thrown;
    const { to, search, replace } = thrown.options;
    // What the redirect names, as plain data: `search` absent when it names none.
    const named: unknown = JSON.parse(JSON.stringify({ to, search, replace }));
    return named;
  }
}

afterEach(() => {
  forgetKey();
  window.history.replaceState(null, "", "/");
});

describe("/key (36-institution.md §3, I4)", () => {
  it("keeps the fragment's key, replaces itself, and goes to /activate when signed in", async () => {
    window.history.replaceState(null, "", "/key#abcde-fghjk");
    const to = await guard(KeyRoute.options.beforeLoad, "signed_in", {
      pathname: "/key",
      href: "/key",
    });
    expect(to).toMatchObject({ to: "/activate", replace: true });
    expect(to).not.toHaveProperty("search");
    expect(waitingKey()?.key).toBe("ABCDE-FGHJK");
  });

  it("goes to sign-up when signed out, the key waiting", async () => {
    window.history.replaceState(null, "", "/key#ABCDE");
    const to = await guard(KeyRoute.options.beforeLoad, "signed_out", {
      pathname: "/key",
      href: "/key",
    });
    expect(to).toMatchObject({ to: "/sign-up", replace: true });
    expect(waitingKey()?.key).toBe("ABCDE");
  });

  it("keeps nothing for a bare /key, and still leads on", async () => {
    const to = await guard(KeyRoute.options.beforeLoad, "signed_in", {
      pathname: "/key",
      href: "/key",
    });
    expect(to).toMatchObject({ to: "/activate" });
    expect(waitingKey()).toBeNull();
  });
});

describe("the signed-in guard's offer (I5)", () => {
  it("sends the first signed-in screen to /activate once, keeping where the student was going", async () => {
    keepKey("ABCDE");
    const to = await guard(AppRoute.options.beforeLoad, "signed_in", {
      pathname: "/groups/join",
      href: "/groups/join",
    });
    expect(to).toMatchObject({ to: "/activate", search: { next: "/groups/join" }, replace: true });
    // Offered on /activate: never again.
    markKeyOffered("user-lina");
    expect(
      await guard(AppRoute.options.beforeLoad, "signed_in", { pathname: "/", href: "/" }),
    ).toBeNull();
  });

  it("leaves /activate itself alone, and every screen when no key waits", async () => {
    keepKey("ABCDE");
    expect(
      await guard(AppRoute.options.beforeLoad, "signed_in", {
        pathname: "/activate",
        href: "/activate",
      }),
    ).toBeNull();
    forgetKey();
    expect(
      await guard(AppRoute.options.beforeLoad, "signed_in", { pathname: "/", href: "/" }),
    ).toBeNull();
  });

  it("sends anyone signed out to sign-in first, the key still waiting", async () => {
    keepKey("ABCDE");
    const to = await guard(AppRoute.options.beforeLoad, "signed_out", {
      pathname: "/",
      href: "/",
    });
    expect(to).toMatchObject({ to: "/sign-in" });
    expect(waitingKey()?.key).toBe("ABCDE");
  });
});
