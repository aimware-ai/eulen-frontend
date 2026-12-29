import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "../../../src/lib/api/zod";
import { AdminError, change, get, onSessionEnd, readSession, signOut } from "./api";

/** One answer of the web server's, by status: the console's or the API's JSON, or the server's own text. */
const answer = (status: number, body: unknown) =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), { status });

const session = (token: string) =>
  answer(200, {
    email: "nour@staff.example",
    csrf_token: token,
    expires_at: "2026-12-29T20:00:00Z",
  });

const consoleError = (status: number, code: string) =>
  answer(status, { console_error: { code, message: "Said by the console." } });

const send = vi.fn<typeof fetch>();
const changed = z.object({ changed: z.boolean() });
const act = () => change("POST", "/accounts/1/plan/grant/revoke", { evidence: "Over." }, changed);
const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => expect.unreachable("It was meant to fail."),
    (error: unknown) => (error instanceof AdminError ? error : expect.unreachable(String(error))),
  );

beforeEach(() => vi.stubGlobal("fetch", send));
afterEach(() => {
  vi.unstubAllGlobals();
  send.mockReset();
});

describe("the session", () => {
  it("is nobody's until the console says whose, and is not an error", async () => {
    send.mockResolvedValueOnce(consoleError(401, "not_signed_in"));
    expect(await readSession()).toBeNull();
    send.mockResolvedValueOnce(session("one"));
    expect(await readSession()).toEqual({ email: "nour@staff.example" });
  });

  it("is said to have ended, wherever that is found out", async () => {
    const ended = vi.fn<() => void>();
    const stop = onSessionEnd(ended);
    send.mockResolvedValueOnce(consoleError(401, "not_signed_in"));
    expect((await failure(get("/institutions", changed))).kind).toBe("signed_out");
    // Taken off the staff list while signed in.
    send.mockResolvedValueOnce(consoleError(403, "not_allowed"));
    expect((await failure(act())).kind).toBe("signed_out");
    expect(ended).toHaveBeenCalledTimes(2);
    stop();
  });
});

describe("signing out", () => {
  it("is done when the console says so, or when the session had ended already", async () => {
    send.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(signOut()).resolves.toBeUndefined();
    send.mockResolvedValueOnce(consoleError(401, "not_signed_in"));
    await expect(signOut()).resolves.toBeUndefined();
  });

  it("is not said to be done when it may not be: this device would still be signed in", async () => {
    send.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect((await failure(signOut())).kind).toBe("no_answer");
  });
});

describe("a change", () => {
  it("carries the session's token, and is sent once", async () => {
    send.mockResolvedValueOnce(session("one"));
    await readSession();
    send.mockResolvedValueOnce(answer(200, { changed: true }));
    expect(await act()).toEqual({ changed: true });
    expect(send).toHaveBeenCalledTimes(2);
    const [address, init] = send.mock.calls[1] ?? [];
    expect(address).toBe("/api/accounts/1/plan/grant/revoke");
    expect(new Headers(init?.headers).get("X-CSRF-Token")).toBe("one");
    expect(init?.body).toBe('{"evidence":"Over."}');
  });

  it("is sent again only when the console refused the old token before passing it on", async () => {
    send.mockResolvedValueOnce(consoleError(403, "csrf_failed"));
    send.mockResolvedValueOnce(session("two"));
    send.mockResolvedValueOnce(answer(200, { changed: true }));
    expect(await act()).toEqual({ changed: true });
    expect(new Headers(send.mock.calls[2]?.[1]?.headers).get("X-CSRF-Token")).toBe("two");
  });

  it("that got no answer may have happened: it says so, and is never sent again", async () => {
    const silences = [
      () => Promise.reject(new TypeError("Failed to fetch")),
      () => Promise.resolve(consoleError(502, "api_unreachable")),
      // The web server's own words, when the console did not answer it.
      () => Promise.resolve(answer(502, "502 Bad Gateway")),
      () => Promise.resolve(answer(504, "504 Gateway Timeout")),
    ];
    for (const silence of silences) {
      send.mockReset();
      send.mockImplementationOnce(silence);
      expect((await failure(act())).kind).toBe("no_answer");
      expect(send).toHaveBeenCalledTimes(1);
    }
  });

  it("refused by the API keeps its code and its words", async () => {
    send.mockResolvedValueOnce(
      answer(409, { detail: { code: "card_plan_in_force", message: "They pay by card." } }),
    );
    expect(await failure(act())).toMatchObject({
      kind: "refused",
      code: "card_plan_in_force",
      detail: "They pay by card.",
    });
    send.mockResolvedValueOnce(answer(404, { detail: "No such account." }));
    expect(await failure(act())).toMatchObject({ kind: "not_found", detail: "No such account." });
  });

  it("turned away before anything was done is a refusal too", async () => {
    // A rejected form lists its fields for a developer, not for staff.
    send.mockResolvedValueOnce(answer(422, { detail: [{ loc: ["body", "evidence"] }] }));
    expect(await failure(act())).toMatchObject({ kind: "refused", detail: null });
    // The API turned the console itself away, or the console the request.
    send.mockResolvedValueOnce(consoleError(502, "api_refused"));
    expect(await failure(act())).toMatchObject({
      kind: "refused",
      detail: "Said by the console.",
    });
    send.mockResolvedValueOnce(consoleError(413, "invalid_request"));
    expect((await failure(act())).kind).toBe("refused");
    send.mockResolvedValueOnce(consoleError(404, "unknown_operation"));
    expect(await failure(act())).toMatchObject({ kind: "not_found", detail: null });
  });

  it("answered with something this page does not know is not taken for done", async () => {
    send.mockResolvedValueOnce(answer(200, { done: 1 }));
    expect((await failure(act())).kind).toBe("unexpected");
  });
});
