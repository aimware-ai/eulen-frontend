import { TIERS, type Account, type Tier, type Transition } from "../lib/schemas";

/**
 * An account's plan as stretches of time, from its history (docs/design/56-admin.md §5): what it could
 * use from one change to the next. A paused plan can use only what Idle can, so that is where it stands.
 */
export interface Period {
  id: string;
  /** What the account could use. */
  tier: Tier;
  /** The plan it held, which a pause keeps. */
  held: Tier;
  from: Date;
  to: Date;
  paused: boolean;
  /** What started it, or null for the time before the first change on record. */
  reason: string | null;
}

/** A stored value this version does not know stands on the ground, where nothing is claimed for it. */
function tierOf(value: string): Tier {
  return TIERS.find((tier) => tier === value) ?? "idle";
}

export function periodsOf(
  history: readonly Transition[],
  openedAt: string,
  now: Date,
): readonly Period[] {
  const changes = history.toReversed();
  const first = changes[0];
  const firstHeld = first === undefined ? "idle" : tierOf(first.from_tier);
  const periods: Period[] = [
    {
      id: "opened",
      tier: firstHeld,
      held: firstHeld,
      from: new Date(openedAt),
      to: first === undefined ? now : new Date(first.at),
      paused: false,
      reason: null,
    },
  ];
  changes.forEach((change, index) => {
    const next = changes[index + 1];
    const held = tierOf(change.to_tier);
    const paused = change.to_status === "paused";
    periods.push({
      id: `${change.at}-${index}`,
      tier: paused ? "idle" : held,
      held,
      from: new Date(change.at),
      to: next === undefined ? now : new Date(next.at),
      paused,
      reason: change.reason,
    });
  });
  // An account whose first plan came with it has no time before that.
  return periods.filter((period, index) => index > 0 || period.to > period.from);
}

/** What lies ahead of today: the plan goes on, stops on a day, or goes on until someone ends it. */
export interface Ahead {
  tier: Tier;
  /** The day something happens, or null where nothing is due. */
  at: Date | null;
  /** Whether that day ends the plan, rather than renewing it or asking an institution to. */
  ends: boolean;
}

export function aheadOf({ plan, grant }: Account): Ahead | null {
  if (plan.tier === "idle" || plan.status === "paused") return null;
  if (grant !== null) {
    const at = grant.expires_at === null ? null : new Date(grant.expires_at);
    return { tier: grant.tier, at, ends: at !== null };
  }
  const at = plan.current_period_end === null ? null : new Date(plan.current_period_end);
  return { tier: plan.tier, at, ends: plan.ends_at_period_end || plan.payer === "institution" };
}

export interface Stretch extends Period {
  x: number;
  width: number;
}

/**
 * Fits the periods into `room` pixels. Time is compressed (each takes its square root), so a day and a
 * year can stand on one line, and none is narrower than `least`, so each can be pressed. Where there
 * are more than fit, the latest are kept.
 */
export function stretchesOf(periods: readonly Period[], room: number, least: number): Stretch[] {
  const shown = periods.slice(-Math.max(1, Math.floor(room / least)));
  const weights = shown.map((period) =>
    Math.sqrt(Math.max(1, (period.to.getTime() - period.from.getTime()) / 86_400_000)),
  );
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const spare = Math.max(0, room - least * shown.length);
  let x = 0;
  return shown.map((period, index) => {
    const width = least + (spare * (weights[index] ?? 0)) / total;
    const stretch = { ...period, x, width };
    x += width;
    return stretch;
  });
}

/** How far along the room ahead a day falls, from 0 to 1: near days are told apart, far ones close up. */
export function reachOf(at: Date, now: Date): number {
  const months = Math.max(0, (at.getTime() - now.getTime()) / (30.4 * 86_400_000));
  return Math.min(0.92, 0.24 + 0.17 * Math.log2(months + 1));
}
