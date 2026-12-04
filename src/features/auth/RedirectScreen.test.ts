import { describe, expect, it } from "vitest";
import { OAUTH_CALLBACK_PATH, VERIFY_PATH } from "../../lib/auth";
import { explain } from "./RedirectScreen";

describe("explaining a redirect that failed", () => {
  it("never tells someone back from Google or Facebook that an email was confirmed or a link expired", () => {
    for (const failure of ["link_other_browser", "link_expired", "unexpected"] as const) {
      expect(explain({ ok: false, failure, flow: null }, OAUTH_CALLBACK_PATH)).toEqual({
        title: "auth.redirect.failed.title",
        body: "auth.redirect.failed.body",
        action: { label: "auth.backToSignIn", to: "/sign-in" },
      });
    }
    expect(
      explain({ ok: false, failure: "connection", flow: null }, OAUTH_CALLBACK_PATH).body,
    ).toBe("auth.redirect.connection.body");
    expect(
      explain({ ok: false, failure: "provider_denied", flow: null }, OAUTH_CALLBACK_PATH).title,
    ).toBe("auth.provider.denied.title");
  });

  it("explains an email link by its flow", () => {
    expect(
      explain({ ok: false, failure: "link_other_browser", flow: "signup" }, VERIFY_PATH).title,
    ).toBe("auth.link.confirmed.title");
    expect(
      explain({ ok: false, failure: "link_other_browser", flow: "recovery" }, VERIFY_PATH).action
        .to,
    ).toBe("/forgot-password");
    expect(explain({ ok: false, failure: "link_expired", flow: "recovery" }, VERIFY_PATH)).toEqual({
      title: "auth.link.expired.title",
      body: "auth.link.expired.body",
      action: { label: "auth.reset.newLink", to: "/forgot-password" },
    });
  });

  it("never names Google or Facebook after an email link", () => {
    expect(explain({ ok: false, failure: "provider_denied", flow: null }, VERIFY_PATH).title).toBe(
      "auth.link.expired.title",
    );
  });
});
