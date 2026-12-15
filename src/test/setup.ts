import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// jsdom does not implement scrolling; the router restores scroll positions on navigation. Build-tool
// tests that read files run in Node (`// @vitest-environment node`), where there is no window.
if (typeof window !== "undefined") vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);

afterEach(() => {
  cleanup();
});
