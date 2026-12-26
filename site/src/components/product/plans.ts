import type { ComparisonRow } from "../../../../src/features/billing/compare";
import type { CapabilityMatrix, PublishedPlans } from "../../../../src/features/capabilities/api";
import { tiersShown } from "../pricing/cards";

/*
 * Which plans include each part of Eulen on Product (docs/design/52-site-product.md §2), read from the
 * backend's matrix (`tiers` in `GET /v1/plans`), the matrix the app's own surfaces and its plans
 * comparison read. Nothing here decides what a plan may do: it says what the matrix says, and where the
 * matrix says nothing it can read, it says nothing. Kept apart from the page so the rules can be tested
 * without drawing it.
 */

/**
 * Whether one plan includes something, from its matrix: `undefined` where the matrix doesn't say (a field
 * an older backend doesn't publish), so the line is left out rather than guessed.
 */
export type Includes = (matrix: CapabilityMatrix, published: PublishedPlans) => boolean | undefined;

/** A part no entitlement gates: every plan the backend describes has it. */
export const EVERY_PLAN: Includes = () => true;

/** The deployment's deepest thinking level (`reasoning.levels` is in order, the deepest last). */
export const DEEPEST_THINKING: Includes = (matrix, published) => {
  const deepest = published.reasoning.levels.at(-1);
  return deepest === undefined ? undefined : matrix.reasoning_levels.includes(deepest);
};

/** What each chapter and plan-specific detail reads, by the matrix's own fields. */
export const INCLUDES = {
  every: EVERY_PLAN,
  deepest: DEEPEST_THINKING,
  deepResearch: (matrix) => matrix.deep_research !== "none",
  council: (matrix) => matrix.council,
  // The Writer's suggestions and its feedback are one entitlement (31-writer-architecture.md §6.4).
  writerDrafting: (matrix) => matrix.writer_drafting,
  // Every plan has documents; `document` is a plan with documents only (no spreadsheets or slides).
  sheetsAndSlides: (matrix) => matrix.writer !== "document",
  cardSets: (matrix) => matrix.card_sets,
  cardGeneration: (matrix) => matrix.card_generation,
  dashboard: (matrix) => matrix.dashboard !== "none",
  weeklyRecap: (matrix) => matrix.weekly_recap,
  tasks: (matrix) => matrix.agent_tasks,
  groupMembership: (matrix) => matrix.study_group_membership,
  groupCreation: (matrix) => matrix.study_groups,
} as const satisfies Record<string, Includes>;

export type IncludesRule = keyof typeof INCLUDES;

/** Each plan the backend describes, in its order, and whether it includes the part. */
export interface Inclusion {
  tier: string;
  included: boolean;
}

/**
 * Every named plan, in the backend's order, each marked included or not by `rule`; `null` when any
 * plan's matrix doesn't say, or there are no plans to say it of.
 */
export function inclusion(published: PublishedPlans, rule: IncludesRule): Inclusion[] | null {
  const tiers = tiersShown(published);
  const marks: Inclusion[] = [];
  for (const tier of tiers) {
    const matrix = published.tiers[tier];
    const included = matrix === undefined ? undefined : INCLUDES[rule](matrix, published);
    if (included === undefined) return null;
    marks.push({ tier, included });
  }
  return marks.length === 0 ? null : marks;
}

/**
 * A detail whose plans differ by more than in or out (deep research's runs), as the app's comparison
 * says it for each plan that includes it: the row's values, the plans `rule` leaves out dropped.
 * `null` when the comparison has no such row (it leaves out a row it has no words for) or no plan
 * includes it.
 */
export function rowValues(
  published: PublishedPlans,
  rows: readonly ComparisonRow[],
  row: ComparisonRow["id"],
  rule: IncludesRule,
): { tier: string; value: string }[] | null {
  const found = rows.find((candidate) => candidate.id === row);
  const marks = inclusion(published, rule);
  if (found === undefined || marks === null) return null;
  const values = marks.flatMap(({ tier, included }) => {
    const value = found.values[tier];
    return included && value !== undefined ? [{ tier, value }] : [];
  });
  return values.length === 0 ? null : values;
}
