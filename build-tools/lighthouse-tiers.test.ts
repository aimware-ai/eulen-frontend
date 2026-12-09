import { describe, expect, it } from "vitest";
import {
  isLighthouseResult,
  type LighthouseResult,
  median,
  report,
  summarize,
  tierOf,
} from "./lighthouse-tiers.ts";

function result(page: string, tbt: number, benchmarkIndex: number): LighthouseResult {
  return {
    requestedUrl: `https://localhost:8443${page}`,
    environment: { benchmarkIndex },
    audits: { "total-blocking-time": { numericValue: tbt } },
  };
}

describe("runner tiers", () => {
  it("places a job by its benchmark index, in the gaps between the jobs measured", () => {
    expect(tierOf(2436)).toBe("slow");
    expect(tierOf(2499)).toBe("slow");
    expect(tierOf(2500)).toBe("middle");
    expect(tierOf(2569)).toBe("middle");
    expect(tierOf(2919)).toBe("middle");
    expect(tierOf(3100)).toBe("fast");
    expect(tierOf(3300)).toBe("fast");
  });

  it("gives one job one tier, from every report's index, whatever each page's own index", () => {
    // Job 48222182143: its pages' own medians fell either side of the edge (2549 and 2604).
    const job = summarize([
      ...[2549, 2549, 2540, 2560, 2549].map((index) => result("/sign-in", 105, index)),
      ...[2604, 2604, 2610, 2600, 2604].map((index) => result("/verify", 99, index)),
    ]);
    // One index for the whole job, near the slow/middle edge: one tier, the slower, for both pages.
    expect(job).toMatchObject({ benchmarkIndex: 2580, tier: "slow", nearEdge: true });
    expect(job.pages.map((page) => page.verdict)).toEqual(["pass", "pass"]);
  });

  it("reads over the budget as inconclusive on a slow runner, and as a regression elsewhere", () => {
    const slow = summarize([311, 191, 251, 267, 180].map((tbt) => result("/sign-in", tbt, 2374)));
    expect(slow).toMatchObject({ tier: "slow", pages: [{ median: 251, verdict: "inconclusive" }] });
    const fast = summarize([230, 240, 260, 250, 210].map((tbt) => result("/sign-in", tbt, 4000)));
    expect(fast).toMatchObject({ tier: "fast", pages: [{ verdict: "regression" }] });
  });

  it("flags a pass above what its tier has measured, so a rerun cannot hide a regression", () => {
    const fast = summarize([140, 150, 160, 155, 145].map((tbt) => result("/sign-in", tbt, 4000)));
    expect(fast.pages[0]).toMatchObject({ median: 150, verdict: "above-history" });
    const middle = summarize([120, 135, 140, 3000, 90].map((tbt) => result("/sign-in", tbt, 2900)));
    expect(middle.pages[0]).toMatchObject({ median: 135, verdict: "pass" });
  });

  it("takes the median as Lighthouse CI does, averaging two middles", () => {
    expect(median([10, 40, 20, 30])).toBe(25);
    expect(median([5, 1, 3])).toBe(3);
    expect(median([])).toBeNaN();
  });

  it("writes the job's tier and one row per page", () => {
    const text = report(
      summarize([
        ...[311, 191, 251].map((tbt) => result("/sign-in", tbt, 2374)),
        ...[60, 70, 80].map((tbt) => result("/verify", tbt, 2374)),
      ]),
    );
    expect(text).toContain("benchmark index 2374, the **slow** tier");
    expect(text).toContain("| `/sign-in` | 311, 191, 251 | 251 | 176–251 |");
    expect(text).toContain(
      "| `/verify` | 60, 70, 80 | 70 | 140–225 | within the budget and this tier's history |",
    );
  });

  it("says so when the job stopped before it measured", () => {
    expect(report(summarize([]))).toContain("No Lighthouse reports were found");
  });

  it("reads only what has a Lighthouse result's parts", () => {
    expect(isLighthouseResult(result("/sign-in", 1, 2))).toBe(true);
    expect(isLighthouseResult({ requestedUrl: "https://x/" })).toBe(false);
    expect(isLighthouseResult(null)).toBe(false);
  });
});

describe("a job near a tier's edge", () => {
  it("is read against the slower tier, so it is neither flagged above history nor called a regression", () => {
    // Run 48236520770: index 2,502, measured like a slow runner.
    const job = summarize([195, 188, 194, 226, 311].map((tbt) => result("/sign-in", tbt, 2502)));
    expect(job).toMatchObject({ tier: "slow", nearEdge: true, pages: [{ verdict: "pass" }] });
    const over = summarize([230, 240, 260].map((tbt) => result("/sign-in", tbt, 3150)));
    expect(over).toMatchObject({
      tier: "middle",
      nearEdge: true,
      pages: [{ verdict: "regression" }],
    });
    const overSlow = summarize([230, 240, 260].map((tbt) => result("/sign-in", tbt, 2580)));
    expect(overSlow).toMatchObject({ tier: "slow", pages: [{ verdict: "inconclusive" }] });
    expect(report(job)).toContain("near a tier's edge, read against the slower: the **slow** tier");
  });

  it("is not near an edge well inside a tier", () => {
    expect(summarize([result("/sign-in", 50, 4000)])).toMatchObject({
      tier: "fast",
      nearEdge: false,
    });
  });
});
