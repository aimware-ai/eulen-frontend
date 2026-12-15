import { describe, expect, it } from "vitest";
import { safeHref } from "./sanitize";

describe("safeHref", () => {
  it.each([
    ["https://example.org/a?b=c#d", "https://example.org/a?b=c#d"],
    ["http://example.org", "http://example.org/"],
    ["mailto:someone@example.org", "mailto:someone@example.org"],
    ["HTTPS://EXAMPLE.ORG", "https://example.org/"],
  ])("keeps %s", (href, kept) => {
    expect(safeHref(href)).toBe(kept);
  });

  it.each([
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    " javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "blob:https://example.org/id",
    "tel:+100",
    "irc://example.org",
    "/settings",
    "./relative",
    "//evil.example/path",
    "#user-content-fn-1",
    "",
    "not a url",
  ])("refuses %s", (href) => {
    expect(safeHref(href)).toBeNull();
  });

  it("refuses anything that is not a string", () => {
    expect(safeHref(undefined)).toBeNull();
    expect(safeHref(["https://example.org"])).toBeNull();
  });
});
