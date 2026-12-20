import { describe, expect, it } from "vitest";
import { homePath, otherLanguagePath } from "./language";

describe("the same page in the other language", () => {
  it("adds the Arabic segment to an English page", () => {
    expect(otherLanguagePath("/", "en")).toBe("/ar");
    expect(otherLanguagePath("/pricing", "en")).toBe("/ar/pricing");
    expect(otherLanguagePath("/privacy-and-security", "en")).toBe("/ar/privacy-and-security");
  });

  it("removes it from an Arabic page", () => {
    expect(otherLanguagePath("/ar", "ar")).toBe("/");
    expect(otherLanguagePath("/ar/", "ar")).toBe("/");
    expect(otherLanguagePath("/ar/pricing", "ar")).toBe("/pricing");
  });

  it("goes back to where it started", () => {
    for (const path of ["/", "/pricing", "/product"]) {
      expect(otherLanguagePath(otherLanguagePath(path, "en"), "ar")).toBe(path);
    }
  });

  it("refuses an address that is not an Arabic page's", () => {
    expect(() => otherLanguagePath("/pricing", "ar")).toThrow("not an Arabic page's address");
    expect(() => otherLanguagePath("/arabic", "ar")).toThrow("not an Arabic page's address");
  });

  it("knows each language's front page", () => {
    expect(homePath("en")).toBe("/");
    expect(homePath("ar")).toBe("/ar");
  });
});
