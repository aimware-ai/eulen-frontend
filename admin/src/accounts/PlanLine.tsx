import { type KeyboardEvent, useLayoutEffect, useRef, useState } from "react";
import { cssVariables } from "../../../src/lib/layout/css-variables";
import { remToPx } from "../../../src/lib/layout/scale";
import { cue, soundInput } from "../../../src/lib/sound/sound";
import { PerchedEulen } from "../components/perch";
import { useDates } from "../lib/dates";
import type { AdminMessageId } from "../lib/messages";
import { type Account, PAID_TIERS, type PaidTier, type Tier, TIERS } from "../lib/schemas";
import { type Translate, useT } from "../lib/t";
import { type Ahead, aheadOf, type Period, periodsOf, reachOf, stretchesOf } from "./periods";
import "./plan-line.css";

/** A rung's height and the names' column, in the interface's rem; the line is drawn in pixels. */
const RUNG_REM = 3.75;
const NAMES_REM = 3.25;
const TARGET_PX = 44;
/** The room Eulen takes on either side of today. */
const PERCH_REM = 2;

/** How far each key walks along the past: Home and End reach its ends from anywhere. */
const STEPS: ReadonlyMap<string, number> = new Map([
  ["ArrowLeft", -1],
  ["ArrowRight", 1],
  ["Home", Number.NEGATIVE_INFINITY],
  ["End", Number.POSITIVE_INFINITY],
]);

/** The rungs from the top down: the line climbs with what the plan can do. */
const RUNGS: readonly Tier[] = TIERS.toReversed();

export interface PlanDraft {
  tier: PaidTier;
  until: Date | null;
}

export interface PlanLineProps {
  account: Account;
  now: Date;
  /** The free plan being written, drawn ahead of today as it would be. */
  draft: PlanDraft | null;
  /** Given where a plan can be given free: pressing a rung ahead of today chooses it. */
  onOffer: ((tier: PaidTier) => void) | null;
  asleep: boolean;
}

/** The drawn width of an element, followed as it changes. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const node = ref.current;
    if (node === null) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      if (entry !== undefined) setWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

const REASONS: Readonly<Record<string, AdminMessageId>> = {
  checkout: "period.checkout",
  renewal: "period.renewal",
  upgrade: "period.upgrade",
  downgrade: "period.downgrade",
  payment_failed: "period.payment_failed",
  cancelled: "period.cancelled",
  seat_redeemed: "period.seat_redeemed",
  seat_lapsed: "period.seat_lapsed",
  seat_resumed: "period.seat_resumed",
  seat_fallback: "period.seat_fallback",
  granted: "period.granted",
  grant_revoked: "period.grant_revoked",
  grant_expired: "period.grant_expired",
};

function periodText(
  t: Translate,
  day: (at: Date) => string,
  period: Period,
  last: boolean,
): string {
  const how = period.reason === null ? "period.opened" : (REASONS[period.reason] ?? "period.other");
  const values = {
    plan: t(`tier.${period.held}`),
    from: day(period.from),
    to: day(period.to),
    how: t(how),
  };
  if (period.paused) return t(last ? "period.pausedNow" : "period.paused", values);
  return t(last ? "period.now" : "period.past", values);
}

/** The line's way through its stretches: along each rung, and straight up or down between them. */
function pastPath(
  stretches: readonly { x: number; width: number; tier: Tier }[],
  yOf: (tier: Tier) => number,
  start: number,
): string {
  return stretches
    .map(({ x, width, tier }, index) => {
      const y = yOf(tier);
      return `${index === 0 ? "M" : "L"}${start + x} ${y} L${start + x + width} ${y}`;
    })
    .join(" ");
}

function aheadPath(
  { tier, at, ends }: Ahead,
  {
    from,
    current,
    end,
    yOf,
    now,
  }: { from: number; current: Tier; end: number; yOf: (tier: Tier) => number; now: Date },
): { d: string; x: number } {
  const x = at === null ? end : from + (end - from) * reachOf(at, now);
  const climb = `M${from} ${yOf(current)} L${from} ${yOf(tier)} L${x} ${yOf(tier)}`;
  return {
    d: ends && at !== null ? `${climb} L${x} ${yOf("idle")} L${end} ${yOf("idle")}` : climb,
    x,
  };
}

/**
 * The account's plan as one line (docs/design/56-admin.md §5): four rungs, what the plan could do from
 * the day the account opened until today, where Eulen stands, and what lies ahead, dashed because it
 * has not happened. Each past stretch can be pressed, or walked with the arrow keys, to read it. Where a
 * plan can be given free, the rungs ahead are the choice, and what is being written is drawn there
 * before it is sent. The words under and around the line say all of it, for anyone who does not see it.
 */
