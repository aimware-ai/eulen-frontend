import { afterEach, describe, expect, it } from "vitest";
import { lengthToPx, minViewportWidth, ROOT_SCALE } from "./scale";

afterEach(() => {
  document.documentElement.style.fontSize = "";
});

describe("minViewportWidth", () => {
  it("scales a width in the interface's rem to the initial rem a media query measures in", () => {
    expect(ROOT_SCALE).toBe(0.9);
    expect(minViewportWidth(64)).toBe("(min-width: 57.6rem)");
    expect(minViewportWidth(88)).toBe("(min-width: 79.2rem)");
  });

  it("writes no floating-point noise", () => {
    expect(minViewportWidth(30)).toBe("(min-width: 27rem)");
    expect(minViewportWidth(17.5)).toBe("(min-width: 15.75rem)");
  });
});

describe("lengthToPx", () => {
  it("resolves rem against the root's font size", () => {
    document.documentElement.style.fontSize = "14.4px";
    expect(lengthToPx("2.25rem")).toBeCloseTo(32.4);
    expect(lengthToPx(" 1rem ")).toBeCloseTo(14.4);
  });

  it("reads px as it is", () => {
    expect(lengthToPx("36px")).toBe(36);
  });

  it("reads an empty or unit-less value as nothing", () => {
    expect(lengthToPx("")).toBe(0);
    expect(lengthToPx("12")).toBe(0);
    expect(lengthToPx("auto")).toBe(0);
  });
});
