import type { IntlShape } from "react-intl";
import type { MessageId } from "./messages";
import { logger } from "../../lib/log/log";
import type { Capabilities, Plan } from "../capabilities/api";
import { isNamedPlan, planName } from "./words";

/**
 * What the comparison reads: every tier's matrix and published allowances. The app passes its
 * `/v1/capabilities`; the marketing site's Pricing passes the public `/v1/plans`, which carries the same
 * fields (`publishedPlansSchema`), so the site and the app compare the plans by one rule.
 */
export type PlanFacts = Pick<
  Capabilities,
  "tiers" | "tier_limits" | "deep_research_runs_per_5d" | "allowances"
>;

/**
 * What the plans comparison shows (22-plans-brief.md §5.1), from the backend's matrix and its published
 * allowances, never from a list of the client's own. A value the catalog has no words for leaves its row
 * out for every plan, so no row is ever shown with a gap.
 */

const log = logger("billing", "compare");

/** The plan the comparison emphasizes when nothing else is (P1): first in reading order, filled, primary. */
export const EMPHASIZED_TIER = "plus";

/** The paid plans for sale, in the order the backend lists them (the tier ladder), each named. */
export function paidTiers(plans: readonly Plan[]): string[] {
  const tiers: string[] = [];
  for (const plan of plans) {
    if (!tiers.includes(plan.tier) && isNamedPlan(plan.tier)) tiers.push(plan.tier);
  }
  return tiers;
}

/** The plan offered for this tier in this billing period, if any. */
export function offerFor(plans: readonly Plan[], tier: string, interval: string): Plan | undefined {
  return plans.find((plan) => plan.tier === tier && plan.interval === interval);
}

/**
 * The usage allowance each paid plan is advertised with, as a multiple of Plus's (founders' instruction,
 * 2026-12-21; `CLAUDE.md` §6, "One usage allowance" and "Founder-instructed exceptions"). Messages
 * and web searches are one allowance wherever plans are priced or compared, never two rows. These
 * multiples are positioning the founders set, not a ratio of the backend's windows: what a student
 * can actually use is what the backend enforces, and the app's usage meters show it as it is.
 */
export const ADVERTISED_ALLOWANCE: Readonly<Record<string, number>> = { plus: 1, pro: 4, max: 6 };

const LEVEL_NAMES: Readonly<Record<string, MessageId>> = {
  none: "composerControls.thinking.level.none",
  low: "composerControls.thinking.level.low",
  high: "composerControls.thinking.level.high",
  max: "composerControls.thinking.level.max",
};

const BUSY: Readonly<Record<string, MessageId>> = {
  standard: "plans.value.busy.standard",
  priority: "plans.value.busy.priority",
  highest: "plans.value.busy.highest",
};

export interface ComparisonRow {
  id:
    | "allowance"
    | "thinking"
    | "deepResearch"
    | "council"
    | "tasks"
    | "busy"
    | "cards"
    | "dashboard"
    | "recap"
    | "writer";
  label: string;
  /** The value for each tier, in the tiers' order. */
  values: Record<string, string>;
}

const unworded = new Set<string>();

function noteUnworded(what: string): void {
  if (unworded.has(what)) return;
  unworded.add(what);
  log.warn("A plan value has no words in the catalog; its row is left out: {what}", { what });
}

