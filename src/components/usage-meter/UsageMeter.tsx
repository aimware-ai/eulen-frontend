import { useDirection } from "@base-ui/react/direction-provider";
import { TriangleAlert } from "lucide-react";
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { cssVariables } from "../../lib/layout/css-variables";
import { cue } from "../../lib/sound/sound";
import { Badge } from "../badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../card";
import { RollingNumber } from "../rolling-number";
import { Spinner } from "../spinner/Spinner";
import {
  forecastOf,
  isAmount,
  isEscalation,
  limitShapeOf,
  nearShare,
  resetCountdown,
  shareOf,
  statusOf,
  timeOf,
  type UsageMeterForecast,
  type UsageMeterLimit,
  type UsageMeterPart,
  type UsageMeterStatus,
  type UsageMeterTime,
} from "./usage";
import "./usage-meter.css";

/**
 * Usage Meter: an allowance on one card (docs/design/components/UsageMeter.md). What the allowance went
 * to, as parts of one bar with a legend; the pace it is used at and the day it would run out; use by
 * day, hour or week against even use; caps beside the allowance; and a footer for the next step.
 * Drawn by the client from props alone in the chart tokens (06-color.md §5.7, D30): it knows nothing
 * of where its numbers come from, and reimplements no plan rule; it only measures what it is given.
 */

export type {
  UsageMeterForecast,
  UsageMeterLimit,
  UsageMeterPart,
  UsageMeterStatus,
  UsageMeterTime,
} from "./usage";

/** One column of use over the period: an hour, a day or a week. */
export interface UsageMeterColumn {
  /** Stable across updates. */
  id: string;
  /** The column's full name, shown when it is pointed at or focused and read aloud ("Tuesday, 2 December"). */
  label: string;
  /** What was used in it; `null` for a column still to come, drawn as a stub. */
  value: number | null;
}

export interface UsageMeterHistory {
  /** Names the columns, visibly and for assistive technology ("Each day"). */
  label: string;
  columns: readonly UsageMeterColumn[];
  /** What one column is, for the even-use line's words. Default `day`. */
  unit?: "hour" | "day" | "week" | "month";
  /**
   * The even-use line: the allowance spread evenly over the columns by default; a number to set it;
   * `false` to leave it out. Columns above it are drawn in a deeper ink.
   */
  allowance?: number | false;
}

/** What a footer is given, so its next step can follow the meter's state. */
export interface UsageMeterState {
  status: UsageMeterStatus;
  used: number;
  total: number;
  /** What is left, zero once the allowance is used up. */
  remaining: number;
  /** How far past the allowance, zero until it is passed. */
  overage: number;
  /** `used` over `total`; past 1 when over. */
  share: number;
  forecast: UsageMeterForecast | null;
}

interface UsageMeterValues {
  /** The allowance for the period: the end of the bar until usage passes it. */
  total: number;
  /** What was used: one number, or parts that stack in order with a legend. */
  used: number | readonly UsageMeterPart[];
}

interface UsageMeterCommonProps {
  /** Names the card, its region and its meter. */
  title: string;
  /** A short line under the title, such as the plan ("Plus plan"); the countdown follows it. */
  description?: string;
  /** How numbers are written; a `unit` style writes the unit too ("600 min"). */
  format?: Intl.NumberFormatOptions;
  /**
   * Writes an amount with its unit for units `Intl` does not name, through the page's own plural
   * message ("10,000 credits"). Without it, amounts follow `format`.
   */
  formatQuantity?: (value: number) => string;
  /** The share of the allowance from which the meter is near its end. Default 0.8. */
  nearAt?: number;
  /** The period's start: with `resetsAt`, turns on the pace forecast. */
  startsAt?: UsageMeterTime;
  /** The period's end: the countdown, and with `startsAt` the forecast. */
  resetsAt?: UsageMeterTime;
  /** The moment the countdown and forecast are measured at. Without it, a clock that ticks each minute. */
  now?: UsageMeterTime;
  /** Draws the pace: even use today, where the period is heading, and its words. Default true. */
  forecast?: boolean;
  history?: UsageMeterHistory;
  limits?: readonly UsageMeterLimit[];
  /** A control in the header, such as the period: day, week or month. */
  action?: ReactNode;
  /** The next step, usually a Button; a function receives the meter's state. */
  footer?: ReactNode | ((state: UsageMeterState) => ReactNode);
  className?: string;
}

