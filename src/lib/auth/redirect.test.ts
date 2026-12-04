import { describe, expect, it } from "vitest";
import { failureOf, failureOfRedirect } from "./failures";
import { safeReturnPath } from "./redirect";

const ORIGIN = "https://eulen.ai";

/** An error as the sign-in library raises it: its words are not what the app reads. */
function error(code: string, status = 400) {
  return Object.assign(new Error("ignored words"), {
    name: "AuthApiError",
    __isAuthError: true,
    code,
    status,
  });
}

describe("a return address after signing in", () => {
  it.each([
    ["/settings", "/settings"],
    ["/settings?tab=display#top", "/settings?tab=display#top"],
    ["/", "/"],
  ])("follows %s inside the app", (value, expected) => {
    expect(safeReturnPath(value, ORIGIN)).toBe(expected);
  });

  it.each([
    ["//evil.example/path"],
    ["https://evil.example/"],
    ["/\\evil.example"],
    ["/..//evil.example"],
    ["/./%2E%2E//evil.example/x"],
    ["javascript:alert(1)"],
    ["settings"],
    ["/sign-in"],
    ["/verify?code=x"],
    ["/auth/callback"],
    [42],
    [undefined],
  ])("refuses %j", (value) => {
    expect(safeReturnPath(value, ORIGIN)).toBeNull();
  });
});

describe("the sign-in server's refusals", () => {
  it("are read from the server's error code, not its words", () => {
    expect(failureOf(error("invalid_credentials"))).toBe("invalid_credentials");
    expect(failureOf(error("email_not_confirmed"))).toBe("email_not_confirmed");
    expect(failureOf(error("captcha_failed"))).toBe("captcha_failed");
    expect(failureOf(error("over_email_send_rate_limit", 429))).toBe("rate_limited");
    expect(failureOf(error("something_new", 429))).toBe("rate_limited");
    expect(failureOf(error("something_new"))).toBe("unexpected");
    expect(failureOf(new TypeError("Failed to fetch"))).toBe("connection");
  });

  it("are read from a redirect's error, telling an expired link from a cancelled provider", () => {
    expect(failureOfRedirect("access_denied", "otp_expired")).toBe("link_expired");
    expect(failureOfRedirect("access_denied", null)).toBe("provider_denied");
    expect(failureOfRedirect("server_error", "unexpected_failure")).toBe("unexpected");
  });
});
