import type { IntlShape } from "react-intl";
import type { MessageId } from "../../lib/i18n/messages";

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

/**
 * When a limit lifts (22-plans-brief.md §9, `{time}`; doc 21 D4): the time alone when it is today, the
 * day and the time otherwise. A 5-day window can reset days away, and a time alone would name the wrong
 * day.
 */
export function resetTime(intl: IntlShape, instant: Date, now: Date = new Date()): string {
  const sameDay =
    instant.getFullYear() === now.getFullYear() &&
    instant.getMonth() === now.getMonth() &&
    instant.getDate() === now.getDate();
  return sameDay
    ? intl.formatTime(instant, { hour: "numeric", minute: "2-digit" })
    : intl.formatDate(instant, { dateStyle: "medium", timeStyle: "short" });
}

/** A price from the backend, in its currency and the interface's digits. */
export function money(intl: IntlShape, amount: string, currency: string): string {
  return intl.formatNumber(Number(amount), { style: "currency", currency: currency.toUpperCase() });
}