/** The comparison's rows for these tiers, with `base` the plan the allowances are measured against. */
export function comparisonRows(
  intl: IntlShape,
  capabilities: PlanFacts,
  tiers: readonly string[],
  base: string,
): ComparisonRow[] {
  const t = (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  const baseName = planName(intl, base);
  const rows: ComparisonRow[] = [];

  // The usage allowance: one row for messages and web searches together (ADVERTISED_ALLOWANCE). Idle's
  // is its one free session (the backend's `allowances`). A plan the founders set no multiple for
  // leaves the row out, never a guessed one.
  {
    const values: Record<string, string> = {};
    let complete = true;
    for (const tier of tiers) {
      if (capabilities.allowances?.[tier] === "free_session") {
        values[tier] = t("plans.value.allowance.freeSession");
        continue;
      }
      const multiple = ADVERTISED_ALLOWANCE[tier];
      const baseMultiple = ADVERTISED_ALLOWANCE[base];
      if (multiple === undefined || baseMultiple === undefined) {
        noteUnworded(`advertised allowance of ${tier}`);
        complete = false;
        break;
      }
      values[tier] =
        multiple === baseMultiple
          ? t("plans.value.allowance.base", { base: baseName })
          : t("plans.value.allowance.multiple", {
              multiple: multiple / baseMultiple,
              base: baseName,
            });
    }
    if (complete) rows.push({ id: "allowance", label: t("plans.row.allowance"), values });
  }

  // Thinking: the composer's names for the levels this plan may choose.
  {
    const values: Record<string, string> = {};
    let complete = true;
    for (const tier of tiers) {
      const levels = capabilities.tiers[tier]?.reasoning_levels ?? [];
      const names = levels.flatMap((level) => {
        const name = LEVEL_NAMES[level];
        return name === undefined ? [] : [t(name)];
      });
      if (levels.length === 0 || names.length !== levels.length) {
        noteUnworded(`reasoning levels of ${tier}`);
        complete = false;
        break;
      }
      values[tier] = intl.formatList(names, { type: "conjunction" });
    }
    if (complete) rows.push({ id: "thinking", label: t("plans.row.thinking"), values });
  }

  // Deep research: none, a number of runs every 5 days (G1), or within the allowance.
  {
    const values: Record<string, string> = {};
    let complete = true;
    for (const tier of tiers) {
      const access = capabilities.tiers[tier]?.deep_research;
      const runs = capabilities.deep_research_runs_per_5d?.[tier] ?? null;
      if (access === "none") values[tier] = t("plans.value.research.none");
      else if (access === "full") values[tier] = t("plans.value.research.full");
      else if (access === "limited" && runs !== null && runs > 0) {
        values[tier] = t("plans.value.research.runs", { runs, days: 5 });
      } else {
        // Limited with no published number has nothing a student can picture (P9).
        if (access !== "limited") noteUnworded(`deep research ${String(access)}`);
        complete = false;
        break;
      }
    }
    if (complete) rows.push({ id: "deepResearch", label: t("plans.row.deepResearch"), values });
  }

  // Council and tasks, now that their surfaces exist (P6; 30-council-and-tasks.md §7.4): each plan's own
  // entitlement, said as included or not.
  for (const [id, entitlement, label] of [
    ["council", "council", "plans.row.council"],
    ["tasks", "agent_tasks", "plans.row.tasks"],
  ] as const) {
    const values: Record<string, string> = {};
    for (const tier of tiers) {
      const included = capabilities.tiers[tier]?.[entitlement] === true;
      values[tier] = t(included ? "plans.value.included" : "plans.value.notIncluded");
    }
    rows.push({ id, label: t(label), values });
  }

  // When it's busy: where this plan's messages wait.
  {
    const values: Record<string, string> = {};
    let complete = true;
    for (const tier of tiers) {
      const priority = capabilities.tiers[tier]?.queue_priority;
      const id = priority === undefined ? undefined : BUSY[priority];
      if (id === undefined) {
        if (priority !== undefined) noteUnworded(`queue priority ${priority}`);
        complete = false;
        break;
      }
      values[tier] = t(id, { base: planName(intl, "idle") });
    }
    if (complete) rows.push({ id: "busy", label: t("plans.row.busy"), values });
  }

  // Flashcards and quizzes (P6): what the backend's matrix says each plan has — sets made from the
  // student's material (`card_generation`, the same rule generation is refused by), or only sets they
  // write themselves (`card_sets`). Left out while any plan's is unknown.
  {
    const values: Record<string, string> = {};
    let complete = true;
    for (const tier of tiers) {
      const matrix = capabilities.tiers[tier];
      const written = matrix?.card_sets;
      const made = matrix?.card_generation;
      if (written === undefined || made === undefined) {
        complete = false;
        break;
      }
      values[tier] = t(
        made
          ? "plans.value.cards.made"
          : written
            ? "plans.value.cards.written"
            : "plans.value.research.none",
      );
    }
    if (complete) rows.push({ id: "cards", label: t("plans.row.cards"), values });
  }

  // The Dashboard and the weekly recap (P6), now that the Dashboard shows them (33-dashboard.md §6.8):
  // `none` is not included, `basic` included, `full` included with what Max's tasks put on it. A rung
  // this app has no words for leaves the row out.
  {
    const values: Record<string, string> = {};
    let complete = true;
    for (const tier of tiers) {
      const access = capabilities.tiers[tier]?.dashboard;
      if (access === "none") values[tier] = t("plans.value.notIncluded");
      else if (access === "basic") values[tier] = t("plans.value.included");
      else if (access === "full") values[tier] = t("plans.value.dashboard.full");
      else {
        noteUnworded(`dashboard ${String(access)}`);
        complete = false;
        break;
      }
    }
    if (complete) rows.push({ id: "dashboard", label: t("plans.row.dashboard"), values });
  }
  {
    const values: Record<string, string> = {};
    for (const tier of tiers) {
      const included = capabilities.tiers[tier]?.weekly_recap === true;
      values[tier] = t(included ? "plans.value.included" : "plans.value.notIncluded");
    }
    rows.push({ id: "recap", label: t("plans.row.recap"), values });
  }

  // The Writer (P6; 31-writer-architecture.md W9, §17.1): every plan writes documents; what differs is
  // whether spreadsheets and slides can be edited (`writer` past `document`, the rule the backend refuses
  // them by) and whether Eulen suggests changes (`writer_drafting`, the rule a suggestion is refused by).
  // `high_throughput` is not said apart from `structured`: nothing about it can be pictured or checked
  // today (P9). Left out while any plan's is unknown.
  {
    const values: Record<string, string> = {};
    let complete = true;
    for (const tier of tiers) {
      const drafting = capabilities.tiers[tier]?.writer_drafting;
      const access = capabilities.tiers[tier]?.writer;
      if (drafting === undefined || access === undefined) {
        complete = false;
        break;
      }
      const structured = access !== "document";
      values[tier] = t(
        structured
          ? drafting
            ? "plans.value.writer.allSuggestions"
            : "plans.value.writer.all"
          : drafting
            ? "plans.value.writer.suggestions"
            : "plans.value.writer.documents",
      );
    }
    if (complete) rows.push({ id: "writer", label: t("plans.row.writer"), values });
  }
  return rows;
}
