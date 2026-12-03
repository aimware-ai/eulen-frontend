import { afterEach, describe, expect, it, vi } from "vitest";
import { configureLogging, logger } from "./log";

afterEach(() => {
  vi.restoreAllMocks();
});

/** A token-shaped string: three base64url segments beginning `eyJ` (FRONTEND_TECH_STACK.md §8.2). */
const JWT = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJzdHVkZW50In0.c2lnbmF0dXJlLXZhbHVlLWhlcmU";

describe("the logging facility", () => {
  it("never writes a token, by field name or by shape, and keeps the fields that diagnose", () => {
    const written: unknown[][] = [];
    for (const level of ["debug", "info", "warn", "error"] as const) {
      vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
        written.push(args);
      });
    }
    configureLogging({ production: false });

    logger("api").warn("A request to {path} failed with {detail}, reference {correlationId}", {
      path: "/v1/announcements",
      detail: `Bearer ${JWT}`,
      accessToken: JWT,
      authorization: `Bearer ${JWT}`,
      correlationId: "corr-1",
    });

    const output = JSON.stringify(written);
    expect(written).toHaveLength(1);
    expect(output).not.toContain(JWT);
    expect(output).toContain("/v1/announcements");
    expect(output).toContain("corr-1");
  });
});
