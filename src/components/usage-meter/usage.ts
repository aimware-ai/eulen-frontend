/**
 * The Usage Meter's arithmetic (docs/design/components/UsageMeter.md §Behavior), kept apart from its
 * drawing so every rule can be tested on its own: where usage stands against the allowance, where the
 * period is heading at its current rate, when it resets, and how a cap is drawn. Nothing here is a
 * business rule: the page passes the allowance, the usage and the period, and this only measures them.
 */

/** `ok`; `near` from `nearAt`; `full` at exactly the allowance; `over` past it. */
export type UsageMeterStatus = "ok" | "near" | "full" | "over";

/** One thing the allowance went to. */
export interface UsageMeterPart {
  /** Stable across updates, so a part keeps its place and color. */
  id: string;
  label: string;
  /** A finite number, zero or more. Parts that are not are left out; zero stays in the legend. */
  value: number;
}

/** A moment, as a `Date`, a time value or an ISO string. */
export type UsageMeterTime = Date | number | string;

export interface UsageMeterForecast {
  /** Where usage lands at the end of the period at its current rate. */
  projected: number;
  /** When the rate would use the allowance up, if before the period ends. */
  runsOutAt: Date | null;
  /** How much of the period has passed (0 to 1): where even use would stand today. */
  elapsed: number;
}

/** Share of the allowance from which a meter or a cap is `near`. */
export const DEFAULT_NEAR_AT = 0.8;

/**
 * No forecast in the first tenth of a period: a day or two of use would project wildly, and a
 * forecast the data cannot support is not shown (CLAUDE.md §6, item 3).
 */
export const FORECAST_FROM = 0.1;

/** A cap this small and whole is drawn as pips that fill one after another. */
export const MAX_PIPS = 10;

/** A time value, or `undefined` for anything that is not a valid moment. */
export function timeOf(value: UsageMeterTime | undefined): number | undefined {
  if (value === undefined) return undefined;
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(time) ? time : undefined;
}

/** A finite number of zero or more. */
export function isAmount(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

/** `nearAt` kept to a share above 0 and at most 1; anything else takes the default. */
export function nearShare(nearAt: number | undefined): number {
  return nearAt !== undefined && Number.isFinite(nearAt) && nearAt > 0 && nearAt <= 1
    ? nearAt
    : DEFAULT_NEAR_AT;
}

/** Where `used` stands against `total`. A total of zero or less has no room: any use is over it. */
export function statusOf(used: number, total: number, nearAt: number): UsageMeterStatus {
  if (!(total > 0)) return used > 0 ? "over" : "full";
  if (used > total) return "over";
  if (used === total) return "full";
  return used / total >= nearAt ? "near" : "ok";
}

/** Whether `next` is a more urgent status than `previous`: the moments that are announced and heard. */
export function isEscalation(previous: UsageMeterStatus, next: UsageMeterStatus): boolean {
  const rank: Record<UsageMeterStatus, number> = { ok: 0, near: 1, full: 2, over: 3 };
  return rank[next] > rank[previous];
}

/**
 * The pace forecast: the period's elapsed share, where usage lands at its current rate, and when it
 * would run out. `null` without a valid period, in its first tenth, once it has ended, or once the
 * allowance is already used up (the status says so instead).
 */
export function forecastOf(options: {
  used: number;
  total: number;
  startsAt: number | undefined;
  resetsAt: number | undefined;
  now: number;
}): UsageMeterForecast | null {
  const { used, total, startsAt, resetsAt, now } = options;
  if (startsAt === undefined || resetsAt === undefined || !(resetsAt > startsAt)) return null;
  if (!(total > 0) || used >= total) return null;
  const elapsed = (now - startsAt) / (resetsAt - startsAt);
  if (!(elapsed >= FORECAST_FROM) || elapsed >= 1) return null;
  const projected = used / elapsed;
  const runsOutAt =
    projected > total && used > 0 ? new Date(startsAt + (now - startsAt) * (total / used)) : null;
  return { projected, runsOutAt, elapsed };
}

export interface ResetCountdown {
  unit: "minute" | "hour" | "day";
  count: number;
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/**
 * How long until the period resets, in the largest whole unit that reads naturally: days from a day
 * away, hours from an hour, then minutes. `null` once the moment has passed.
 */
export function resetCountdown(resetsAt: number | undefined, now: number): ResetCountdown | null {
  if (resetsAt === undefined) return null;
  const left = resetsAt - now;
  if (!(left > 0)) return null;
  if (left >= DAY_MS) return { unit: "day", count: Math.round(left / DAY_MS) };
  if (left >= HOUR_MS) return { unit: "hour", count: Math.ceil(left / HOUR_MS) };
  return { unit: "minute", count: Math.max(1, Math.ceil(left / MINUTE_MS)) };
}

/** A cap beside the allowance: seats, storage, projects. */
export interface UsageMeterLimit {
  id: string;
  label: string;
  used: number;
  /** The cap; `null` for none, shown as "Unlimited". */
  total: number | null;
  /** How this cap's numbers read (a unit, decimals); plain numbers by default, never the allowance's unit. */
  format?: Intl.NumberFormatOptions;
  /** Writes an amount with its unit ("50 GB"), for units `Intl` does not name. */
  formatQuantity?: (value: number) => string;
}

export type UsageMeterLimitShape = "pips" | "track" | "unlimited";

/** Small whole caps draw as pips; other caps as a thin track; no cap as words. */
export function limitShapeOf(limit: Pick<UsageMeterLimit, "used" | "total">): UsageMeterLimitShape {
  const { used, total } = limit;
  if (total === null) return "unlimited";
  return Number.isInteger(total) && total > 0 && total <= MAX_PIPS && Number.isInteger(used)
    ? "pips"
    : "track";
}

/** A share from 0 to 1, for drawing: nothing for a value of zero or less, never past the whole. */
export function shareOf(value: number, whole: number): number {
  if (!(whole > 0) || !(value > 0)) return 0;
  return Math.min(1, value / whole);
}
