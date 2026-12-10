import { describe, expect, it } from "vitest";
import { ReaderLinkService, safeLinkAddress } from "./links";

describe("links in a student's PDF", () => {
  it("open web and mail addresses only", () => {
    expect(safeLinkAddress("https://example.org/a")).toBe("https://example.org/a");
    expect(safeLinkAddress("mailto:someone@example.org")).toBe("mailto:someone@example.org");
    for (const url of ["javascript:alert(1)", "file:///etc/passwd", "data:text/html,x", "nope"]) {
      expect(safeLinkAddress(url)).toBeNull();
    }
  });

  it("in a new tab that cannot reach back, or not at all", () => {
    const service = new ReaderLinkService();
    const link = document.createElement("a");
    service.addLinkAttributes(link, "https://example.org/");
    expect(link.getAttribute("href")).toBe("https://example.org/");
    expect(link.target).toBe("_blank");
    expect(link.rel).toBe("noopener noreferrer");

    const unsafe = document.createElement("a");
    service.addLinkAttributes(unsafe, "javascript:alert(1)");
    expect(unsafe.hasAttribute("href")).toBe(false);
  });
});
