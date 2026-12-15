import type { Breadcrumb, ErrorEvent } from "@sentry/react";
import { describe, expect, it } from "vitest";
import { scrubBreadcrumb, scrubEvent, scrubSpan } from "./monitoring";
import { scrubText, withoutQuery } from "./scrub";

/** Token-shaped fixtures (FRONTEND_TECH_STACK.md §8.2 "Verification", item 3). */
const JWT = "eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiJzdHVkZW50In0.c2lnbmF0dXJlLXZhbHVl";
const REFRESH = "v1.refresh-token-value";

describe("what reaches error monitoring", () => {
  it("drops tokens, one-time values and addresses' queries from an event, at any depth", () => {
    const event: ErrorEvent = {
      type: undefined,
      message: `Request to https://api.eulen.test/v1/me?token=${JWT} failed with Bearer ${JWT}`,
      request: {
        url: "https://eulen.test/verify?code=one-time&flow=signup",
        headers: { Authorization: `Bearer ${JWT}` },
        cookies: { session: "x" },
        data: { password: "secret" },
      },
      user: { email: "student@eulen.test", id: "u" },
      extra: {
        nested: {
          access_token: JWT,
          refresh_token: REFRESH,
          token_hash: "h",
          code: "c",
          fine: "kept",
        },
        list: [`see ${JWT}`, { authorization: "Bearer x" }],
      },
      breadcrumbs: [{ message: `GET /auth/callback?code=abc`, data: { url: `/x?token_hash=h` } }],
    };
    const scrubbed = JSON.stringify(scrubEvent(event));
    expect(scrubbed).not.toContain(JWT);
    expect(scrubbed).not.toContain(REFRESH);
    expect(scrubbed).not.toContain("one-time");
    expect(scrubbed).not.toContain("code=abc");
    expect(scrubbed).not.toContain("token_hash=h");
    expect(scrubbed).not.toContain("student@eulen.test");
    expect(scrubbed).not.toContain("secret");
    expect(scrubbed).toContain("https://eulen.test/verify");
    expect(scrubbed).toContain("kept");
    expect(event.request).toEqual({ url: "https://eulen.test/verify" });
    expect(event.user).toBeUndefined();
  });

  it("drops tokens and addresses' queries from a streamed span's name and attributes", () => {
    const span = {
      name: "GET https://api.eulen.test/v1/me?token=x",
      attributes: {
        "url.full": `https://eulen.test/verify?code=one-time&flow=signup`,
        "http.request.header.authorization": `Bearer ${JWT}`,
        "eulen.note": `seen ${JWT}`,
      },
    };
    const scrubbed = JSON.stringify(scrubSpan(span));
    expect(scrubbed).not.toContain(JWT);
    expect(scrubbed).not.toContain("one-time");
    expect(scrubbed).not.toContain("token=x");
    expect(span.attributes["url.full"]).toBe("https://eulen.test/verify");
    expect(span.name).toBe("GET https://api.eulen.test/v1/me");
  });

  it("keeps a breadcrumb's method, path and status only", () => {
    const breadcrumb: Breadcrumb = {
      category: "fetch",
      message: `POST https://auth.eulen.test/token?grant_type=refresh_token ${JWT}`,
      data: {
        method: "POST",
        url: "https://auth.eulen.test/token?grant_type=refresh_token",
        status_code: 200,
        request_body_size: 10,
        response: { access_token: JWT },
      },
    };
    const scrubbed = scrubBreadcrumb(breadcrumb);
    expect(scrubbed.data).toEqual({
      method: "POST",
      url: "https://auth.eulen.test/token",
      status_code: 200,
    });
    expect(scrubbed.message).toBe("POST https://auth.eulen.test/token [redacted]");
  });

  it("strips the query and fragment from addresses inside text, and leaves other text alone", () => {
    expect(withoutQuery("open /verify?code=1#x now")).toBe("open /verify now");
    expect(withoutQuery("https://eulen.test/a?b=c")).toBe("https://eulen.test/a");
    expect(scrubText("Is it done? Yes.")).toBe("Is it done? Yes.");
  });
});
