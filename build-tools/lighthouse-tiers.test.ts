import { describe, expect, it } from "vitest";
import { type LighthouseResult, report, summarize, tierOf } from "./lighthouse-tiers.ts";

function result(page: string, tbt: number, benchmarkIndex: number): LighthouseResult {
  return {
    requestedUrl: `https://localhost:8443${page}`,
    environment: { benchmarkIndex },
    audits: { "total-blocking-time": { numericValue: tbt } },
  };
}

describe("runner tiers", () => {
  it("places a runner by its benchmark index, between the clusters measured", () => {
    expect(tierOf(2441)).toBe("slow");
    expect(tierOf(2549)).toBe("slow");
    expect(tierOf(2550)).toBe("middle");
    expect(tierOf(2922)).toBe("middle");
    expect(tierOf(3100)).toBe("fast");
    expect(tierOf(4202)).toBe("fast");
  });

  it("reads an over-budget median on a slow runner as inconclusive, and elsewhere as a regression", () => {
    const slow = summarize([311, 191, 251, 267, 180].map((tbt) => result("/sign-in", tbt, 2374)));
    expect(slow).toEqual([
      expect.objectContaining({
        page: "/sign-in",
        median: 251,
        tier: "slow",
        verdict: "inconclusive",
      }),
    ]);
    const fast = summarize([230, 240, 260, 250, 210].map((tbt) => result("/sign-in", tbt, 4000)));
    expect(fast[0]).toMatchObject({ tier: "fast", verdict: "regression" });
    const middle = summarize([120, 135, 140, 3000, 90].map((tbt) => result("/sign-in", tbt, 2900)));
    expect(middle[0]).toMatchObject({ median: 135, tier: "middle", verdict: "pass" });
  });

  it("takes the tier from the median benchmark index, so one odd run does not move it", () => {
    const runs = [2380, 816, 2390, 2400, 2370].map((index) => result("/verify", 150, index));
    expect(summarize(runs)[0]).toMatchObject({ benchmarkIndex: 2380, tier: "slow" });
  });

  it("writes one row per page, with what was measured before on that tier", () => {
    const text = report(
      summarize([
        ...[311, 191, 251].map((tbt) => result("/sign-in", tbt, 2374)),
        ...[60, 70, 80].map((tbt) => result("/verify", tbt, 4100)),
      ]),
    );
    expect(text).toContain("| `/sign-in` | 311, 191, 251 | 251 | 2374 | slow | 176–251 |");
    expect(text).toContain(
      "| `/verify` | 60, 70, 80 | 70 | 4100 | fast | 16–76 | within the budget |",
    );
  });
});
