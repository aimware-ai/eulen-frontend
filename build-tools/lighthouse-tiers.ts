import { appendFileSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Reads a Lighthouse CI run's reports and says, for each page, what its Total Blocking Time means on the
 * runner that measured it (FRONTEND_TECH_STACK.md §8.1 B, "When the lab budget fails in CI").
 *
 * GitHub's hosted runners are not one machine. Lighthouse measures each one's CPU as it starts
 * (`environment.benchmarkIndex`), and over 36 CI runs (2026-12-08 and 2026-12-09) the runners fell into
 * three tiers whose blocking time for the same code differs by up to four times: `/sign-in`'s median
 * was 26–72 ms on the fast tier (15 runs), 94–165 ms on the middle one (12) and 176–251 ms on the slow
 * one (9), and every run over the 200 ms budget was on the slow tier, unchanged `main` included. The
 * simulation multiplies what it observes by the same factor whatever the runner, so on the slow tier
 * the budget sits inside the runner's own spread: a failure there says nothing about the change. On
 * the other tiers no run of the same code came near the budget, so a failure there is the change.
 *
 * This decides nothing itself: the budget's assertion stays as it is (`lighthouse/mobile.json`). It
 * labels the evidence so a failure is read the same way every time.
 */

/** The tiers, by the benchmark index's median over a page's runs. */
export type Tier = "slow" | "middle" | "fast";

/**
 * The tiers' edges, between the clusters the 36 runs formed: slow up to 2,441, middle from 2,589 to
 * 2,922, fast from 3,312.
 */
const MIDDLE_FROM = 2550;
const FAST_FROM = 3100;

/** The budget asserted in `lighthouse/mobile.json`, in milliseconds. */
export const BUDGET_MS = 200;

export function tierOf(benchmarkIndex: number): Tier {
  if (benchmarkIndex >= FAST_FROM) return "fast";
  if (benchmarkIndex >= MIDDLE_FROM) return "middle";
  return "slow";
}

/**
 * Each page's median Total Blocking Time on each tier over the 36 runs (`main` and the changes on it),
 * in ms: what a result is read against.
 */
export const MEASURED: Readonly<Record<string, Readonly<Record<Tier, readonly [number, number]>>>> =
  {
    "/sign-in": { fast: [26, 72], middle: [94, 165], slow: [176, 251] },
    "/verify": { fast: [16, 76], middle: [57, 140], slow: [140, 225] },
  };

export type Verdict =
  /** Within the budget. */
  | "pass"
  /** Over the budget on the slow tier, where unchanged code reaches 251 ms: rerun the job. */
  | "inconclusive"
  /** Over the budget on a middle or fast runner: a real regression to investigate. */
  | "regression";

export interface PageSummary {
  page: string;
  runs: number[];
  median: number;
  benchmarkIndex: number;
  tier: Tier;
  verdict: Verdict;
}

/** The parts of a Lighthouse result this reads. */
export interface LighthouseResult {
  requestedUrl: string;
  environment: { benchmarkIndex: number };
  audits: { "total-blocking-time": { numericValue: number } };
}

function median(values: readonly number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? Number.NaN;
}

export function summarize(results: readonly LighthouseResult[]): PageSummary[] {
  const byPage = new Map<string, LighthouseResult[]>();
  for (const result of results) {
    const page = new URL(result.requestedUrl).pathname;
    byPage.set(page, [...(byPage.get(page) ?? []), result]);
  }
  return [...byPage].map(([page, pageResults]) => {
    const runs = pageResults.map((result) => result.audits["total-blocking-time"].numericValue);
    const benchmarkIndex = median(pageResults.map((result) => result.environment.benchmarkIndex));
    const tier = tierOf(benchmarkIndex);
    const value = median(runs);
    const verdict: Verdict =
      value <= BUDGET_MS ? "pass" : tier === "slow" ? "inconclusive" : "regression";
    return { page, runs, median: value, benchmarkIndex, tier, verdict };
  });
}

const VERDICT_WORDS: Readonly<Record<Verdict, string>> = {
  pass: "within the budget",
  inconclusive:
    "over the budget on a slow runner, where unchanged code reaches 251 ms: rerun the job",
  regression: "over the budget on a middle or fast runner: a regression, investigate",
};

export function report(summaries: readonly PageSummary[]): string {
  const lines = [
    "### Total Blocking Time by runner tier (FRONTEND_TECH_STACK.md §8.1 B)",
    "",
    "| Page | Runs (ms) | Median | Benchmark index | Tier | Measured before on this tier | Reading |",
    "|---|---|---|---|---|---|---|",
  ];
  for (const s of summaries) {
    const range = MEASURED[s.page]?.[s.tier];
    const before = range === undefined ? "—" : `${range[0]}–${range[1]}`;
    lines.push(
      `| \`${s.page}\` | ${s.runs.map((run) => Math.round(run)).join(", ")} | ${Math.round(s.median)} | ${Math.round(s.benchmarkIndex)} | ${s.tier} | ${before} | ${VERDICT_WORDS[s.verdict]} |`,
    );
  }
  return `${lines.join("\n")}\n`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Whether a parsed report has the parts this reads: anything else is not a Lighthouse result. */
export function isLighthouseResult(value: unknown): value is LighthouseResult {
  if (!isRecord(value) || typeof value["requestedUrl"] !== "string") return false;
  const environment = value["environment"];
  const audits = value["audits"];
  if (!isRecord(environment) || typeof environment["benchmarkIndex"] !== "number") return false;
  if (!isRecord(audits)) return false;
  const tbt = audits["total-blocking-time"];
  return isRecord(tbt) && typeof tbt["numericValue"] === "number";
}

/** `node build-tools/lighthouse-tiers.ts <reports directory>`: prints the table, and adds it to the job's summary in CI. */
function main(directory: string): void {
  const results = readdirSync(directory)
    .filter((name) => name.endsWith(".report.json"))
    .map((name): unknown => JSON.parse(readFileSync(join(directory, name), "utf8")))
    .filter(isLighthouseResult);
  const text = report(summarize(results));
  process.stdout.write(text);
  const summary = process.env["GITHUB_STEP_SUMMARY"];
  if (summary !== undefined && summary !== "") appendFileSync(summary, text);
}

if (import.meta.main) {
  const directory = process.argv[2];
  if (directory === undefined) {
    process.stderr.write("usage: node build-tools/lighthouse-tiers.ts <reports directory>\n");
    process.exitCode = 2;
  } else {
    main(directory);
  }
}
