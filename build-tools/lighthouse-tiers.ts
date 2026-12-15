import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Reads one Lighthouse CI run's reports and says, for each page, what its Total Blocking Time means on
 * the runner that measured it (FRONTEND_TECH_STACK.md §8.1 B, "When the lab budget fails in CI").
 *
 * GitHub's hosted runners are not one machine. Lighthouse measures the runner's CPU as each report
 * starts (`environment.benchmarkIndex`), and over 36 CI jobs (2026-12-08 and 2026-12-09) the jobs fell
 * into three tiers by their median index: 2,218–2,436, 2,569–2,919 and 3,300–4,194. The same code's
 * blocking time differed by up to four times between them: `/sign-in`'s median was 26–72 ms on the fast
 * tier (15 jobs), 94–165 ms on the middle one (12) and 176–251 ms on the slow one (9), and every job over
 * the 200 ms budget was on the slow tier, unchanged `main` included. The simulation multiplies what it
 * observes by the same factor whatever the runner, so on the slow tier the budget sits inside the
 * runner's own spread: a failure there says nothing about the change. On the other tiers no job of the
 * same code came near the budget, so a failure there is the change, and so is a pass above what the
 * tier has measured before.
 *
 * This decides nothing itself: the budget's assertion stays as it is (`lighthouse/mobile.json`). It
 * labels the evidence so a result is read the same way every time.
 */

/** The tiers, by the median benchmark index over all of one job's reports: one job is one machine. */
export type Tier = "slow" | "middle" | "fast";

/** The tiers' edges, in the gaps between the jobs' clusters (2,436 | 2,569 and 2,919 | 3,300). */
const MIDDLE_FROM = 2500;
const FAST_FROM = 3100;

/** The budget asserted in `lighthouse/mobile.json`, in milliseconds. */
export const BUDGET_MS = 200;

export function tierOf(benchmarkIndex: number): Tier {
  if (benchmarkIndex >= FAST_FROM) return "fast";
  if (benchmarkIndex >= MIDDLE_FROM) return "middle";
  return "slow";
}

/**
 * How close to an edge a job may be and still be either tier. One job's reports spread about this much
 * either side of their median (2,429–2,598 around 2,502 in run 48236520770, which measured like a slow
 * runner), so a job this near an edge is read against the slower tier: a pass is then not flagged above
 * a history it was never measured against, and a failure is never called a regression on a runner that
 * may be slow.
 */
const EDGE_BAND = 100;

/** The tier a job is read against: the slower of the tiers its benchmark index could belong to. */
export function readingTier(benchmarkIndex: number): Tier {
  return tierOf(benchmarkIndex - EDGE_BAND);
}

/** Whether a job's index is near enough an edge to be either tier. */
export function nearEdge(benchmarkIndex: number): boolean {
  return tierOf(benchmarkIndex - EDGE_BAND) !== tierOf(benchmarkIndex + EDGE_BAND);
}

/**
 * Each page's median Total Blocking Time on each tier over the 36 jobs (`main` and the changes on it),
 * in ms: what a result is read against.
 */
export const MEASURED: Readonly<Record<string, Readonly<Record<Tier, readonly [number, number]>>>> =
  {
    "/sign-in": { fast: [26, 72], middle: [94, 165], slow: [176, 251] },
    "/verify": { fast: [16, 76], middle: [57, 140], slow: [140, 225] },
  };

export type Verdict =
  /** Within the budget and within what this tier has measured before. */
  | "pass"
  /** Within the budget, but above anything this tier has measured before: compare locally (step 3). */
  | "above-history"
  /** Over the budget on the slow tier, where unchanged code reaches 251 ms: rerun the job. */
  | "inconclusive"
  /** Over the budget on a middle or fast runner: a real regression to investigate. */
  | "regression";

export interface PageSummary {
  page: string;
  runs: number[];
  median: number;
  verdict: Verdict;
}

export interface JobSummary {
  benchmarkIndex: number;
  /** The tier the job is read against (`readingTier`). */
  tier: Tier;
  /** Its index is near an edge, so it is read against the slower of two tiers. */
  nearEdge: boolean;
  pages: PageSummary[];
}

