import type { IntlShape } from "react-intl";
import type { MessageId } from "../../lib/i18n/messages";
import type { Capabilities } from "../capabilities/api";
import type { MessageId as BillingMessageId } from "./messages";

/**
 * The plans' names (CLAUDE.md §1: Idle, Plus, Pro, Max), in Latin script in both languages (P8). A tier
 * the backend adds before the catalog names it shows as its identifier, never a guessed name.
 */
const PLAN_NAMES: Readonly<Record<string, MessageId>> = {
  idle: "plan.name.idle",
  plus: "plan.name.plus",
  pro: "plan.name.pro",
  max: "plan.name.max",
};

export function planName(intl: IntlShape, tier: string): string {
  const id = PLAN_NAMES[tier];
  return id === undefined ? tier : intl.formatMessage({ id });
}

/** Whether the catalog has a name for this tier: a comparison leaves out a plan it cannot name. */
export function isNamedPlan(tier: string): boolean {
  return PLAN_NAMES[tier] !== undefined;
}

/**
 * A backend date (ISO 8601) in the interface's language and digits, or null if it does not parse.
 * Dates are the account's own (a renewal, a paid-through day), so the long form reads best.
 */
export function longDate(intl: IntlShape, value: string | null): string | null {
  if (value === null) return null;
  const instant = new Date(value);
  return Number.isNaN(instant.getTime()) ? null : intl.formatDate(instant, { dateStyle: "long" });
}

/** What a plan given free is, with its last day where it has one. */
export function grantedLine(intl: IntlShape, capabilities: Capabilities): string {
  const plan = planName(intl, capabilities.tier);
  const date = longDate(intl, capabilities.account?.current_period_end ?? null);
  const id: BillingMessageId = date === null ? "plan.granted" : "plan.granted.until";
  return intl.formatMessage({ id }, { plan, date });
}