/**
 * `pending` while values are on their way: those shown dim under a loading line; with none yet, the
 * line stands where they will be. Failure and offline are the page's: it shows its own message.
 */
export type UsageMeterProps = UsageMeterCommonProps &
  (
    | ({ status?: "idle" } & UsageMeterValues)
    | ({ status: "pending" } & (UsageMeterValues | { total?: undefined; used?: undefined }))
  );

/** Series 1 to 6 in their fixed order (06-color.md §5.1); parts past the sixth share a neutral. */
const SERIES_COUNT = 6;

function partColor(index: number): string {
  return index < SERIES_COUNT
    ? `var(--color-chart-series-${index + 1})`
    : "var(--color-chart-axis)";
}

const MINUTE_MS = 60_000;
/** A period this short says when it runs out by the hour, not the date. */
const SHORT_PERIOD_MS = 2 * 24 * 60 * MINUTE_MS;

/** The moment to measure at: the page's, or a clock that ticks each minute while a period is shown. */
function useNow(fixed: UsageMeterTime | undefined, ticking: boolean): number {
  const [clock, setClock] = useState(() => Date.now());
  const fixedTime = timeOf(fixed);
  useEffect(() => {
    if (fixedTime !== undefined || !ticking) return undefined;
    const id = window.setInterval(() => setClock(Date.now()), MINUTE_MS);
    return () => window.clearInterval(id);
  }, [fixedTime, ticking]);
  return fixedTime ?? clock;
}

/** The number alone, without a unit: the big figure, the legend's values. */
function bareOptions(format: Intl.NumberFormatOptions | undefined): Intl.NumberFormatOptions {
  if (format?.style !== "unit") return format ?? {};
  const { unit: _unit, unitDisplay: _display, style: _style, ...rest } = format;
  return rest;
}

const isMousePointer = (event: PointerEvent) =>
  event.pointerType === "mouse" || event.pointerType === "pen";

