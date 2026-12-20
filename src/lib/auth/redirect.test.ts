import { describe, expect, it } from "vitest";
import { failureOf, failureOfRedirect } from "./failures";
import {
  captureAuthRedirect,
  rememberSignUpReturn,
  safeReturnPath,
  takeAuthRedirect,
  takeSignUpReturn,
} from "./redirect";

const ORIGIN = "https://app.eulen.ai";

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

/** An email link opened on `/verify`, as the page's address holds it before anything runs. */
function captured(search: string) {
  window.history.replaceState(null, "", `/verify${search}`);
  captureAuthRedirect();
  const replaced = window.location.pathname + window.location.search;
  const redirect = takeAuthRedirect("/verify");
  window.history.replaceState(null, "", "/");
  return { redirect, replaced: [replaced] };
}

describe("an email link's flow", () => {
  it.each([
    ["signup", "signup"],
    ["recovery", "recovery"],
    ["email_change", "email_change"],
    ["magiclink", null],
  ] as const)(
    "is read from the link's own type (%s), which is all the backend's links carry",
    (type, flow) => {
      // eulen-backend `account_email.verification_link`: `/verify?token_hash=…&type=…`, and nothing else.
      const { redirect, replaced } = captured(`?token_hash=pkce_abc&type=${type}`);
      expect(redirect?.flow).toBe(flow);
      expect(redirect?.type).toBe(type);
      expect(replaced).toEqual(["/verify"]);
    },
  );

  it("prefers an explicit flow, and ignores a type that names none", () => {
    expect(captured("?flow=recovery&type=signup").redirect?.flow).toBe("recovery");
    expect(captured("?token_hash=x&type=invite").redirect?.flow).toBeNull();
  });
});

describe("the sign-in server's refusals", () => {
  it("are read from the server's error code, not its words", () => {
    expect(failureOf(error("email_exists"))).toBe("email_taken");
    expect(failureOf(error("reauthentication_not_valid"))).toBe("code_invalid");
    expect(failureOf(error("reauthentication_needed"))).toBe("code_required");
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

describe("where an email sign-up was headed", () => {
  const DAY = 24 * 60 * 60 * 1000;

  it("is handed over once, while fresh", () => {
    rememberSignUpReturn("/plans?interval=month", 1000);
    expect(takeSignUpReturn(1000 + DAY)).toBe("/plans?interval=month");
    expect(takeSignUpReturn(1000 + DAY)).toBeNull();
  });

  it("is dropped once a day old, or from a clock that ran backwards", () => {
    rememberSignUpReturn("/plans", 1000);
    expect(takeSignUpReturn(1001 + DAY)).toBeNull();
    rememberSignUpReturn("/plans", 5000);
    expect(takeSignUpReturn(4000)).toBeNull();
  });

  it("is never anything but a path in the app", () => {
    rememberSignUpReturn("https://elsewhere.example/plans", 0);
    expect(takeSignUpReturn(0)).toBeNull();
    window.localStorage.setItem("eulen.auth.signUpReturn", "not json");
    expect(takeSignUpReturn(0)).toBeNull();
    rememberSignUpReturn(null);
    expect(takeSignUpReturn(0)).toBeNull();
  });
});
