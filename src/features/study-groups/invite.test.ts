import { afterEach, describe, expect, it } from "vitest";
import { forgetInvite, inviteLink, keepInvite, waitingInvite } from "./invite";

/** The invite a link opened waits in this browser through sign-in (24-study-groups.md G1). */
describe("the invite waiting to be answered", () => {
  afterEach(() => {
    forgetInvite();
  });

  it("is kept from a link's fragment, and forgotten when answered", () => {
    keepInvite("#abc-DEF_123");
    expect(waitingInvite()).toBe("abc-DEF_123");
    forgetInvite();
    expect(waitingInvite()).toBeNull();
  });

  it("keeps nothing from an empty fragment, and the newest link replaces an older one", () => {
    keepInvite("");
    keepInvite("#");
    expect(waitingInvite()).toBeNull();
    keepInvite("#first");
    keepInvite("#second");
    expect(waitingInvite()).toBe("second");
  });

  it("keeps a malformed link's characters as they are, for the backend to refuse", () => {
    keepInvite("#abc%");
    expect(waitingInvite()).toBe("abc%");
  });

  it("is no longer offered after a week", () => {
    const opened = Date.UTC(2026, 11, 1);
    keepInvite("#old", opened);
    expect(waitingInvite(opened + 6 * 24 * 60 * 60 * 1000)).toBe("old");
    expect(waitingInvite(opened + 8 * 24 * 60 * 60 * 1000)).toBeNull();
    // And it was dropped, not merely hidden.
    expect(waitingInvite(opened)).toBeNull();
  });

  it("ignores what it did not write", () => {
    window.localStorage.setItem("eulen.invite", "{not json");
    expect(waitingInvite()).toBeNull();
    window.localStorage.setItem("eulen.invite", JSON.stringify({ token: 42, at: 0 }));
    expect(waitingInvite()).toBeNull();
  });

  it("makes a link whose token travels in the fragment, never the query", () => {
    const link = inviteLink("t0k/en", "https://app.example");
    expect(link).toBe("https://app.example/join#t0k%2Fen");
    expect(new URL(link).search).toBe("");
    keepInvite(new URL(link).hash);
    expect(waitingInvite()).toBe("t0k/en");
  });
});