export function UsageMeter(props: UsageMeterProps) {
  const {
    title,
    description,
    format,
    formatQuantity,
    nearAt,
    startsAt,
    resetsAt,
    now: fixedNow,
    forecast: showForecast = true,
    history,
    limits,
    action,
    footer,
    className,
    status: loadStatus = "idle",
  } = props;
  const intl = useIntl();
  const titleId = useId();
  const rtl = useDirection() === "rtl";
  const pending = loadStatus === "pending";
  const hasValues = props.total !== undefined && props.used !== undefined;

  const numbers = new Intl.NumberFormat(intl.locale, bareOptions(format));
  const fullFormatter = new Intl.NumberFormat(intl.locale, format);
  const percent = new Intl.NumberFormat(intl.locale, {
    style: "percent",
    maximumFractionDigits: 0,
  });
  const quantity = (value: number) =>
    formatQuantity ? formatQuantity(value) : fullFormatter.format(value);

  // The values, cleaned: invalid parts are left out, zero stays in the legend.
  const total = hasValues && Number.isFinite(props.total) ? Math.max(0, props.total ?? 0) : 0;
  const parts: readonly UsageMeterPart[] | null = Array.isArray(props.used)
    ? (props.used as readonly UsageMeterPart[]).filter((part) => isAmount(part.value))
    : null;
  const used = parts
    ? parts.reduce((sum, part) => sum + part.value, 0)
    : typeof props.used === "number" && isAmount(props.used)
      ? props.used
      : 0;
  const segments: readonly UsageMeterPart[] = parts ?? [{ id: "used", label: title, value: used }];

  const near = nearShare(nearAt);
  const status = statusOf(used, total, near);
  const remaining = Math.max(0, total - used);
  const overage = Math.max(0, used - total);
  const share = total > 0 ? used / total : used > 0 ? Infinity : 0;

  const start = timeOf(startsAt);
  const end = timeOf(resetsAt);
  const now = useNow(fixedNow, start !== undefined || end !== undefined);
  const forecast =
    showForecast && hasValues
      ? forecastOf({ used, total, startsAt: start, resetsAt: end, now })
      : null;
  const countdown = resetCountdown(end, now);

  // The scale: the allowance, or the usage once it is past it, so the bar ends where usage does.
  const scale = Math.max(total, used);
  const at = (value: number) => shareOf(value, scale);

  const state: UsageMeterState = {
    status,
    used,
    total,
    remaining,
    overage,
    share: Number.isFinite(share) ? share : 0,
    forecast,
  };

  // The part pointed at, in the bar or the legend: the headline reads it, the others soften.
  const [activePart, setActivePart] = useState<string | null>(null);
  const active = segments.find((part) => part.id === activePart) ?? null;

  const statusText = (() => {
    if (status === "over") {
      return intl.formatMessage({ id: "usageMeter.status.over" }, { overage: quantity(overage) });
    }
    if (status === "full") return intl.formatMessage({ id: "usageMeter.status.full" });
    if (status === "near") return intl.formatMessage({ id: "usageMeter.status.near" });
    return "";
  })();
  const valueText = intl.formatMessage(
    { id: status === "over" ? "usageMeter.valueText.over" : "usageMeter.valueText" },
    {
      used: numbers.format(used),
      total: quantity(total),
      share: percent.format(state.share),
      remaining: quantity(remaining),
      overage: quantity(overage),
    },
  );
  const loadingText = intl.formatMessage({ id: "usageMeter.status.loading" });

  // What the polite status line says, adjusted while rendering when the status or loading changes
  // (react.dev, "Adjusting some state when a prop changes"): "Loading" once when values are on their
  // way; once they arrive, the value and any status; a status that grows more urgent (near, used up,
  // over) once, heard as `warning` (15-sound.md §4). First draw and a move back down are quiet. A
  // crossing of the allowance sends one pulse along its line.
  const currentStatus = hasValues ? status : null;
  // Seen as not loading at first, so a meter that mounts while loading says "Loading" once.
  const [seen, setSeen] = useState({ status: currentStatus, pending: false });
  const [announcement, setAnnouncement] = useState("");
  const [warnings, setWarnings] = useState(0);
  const [crossings, setCrossings] = useState(0);
  if (seen.status !== currentStatus || seen.pending !== pending) {
    setSeen({ status: currentStatus, pending });
    const escalated =
      !pending &&
      currentStatus !== null &&
      seen.status !== null &&
      isEscalation(seen.status, currentStatus);
    if (pending) {
      if (!seen.pending) setAnnouncement(loadingText);
    } else if (seen.pending && currentStatus !== null) {
      // Values arrived: what they are, and their status if any.
      setAnnouncement(
        statusText
          ? intl.formatMessage(
              { id: "usageMeter.announce" },
              { value: valueText, status: statusText },
            )
          : valueText,
      );
    } else if (escalated) {
      setAnnouncement(statusText);
    }
    if (escalated) {
      setWarnings((count) => count + 1);
      if (currentStatus === "over") setCrossings((count) => count + 1);
    }
  }

  useEffect(() => {
    if (warnings > 0) cue("warning", { emphasis: "subtle" });
  }, [warnings]);

  // The line under the bar, most urgent first; each warning carries its icon and its words.
  const paceLine = (() => {
    if (status === "over" || status === "full") return { tone: "warning", text: statusText };
    if (forecast?.runsOutAt) {
      return {
        tone: "warning",
        text: intl.formatMessage(
          { id: "usageMeter.forecast.runsOut" },
          {
            // A day's or two days' period runs out at an hour; a longer one on a date.
            date:
              start !== undefined && end !== undefined && end - start <= SHORT_PERIOD_MS
                ? intl.formatTime(forecast.runsOutAt, { hour: "numeric", minute: "2-digit" })
                : intl.formatDate(forecast.runsOutAt, { month: "short", day: "numeric" }),
          },
        ),
      };
    }
    if (status === "near") return { tone: "warning", text: statusText };
    if (forecast) {
      return {
        tone: "neutral",
        text: intl.formatMessage(
          { id: "usageMeter.forecast.onPace" },
          { amount: quantity(Math.round(forecast.projected)) },
        ),
      };
    }
    return null;
  })();

  const countdownText = countdown
    ? intl.formatMessage(
        {
          id:
            countdown.unit === "day"
              ? "usageMeter.resets.days"
              : countdown.unit === "hour"
                ? "usageMeter.resets.hours"
                : "usageMeter.resets.minutes",
        },
        { count: countdown.count },
      )
    : null;
  const meta =
    description && countdownText
      ? intl.formatMessage({ id: "usageMeter.meta" }, { plan: description, reset: countdownText })
      : (description ?? countdownText);

  const pointAt = (id: string) => (event: PointerEvent) => {
    if (isMousePointer(event)) setActivePart(id);
  };
  const leave = () => setActivePart(null);

  const summary = (
    <div className="eulen-usage-meter-summary-row" aria-hidden="true">
      <p className="eulen-usage-meter-summary" data-reading={active ? "" : undefined}>
        {active ? (
          <>
            <span className="eulen-usage-meter-figure">{numbers.format(active.value)}</span>
            <span className="eulen-usage-meter-of" dir="auto">
              {intl.formatMessage(
                { id: "usageMeter.part" },
                { label: active.label, share: percent.format(shareOf(active.value, used)) },
              )}
            </span>
          </>
        ) : (
          <>
            <RollingNumber className="eulen-usage-meter-figure" value={used} formatter={numbers} />
            <span className="eulen-usage-meter-of" dir="auto">
              {intl.formatMessage({ id: "usageMeter.of" }, { total: quantity(total) })}
            </span>
          </>
        )}
      </p>
      {total > 0 ? (
        <Badge
          variant={status === "ok" ? "neutral" : "warning"}
          className="eulen-usage-meter-share"
        >
          <RollingNumber value={state.share} formatter={percent} silent />
        </Badge>
      ) : null}
    </div>
  );

  // Segments stack from the start edge, each drawn from the start to its own end and slid into place
  // (transform only); later parts lie beneath earlier ones, so each shows only its own stretch.
  const drawn = segments.map((part, index) => ({
    part,
    index,
    reach: at(segments.slice(0, index + 1).reduce((sum, { value }) => sum + value, 0)),
  }));

  const bar = (
    // A native <meter> cannot hold the parts, the forecast and the marks drawn inside it (its content
    // is a fallback, never rendered), so the drawing carries the meter role (UsageMeter.md
    // §Accessibility).
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="meter"
      className="eulen-usage-meter-meter"
      aria-labelledby={titleId}
      aria-valuemin={0}
      aria-valuemax={Math.max(scale, 1)}
      aria-valuenow={used}
      aria-valuetext={valueText}
    >
      <div className="eulen-usage-meter-bar" aria-hidden="true">
        <div className="eulen-usage-meter-track" onPointerLeave={leave}>
          {forecast ? (
            <span
              className="eulen-usage-meter-projection"
              data-runs-out={forecast.runsOutAt ? "" : undefined}
              style={cssVariables({ "--end": at(Math.min(forecast.projected, total)) })}
            />
          ) : null}
          {drawn.toReversed().map(({ part, index, reach }) => (
            <span
              key={part.id}
              className="eulen-usage-meter-segment"
              data-part-id={part.id}
              data-dimmed={active && active.id !== part.id ? "" : undefined}
              data-to-end={reach >= 1 ? "" : undefined}
              style={cssVariables({ "--end": reach, "--part-color": partColor(index) })}
              onPointerEnter={pointAt(part.id)}
            />
          ))}
          {status === "over" ? (
            <span
              className="eulen-usage-meter-overage"
              style={cssVariables({ "--start": at(total) })}
            />
          ) : null}
        </div>
        <div className="eulen-usage-meter-marks">
          {forecast ? (
            <span
              className="eulen-usage-meter-mark eulen-usage-meter-pace"
              style={cssVariables({ "--at": at(total * forecast.elapsed) })}
            />
          ) : null}
          {status === "over" ? (
            <span
              className="eulen-usage-meter-mark eulen-usage-meter-allowance"
              style={cssVariables({ "--at": at(total) })}
            >
              {crossings > 0 ? (
                <span key={crossings} className="eulen-usage-meter-crossing" />
              ) : null}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );

  const pace = (
    <div className="eulen-usage-meter-pace-row">
      {pending ? (
        <span className="eulen-usage-meter-loading" aria-hidden="true">
          <Spinner />
          <span>{loadingText}</span>
        </span>
      ) : paceLine ? (
        <span className="eulen-usage-meter-pace-text" data-tone={paceLine.tone} dir="auto">
          {paceLine.tone === "warning" ? <TriangleAlert aria-hidden="true" /> : null}
          <span>{paceLine.text}</span>
        </span>
      ) : (
        <span />
      )}
      {total > 0 ? (
        <span className="eulen-usage-meter-remaining" aria-hidden="true" dir="auto">
          {intl.formatMessage(
            { id: status === "over" ? "usageMeter.over" : "usageMeter.left" },
            { remaining: quantity(remaining), overage: quantity(overage) },
          )}
        </span>
      ) : null}
    </div>
  );

  const legend =
    parts && parts.length > 0 ? (
      <ul className="eulen-usage-meter-legend" onPointerLeave={leave}>
        {segments.map((part, index) => (
          <li
            key={part.id}
            className="eulen-usage-meter-legend-item"
            data-dimmed={active && active.id !== part.id ? "" : undefined}
            onPointerEnter={pointAt(part.id)}
          >
            <span
              className="eulen-usage-meter-swatch"
              aria-hidden="true"
              style={cssVariables({ "--part-color": partColor(index) })}
            />
            <span className="eulen-usage-meter-legend-label" dir="auto">
              {part.label}
            </span>
            <span className="eulen-usage-meter-legend-value">
              <RollingNumber value={part.value} formatter={numbers} silent />
              <span className="eulen-usage-meter-legend-share">
                {percent.format(shareOf(part.value, used))}
              </span>
            </span>
          </li>
        ))}
      </ul>
    ) : null;

  return (
    <>
      <Card
        render={<section />}
        aria-labelledby={titleId}
        aria-busy={pending || undefined}
        className={["eulen-usage-meter", className].filter(Boolean).join(" ")}
        data-status={hasValues ? status : undefined}
        data-pending={pending ? "" : undefined}
      >
        {/* The title and its line, then the action, which wraps under them when the card is narrow. */}
        <CardHeader className="eulen-usage-meter-header">
          <div className="eulen-usage-meter-heading">
            <CardTitle id={titleId}>{title}</CardTitle>
            {meta ? <CardDescription>{meta}</CardDescription> : null}
          </div>
          {action ? <CardAction>{action}</CardAction> : null}
        </CardHeader>
        <CardContent className="eulen-usage-meter-content">
          {hasValues ? (
            <>
              <div className="eulen-usage-meter-main">
                {summary}
                {bar}
                {pace}
              </div>
              {legend}
              {history && history.columns.length > 0 ? (
                <UsageHistory history={history} total={total} rtl={rtl} quantity={quantity} />
              ) : null}
              {limits && limits.length > 0 ? <UsageLimits limits={limits} nearAt={near} /> : null}
            </>
          ) : (
            <div className="eulen-usage-meter-first-load">
              <span className="eulen-usage-meter-loading" aria-hidden="true">
                <Spinner />
                <span>{loadingText}</span>
              </span>
            </div>
          )}
        </CardContent>
        {footer !== undefined && footer !== null ? (
          <CardFooter>
            {typeof footer === "function" ? (hasValues ? footer(state) : null) : footer}
          </CardFooter>
        ) : null}
      </Card>
      {/* Outside the card, whose aria-busy could hold back what it says. */}
      <output className="eulen-visually-hidden">{announcement}</output>
    </>
  );
}

/* ---------- Use over the period: one column each hour, day or week ---------- */

/** A column above zero always shows a sliver, so it never reads as nothing (as the Bar Chart). */
const MIN_COLUMN_SHARE = 0.06;

function columnShare(value: number | null, top: number): number {
  if (value === null || !(value > 0)) return 0;
  return Math.max(MIN_COLUMN_SHARE, shareOf(value, top));
}

interface UsageHistoryProps {
  history: UsageMeterHistory;
  total: number;
  rtl: boolean;
  quantity: (value: number) => string;
}

function UsageHistory({ history, total, rtl, quantity }: UsageHistoryProps) {
  const intl = useIntl();
  const labelId = useId();
  const columns = history.columns.map((column) => ({
    ...column,
    value: column.value !== null && isAmount(column.value) ? column.value : null,
  }));
  const even =
    history.allowance === false
      ? null
      : history.allowance !== undefined
        ? isAmount(history.allowance) && history.allowance > 0
          ? history.allowance
          : null
        : total > 0
          ? total / columns.length
          : null;
  const largest = columns.reduce((most, column) => Math.max(most, column.value ?? 0), 0);
  const top = Math.max(largest, even ?? 0);

  // The column under the pointer or holding focus, read in the header; one tab stop for the row.
  const [active, setActive] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const tabStop = columns.find((column) => column.id === focusId)?.id ?? columns[0]?.id;
  const list = useRef<HTMLOListElement>(null);
  const activeColumn = columns.find((column) => column.id === active);

  const valueOf = (value: number | null) =>
    value === null ? intl.formatMessage({ id: "usageMeter.history.notYet" }) : quantity(value);
  const itemText = (column: (typeof columns)[number]) =>
    intl.formatMessage(
      {
        id:
          column.value === null
            ? "usageMeter.history.item.upcoming"
            : even !== null && column.value > even
              ? "usageMeter.history.item.above"
              : "usageMeter.history.item",
      },
      { label: column.label, value: column.value === null ? "" : quantity(column.value) },
    );

  const moveFocus = (event: KeyboardEvent<HTMLLIElement>, index: number) => {
    const steps: Record<string, number> = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 };
    let next: number | undefined;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = columns.length - 1;
    else if (event.key in steps) next = index + (steps[event.key] ?? 0);
    if (next === undefined) return;
    event.preventDefault();
    const target = columns[Math.max(0, Math.min(columns.length - 1, next))];
    if (!target) return;
    setFocusId(target.id);
    list.current
      ?.querySelector<HTMLElement>(`[data-column-id="${CSS.escape(target.id)}"]`)
      ?.focus();
  };

  const evenText =
    even === null
      ? null
      : intl.formatMessage(
          { id: "usageMeter.history.even" },
          { amount: quantity(Math.round(even)), unit: history.unit ?? "day" },
        );

  return (
    <div className="eulen-usage-meter-history">
      <div className="eulen-usage-meter-history-header" aria-hidden="true">
        <span
          className="eulen-usage-meter-history-label"
          data-reading={activeColumn ? "" : undefined}
          dir="auto"
        >
          {activeColumn ? activeColumn.label : history.label}
        </span>
        <span
          className="eulen-usage-meter-history-value"
          data-reading={activeColumn ? "" : undefined}
          dir="auto"
        >
          {activeColumn ? valueOf(activeColumn.value) : evenText}
        </span>
      </div>
      <span id={labelId} className="eulen-visually-hidden">
        {evenText
          ? intl.formatMessage(
              { id: "usageMeter.history.name" },
              { label: history.label, even: evenText },
            )
          : history.label}
      </span>
      <div className="eulen-usage-meter-history-plot">
        <ol
          ref={list}
          className="eulen-usage-meter-columns"
          aria-labelledby={labelId}
          onPointerLeave={() => {
            const focused = list.current?.querySelector<HTMLElement>("[data-column-id]:focus");
            setActive(focused?.dataset["columnId"] ?? null);
          }}
        >
          {columns.map((column, index) => (
            // A column is a focus stop so its value can be reached by keyboard (WCAG 2.1.1) and read
            // on focus; it does nothing when activated, so it keeps the list item's role (as the Bar
            // Chart's bars, components/BarChart.md §Accessibility).
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
            <li
              key={column.id}
              className="eulen-usage-meter-column"
              data-column-id={column.id}
              data-upcoming={column.value === null ? "" : undefined}
              data-above={
                column.value !== null && even !== null && column.value > even ? "" : undefined
              }
              data-dimmed={active !== null && active !== column.id ? "" : undefined}
              // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
              tabIndex={column.id === tabStop ? 0 : -1}
              aria-label={itemText(column)}
              onFocus={() => {
                setActive(column.id);
                setFocusId(column.id);
              }}
              onBlur={(event) => {
                if (!event.currentTarget.parentElement?.contains(event.relatedTarget))
                  setActive(null);
              }}
              onPointerEnter={(event) => {
                if (isMousePointer(event)) setActive(column.id);
              }}
              onKeyDown={(event) => moveFocus(event, index)}
            >
              <span
                className="eulen-usage-meter-column-fill"
                style={cssVariables({ "--share": columnShare(column.value, top) })}
              />
            </li>
          ))}
        </ol>
        {even !== null && top > 0 ? (
          <span
            className="eulen-usage-meter-even"
            aria-hidden="true"
            style={cssVariables({ "--at": even / top })}
          />
        ) : null}
      </div>
    </div>
  );
}

/* ---------- Caps beside the allowance ---------- */

interface UsageLimitsProps {
  limits: readonly UsageMeterLimit[];
  nearAt: number;
}

/** Each cap reads in its own unit, never the allowance's: a count of seats is not gigabytes. */
function UsageLimits({ limits, nearAt }: UsageLimitsProps) {
  return (
    <ul className="eulen-usage-meter-limits">
      {limits
        .filter((limit) => isAmount(limit.used) && (limit.total === null || isAmount(limit.total)))
        .map((limit) => (
          <UsageLimitRow key={limit.id} limit={limit} nearAt={nearAt} />
        ))}
    </ul>
  );
}

/** The amount in an unlimited cap's words, in the primary ink. */
const usedAmount = (chunks: ReactNode[]) => (
  <span key="used" className="eulen-usage-meter-limit-used">
    {chunks}
  </span>
);

function UsageLimitRow({ limit, nearAt }: { limit: UsageMeterLimit; nearAt: number }) {
  const intl = useIntl();
  const labelId = useId();
  const numbers = new Intl.NumberFormat(intl.locale, bareOptions(limit.format));
  const full = new Intl.NumberFormat(intl.locale, limit.format);
  const quantity = (value: number) =>
    limit.formatQuantity ? limit.formatQuantity(value) : full.format(value);
  const shape = limitShapeOf(limit);

  if (limit.total === null || shape === "unlimited") {
    return (
      <li className="eulen-usage-meter-limit" data-shape="unlimited">
        <div className="eulen-usage-meter-limit-row">
          <span className="eulen-usage-meter-limit-label" dir="auto">
            {limit.label}
          </span>
          <span className="eulen-usage-meter-limit-value">
            {/* One run of text, so the words keep their own spaces. */}
            <span dir="auto">
              {intl.formatMessage(
                { id: "usageMeter.limit.unlimited" },
                { used: numbers.format(limit.used), b: usedAmount },
              )}
            </span>
          </span>
        </div>
      </li>
    );
  }

  const total = limit.total;
  const status = statusOf(limit.used, total, nearAt);
  const value = intl.formatMessage(
    { id: "usageMeter.limit.value" },
    { used: numbers.format(limit.used), total: quantity(total) },
  );
  const word =
    status === "ok"
      ? null
      : intl.formatMessage({
          id:
            status === "near"
              ? "usageMeter.limit.near"
              : status === "full"
                ? "usageMeter.limit.full"
                : "usageMeter.limit.over",
        });
  const filled = Math.min(limit.used, total);

  return (
    <li className="eulen-usage-meter-limit" data-shape={shape} data-status={status}>
      <div className="eulen-usage-meter-limit-row">
        <span id={labelId} className="eulen-usage-meter-limit-label" dir="auto">
          {limit.label}
        </span>
        <span className="eulen-usage-meter-limit-value" aria-hidden="true">
          {word ? (
            <span className="eulen-usage-meter-limit-word" dir="auto">
              <TriangleAlert aria-hidden="true" />
              {word}
            </span>
          ) : null}
          <span dir="auto">{value}</span>
        </span>
      </div>
      <div
        // As the main meter: a drawn meter, which a native <meter> cannot hold.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="meter"
        className="eulen-usage-meter-limit-meter"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={Math.max(total, limit.used, 1)}
        aria-valuenow={limit.used}
        aria-valuetext={
          word
            ? intl.formatMessage({ id: "usageMeter.limit.valueText" }, { value, state: word })
            : value
        }
      >
        {shape === "pips" ? (
          <span className="eulen-usage-meter-pips" aria-hidden="true">
            {Array.from({ length: total }, (_, index) => (
              <span
                key={index}
                className="eulen-usage-meter-pip"
                data-filled={index < filled ? "" : undefined}
                style={cssVariables({ "--pip": index })}
              />
            ))}
          </span>
        ) : (
          <span className="eulen-usage-meter-limit-track" aria-hidden="true">
            <span
              className="eulen-usage-meter-limit-fill"
              style={cssVariables({ "--share": shareOf(limit.used, total) })}
            />
          </span>
        )}
      </div>
    </li>
  );
}