export function PlanLine({ account, now, draft, onOffer, asleep }: PlanLineProps) {
  const t = useT();
  const dates = useDates();
  const [root, width] = useWidth();
  const periods = periodsOf(account.plan_history, account.account.created_at, now);
  const [readId, setReadId] = useState<string | null>(null);

  const rung = remToPx(RUNG_REM);
  const names = remToPx(NAMES_REM);
  const height = rung * RUNGS.length;
  const yOf = (tier: Tier) => rung * (RUNGS.indexOf(tier) + 1) - 1;
  const room = Math.max(0, width - names);
  const pastRoom = Math.round(room * (width > remToPx(40) ? 0.58 : 0.46));
  const today = names + pastRoom;
  const stretches = stretchesOf(periods, pastRoom, TARGET_PX);
  const latest = stretches.at(-1);
  const standing = latest?.tier ?? "idle";
  const read = stretches.find((stretch) => stretch.id === readId) ?? latest;
  const ahead = aheadOf(account);
  const drawn =
    draft === null ? null : { tier: draft.tier, at: draft.until, ends: draft.until !== null };
  const geometry = { from: today, current: standing, end: width, yOf, now };
  const future = ahead === null ? null : aheadPath(ahead, geometry);
  const sketch = drawn === null ? null : aheadPath(drawn, geometry);
  const mark = drawn ?? ahead;
  const markX = (sketch ?? future)?.x ?? 0;

  function walk(event: KeyboardEvent<HTMLDivElement>) {
    const step = STEPS.get(event.key);
    if (step === undefined) return;
    event.preventDefault();
    const at = stretches.findIndex((stretch) => stretch.id === read?.id);
    const next = stretches[Math.min(stretches.length - 1, Math.max(0, at + step))];
    if (next === undefined || next.id === read?.id) return;
    setReadId(next.id);
    cue("select", { emphasis: "subtle", input: "keyboard" });
    event.currentTarget
      .querySelector<HTMLElement>(`[data-period="${CSS.escape(next.id)}"]`)
      ?.focus();
  }

  return (
    <div className="admin-plan" data-asleep={asleep ? "" : undefined}>
      <div
        ref={root}
        className="admin-plan-line"
        style={cssVariables({
          "--rung": `${rung}px`,
          "--names": `${names}px`,
          "--today": `${today}px`,
        })}
      >
        {RUNGS.map((tier) => (
          <span
            key={tier}
            className="admin-plan-name"
            data-current={tier === standing ? "" : undefined}
            aria-hidden="true"
            style={cssVariables({ "--y": `${yOf(tier)}px` })}
          >
            {t(`tier.${tier}`)}
          </span>
        ))}
        {width === 0 ? null : (
          <>
            <div
              className="admin-plan-past"
              role="toolbar"
              tabIndex={-1}
              aria-label={t("line.past")}
              onKeyDown={walk}
            >
              {stretches.map((stretch, index) => (
                <button
                  key={stretch.id}
                  type="button"
                  className="admin-period"
                  data-period={stretch.id}
                  aria-pressed={stretch.id === read?.id}
                  tabIndex={stretch.id === read?.id ? 0 : -1}
                  aria-label={periodText(t, dates.short, stretch, index === stretches.length - 1)}
                  style={cssVariables({
                    "--x": `${names + stretch.x}px`,
                    "--w": `${stretch.width}px`,
                    "--rise": `${height - yOf(stretch.tier)}px`,
                  })}
                  onClick={(event) => {
                    cue("select", { emphasis: "subtle", input: soundInput(event) });
                    setReadId(stretch.id);
                  }}
                />
              ))}
            </div>
            <svg className="admin-plan-drawing" width={width} height={height} aria-hidden="true">
              {RUNGS.map((tier) => (
                <line
                  key={tier}
                  className="admin-plan-rung"
                  x1={names}
                  x2={width}
                  y1={yOf(tier)}
                  y2={yOf(tier)}
                />
              ))}
              {future === null ? null : (
                <path
                  className="admin-plan-ahead"
                  data-dim={sketch === null ? undefined : ""}
                  d={future.d}
                />
              )}
              {sketch === null ? null : <path className="admin-plan-sketch" d={sketch.d} />}
              <path
                // A new change is a new line: it is drawn again, up to where it now stands.
                key={stretches.map((stretch) => stretch.id).join()}
                className="admin-plan-walked"
                pathLength={1}
                d={pastPath(stretches, yOf, names)}
              />
            </svg>
            {onOffer === null ? null : (
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a set of buttons on the drawing.
              <div className="admin-plan-offers" role="group" aria-label={t("line.offers")}>
                {PAID_TIERS.toReversed().map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    className="admin-offer"
                    aria-pressed={draft?.tier === tier}
                    style={cssVariables({
                      "--y": `${yOf(tier)}px`,
                      "--gap": `${remToPx(PERCH_REM)}px`,
                    })}
                    onClick={(event) => {
                      cue("select", { input: soundInput(event), direction: "forward" });
                      onOffer(tier);
                    }}
                  >
                    <span>
                      {t(
                        account.grant === null
                          ? "offer.give"
                          : account.grant.tier === tier
                            ? "offer.again"
                            : "offer.change",
                        { plan: t(`tier.${tier}`) },
                      )}
                    </span>
                  </button>
                ))}
              </div>
            )}
            <div className="admin-plan-eulen" style={cssVariables({ "--y": `${yOf(standing)}px` })}>
              <PerchedEulen asleep={asleep} />
            </div>
          </>
        )}
      </div>
      {width === 0 ? null : (
        <div className="admin-plan-days" aria-hidden="true">
          <span style={cssVariables({ "--x": `${names}px` })}>
            {stretches[0] === undefined ? null : dates.short(stretches[0].from)}
          </span>
          <span className="admin-plan-today" style={cssVariables({ "--x": `${today}px` })}>
            {t("line.today")}
          </span>
          {mark === null || mark.at === null ? null : (
            <span className="admin-plan-due" style={cssVariables({ "--x": `${markX}px` })}>
              {dates.short(mark.at)}
            </span>
          )}
        </div>
      )}
      {read === undefined ? null : (
        <p className="admin-plan-reading" aria-live="polite">
          {periodText(t, dates.short, read, read.id === latest?.id)}
        </p>
      )}
    </div>
  );
}