/** The parts of a Lighthouse result this reads. */
export interface LighthouseResult {
  requestedUrl: string;
  environment: { benchmarkIndex: number };
  audits: { "total-blocking-time": { numericValue: number } };
}

/** The median as Lighthouse CI computes it for `aggregationMethod: "median"`: two middles are averaged. */
export function median(values: readonly number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length === 0) return Number.NaN;
  if (sorted.length % 2 === 1) return sorted[middle] ?? Number.NaN;
  return ((sorted[middle - 1] ?? Number.NaN) + (sorted[middle] ?? Number.NaN)) / 2;
}

function verdictOf(page: string, value: number, tier: Tier): Verdict {
  if (value > BUDGET_MS) return tier === "slow" ? "inconclusive" : "regression";
  const range = MEASURED[page]?.[tier];
  return range !== undefined && value > range[1] ? "above-history" : "pass";
}

/** One job's reports: its tier, from every report's benchmark index, and each page's reading on it. */
export function summarize(results: readonly LighthouseResult[]): JobSummary {
  const benchmarkIndex = median(results.map((result) => result.environment.benchmarkIndex));
  const tier = readingTier(benchmarkIndex);
  const byPage = new Map<string, number[]>();
  for (const result of results) {
    const page = new URL(result.requestedUrl).pathname;
    byPage.set(page, [
      ...(byPage.get(page) ?? []),
      result.audits["total-blocking-time"].numericValue,
    ]);
  }
  const pages = [...byPage].map(([page, runs]) => {
    const value = median(runs);
    return { page, runs, median: value, verdict: verdictOf(page, value, tier) };
  });
  return { benchmarkIndex, tier, nearEdge: nearEdge(benchmarkIndex), pages };
}

const VERDICT_WORDS: Readonly<Record<Verdict, string>> = {
  pass: "within the budget and this tier's history",
  "above-history":
    "within the budget but above this tier's history: compare with `main` locally (step 3)",
  inconclusive:
    "over the budget on a slow runner, where unchanged code reaches 251 ms: rerun the job",
  regression: "over the budget on a middle or fast runner: a regression, investigate",
};

export function report(job: JobSummary): string {
  const lines = ["### Total Blocking Time by runner tier (FRONTEND_TECH_STACK.md §8.1 B)", ""];
  if (job.pages.length === 0) {
    lines.push("No Lighthouse reports were found: the job stopped before it measured.");
    return `${lines.join("\n")}\n`;
  }
  lines.push(
    job.nearEdge
      ? `This job's runner: benchmark index ${Math.round(job.benchmarkIndex)}, near a tier's edge, read against the slower: the **${job.tier}** tier.`
      : `This job's runner: benchmark index ${Math.round(job.benchmarkIndex)}, the **${job.tier}** tier.`,
    "",
    "| Page | Runs (ms) | Median | Measured before on this tier | Reading |",
    "|---|---|---|---|---|",
  );
  for (const page of job.pages) {
    const range = MEASURED[page.page]?.[job.tier];
    const before = range === undefined ? "—" : `${range[0]}–${range[1]}`;
    const runs = page.runs.map((run) => Math.round(run)).join(", ");
    lines.push(
      `| \`${page.page}\` | ${runs} | ${Math.round(page.median)} | ${before} | ${VERDICT_WORDS[page.verdict]} |`,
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

/**
 * `node build-tools/lighthouse-tiers.ts <reports directory>`: prints the table, and adds it to the job's
 * summary in CI. The directory must hold one run's reports: Lighthouse CI adds to it and never clears
 * it, so a local run starts from an empty one (FRONTEND_TECH_STACK.md §8.1 B, step 3).
 */
function main(directory: string): void {
  const results = existsSync(directory)
    ? readdirSync(directory)
        .filter((name) => name.endsWith(".report.json"))
        .map((name): unknown => JSON.parse(readFileSync(join(directory, name), "utf8")))
        .filter(isLighthouseResult)
    : [];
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
