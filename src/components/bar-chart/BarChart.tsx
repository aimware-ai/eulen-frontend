import { useDirection } from "@base-ui/react/direction-provider";
import { CircleAlert, TriangleAlert } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { cssVariables } from "../../lib/layout/css-variables";
import { logger } from "../../lib/log/log";
import { RollingNumber } from "../rolling-number";
import { Spinner } from "../spinner/Spinner";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../tabs";
import "./bar-chart.css";

/**
 * Bar Chart: one series, or up to six side by side, as rounded bars on pale tracks, with a summary
 * that rolls to its new value, optional period tabs, and every value reachable by keyboard and screen
 * reader (docs/design/components/BarChart.md). Values may fall below zero, grow down from a zero
 * line, or be missing ("no data", never drawn as zero). Drawn by the client from props alone, in the
 * chart tokens (06-color.md §5, D30): it knows nothing of where its numbers come from.
 */

export const BAR_CHART_VARIANTS = ["regular", "compact"] as const;

/** `regular`: an axis and a label under each bar; `compact`: bars only, for a small card. */
export type BarChartVariant = (typeof BAR_CHART_VARIANTS)[number];

/** One series per chart color slot, in their fixed order (06-color.md §5.1). */
export const BAR_CHART_MAX_SERIES = 6;

export interface BarChartDatum {
  /** Stable across updates, so a bar keeps its place and eases to its new height. */
  id: string;
  /** The short name under the bar ("Mon"). */
  label: string;
  /** The full name, read aloud and shown when the bar is pointed at or focused ("Monday, 1 December"). */
  longLabel?: string;
  /**
   * A finite number (below zero grows down from the zero line), or `null` when there is none, such as
   * a day with nothing recorded: drawn and read as "no data", never as zero. With `series`, one value
   * per series, in their order (a missing or non-finite entry is "no data"). A row whose single value
   * is neither a finite number nor `null` is left out.
   */
  value: number | null | readonly (number | null)[];
}

export interface BarChartSeries {
  /** Stable across updates. */
  id: string;
  /** Its name in the key under the chart and in each bar's words ("This week"). */
  label: string;
}

export interface BarChartPeriod {
  value: string;
  label: string;
}

export interface BarChartSummary {
  /** What the figure is, in words ("Total this week"). */
  label: string;
  /** Written with the chart's `format`; it rolls to each new value. */
  value: number;
}

/** Words in the plot's place, and a next step. */
export interface BarChartMessage {
  /** Says plainly what happened, and why if known. */
  message: string;
  /** The next step, usually a Button. */
  action?: ReactNode;
}

export type BarChartStatus = "idle" | "pending" | "error";

export interface BarChartProps {
  /** Names the chart, visibly and for assistive technology. */
  title: string;
  /** The bars, in order: the first stands at the reading start (the right in Arabic). */
  data: readonly BarChartDatum[];
  /**
   * Two or more series draw each row as a group of bars, one per series, in the chart colors' fixed
   * order, with a key under the chart. Up to six; any more are not drawn.
   */
  series?: readonly BarChartSeries[];
  /** How values are written (a unit, a percentage), in the interface's language and digits. */
  format?: Intl.NumberFormatOptions;
  /**
   * The most a bar can hold, such as a plan's daily limit: it is the top of every track, and a bar
   * that reaches it is marked. Without it, the top is a round number above the largest value.
   */
  limit?: number;
  /**
   * The top the scale prefers, so charts side by side share one: it grows to fit a larger value or
   * tick, so no bar is cut short. `limit` takes its place where both are given.
   */
  max?: number;
  /** The axis numbers, when the page knows better ones than zero, half and the top. */
  ticks?: readonly number[];
  summary?: BarChartSummary;
  /** Tabs above the bars that change what they show; the page supplies the new `data`. */
  periods?: readonly BarChartPeriod[];
  /** The chosen period, when the page holds it. */
  period?: string;
  /** The period chosen at first, when the chart holds it. The first by default. */
  defaultPeriod?: string;
  onPeriodChange?: (period: string) => void;
  /** Names the period tabs; "Period" by default. */
  periodsLabel?: string;
  /** Default `regular`. */
  variant?: BarChartVariant;
  /**
   * `pending` while new values are on their way: the bars dim and a loading line shows. `error` when
   * the page could not load them: `error`'s words and next step take the plot's place.
   */
  status?: BarChartStatus;
  /** What shows when there are no rows: an honest message and a next step, never bars. */
  empty: BarChartMessage;
  /** What shows with `status="error"`; a plain "could not load" by default. */
  error?: BarChartMessage;
  className?: string;
}

/** A round top for the scale: 1, 2 or 5 times a power of ten, at or above the largest value. */
export function niceTop(largest: number): number {
  if (!(largest > 0)) return 0;
  const power = 10 ** Math.floor(Math.log10(largest));
  const step = [1, 2, 5, 10].find((candidate) => largest <= candidate * power) ?? 10;
  return step * power;
}

/** A value other than zero always shows a sliver, so it never reads as nothing. */
const MIN_SHARE = 0.03;

const log = logger("bar-chart");

/** A row as drawn: its datum and one value (or `null`, no data) per series. */
interface Row {
  datum: BarChartDatum;
  values: (number | null)[];
}

function rowsOf(data: readonly BarChartDatum[], seriesCount: number): Row[] {
  return data.flatMap((datum) => {
    const { value } = datum;
    if (typeof value === "number" && !Number.isFinite(value)) return [];
    const given: readonly (number | null)[] =
      value !== null && typeof value === "object" ? value : [value];
    const values = Array.from({ length: seriesCount }, (_, index) => {
      const entry = given[index];
      return typeof entry === "number" && Number.isFinite(entry) ? entry : null;
    });
    return [{ datum, values }];
  });
}

/** The scale: its bottom (zero, or a round number below the lowest value) and its top. */
function scaleOf(
  numbers: readonly number[],
  ticks: readonly number[],
  limit: number | undefined,
  max: number | undefined,
) {
  let highest = 0;
  let lowest = 0;
  for (const value of [...numbers, ...ticks]) {
    highest = Math.max(highest, value);
    lowest = Math.min(lowest, value);
  }
  const top = limit ?? Math.max(max ?? niceTop(highest), highest);
  const bottom = lowest < 0 ? -niceTop(-lowest) : 0;
  return { top, bottom, span: top - bottom };
}

/** A series' key: a small capsule painted as its bars are. */
function swatch(index: number) {
  return (
    <span
      className="eulen-bar-chart-swatch"
      data-slot={index + 1}
      style={cssVariables({ "--series-color": `var(--color-chart-series-${index + 1})` })}
    />
  );
}

/** Words in the plot's place (nothing yet, or could not load) and the next step. */
function message(notice: BarChartMessage, tone: "empty" | "error") {
  return (
    <div className="eulen-bar-chart-empty" data-tone={tone}>
      {tone === "error" ? (
        <CircleAlert className="eulen-bar-chart-empty-icon" aria-hidden="true" />
      ) : null}
      <p dir="auto">{notice.message}</p>
      {notice.action ? <div className="eulen-bar-chart-empty-action">{notice.action}</div> : null}
    </div>
  );
}

export function BarChart({
  title,
  data,
  series,
  format,
  limit,
  max,
  ticks,
  summary,
  periods,
  period,
  defaultPeriod,
  onPeriodChange,
  periodsLabel,
  variant = "regular",
  status = "idle",
  empty,
  error,
  className,
}: BarChartProps) {
  const intl = useIntl();
  const titleId = useId();

  const drawnSeries = series?.slice(0, BAR_CHART_MAX_SERIES) ?? [];
  const seriesCount = Math.max(1, drawnSeries.length);
  const grouped = drawnSeries.length > 1;
  const extraSeries = (series?.length ?? 0) - drawnSeries.length;
  useEffect(() => {
    if (extraSeries > 0) {
      log.warn("Bar Chart draws {max} series; {extra} more were left out.", {
        max: BAR_CHART_MAX_SERIES,
        extra: extraSeries,
      });
    }
  }, [extraSeries]);

  const rows = rowsOf(data, seriesCount);
  // A new formatter costs little, and the rolling number turns by digit, not by formatter, so options
  // written inline need no memoizing.
  const formatter = new Intl.NumberFormat(intl.locale, format);
  const tickFormatter = new Intl.NumberFormat(intl.locale, {
    ...format,
    notation: "compact",
    // At least one decimal, and never fewer than the format insists on (Intl refuses a maximum below it).
    maximumFractionDigits: Math.max(1, format?.minimumFractionDigits ?? 0),
    ...(format?.style === "unit" ? { unitDisplay: "narrow" } : {}),
  });

  const validLimit = limit !== undefined && Number.isFinite(limit) && limit > 0 ? limit : undefined;
  const validMax = max !== undefined && Number.isFinite(max) && max > 0 ? max : undefined;
  const givenTicks = (ticks ?? []).filter((tick) => Number.isFinite(tick));
  const numbers = rows.flatMap((row) => row.values.filter((value) => value !== null));
  const { top, bottom, span } = scaleOf(
    numbers,
    validLimit === undefined ? givenTicks : givenTicks.filter((tick) => tick <= validLimit),
    validLimit,
    validMax,
  );
  const signed = bottom < 0;
  /** Where a value stands on the scale, from 0 at the bottom to 1 at the top. */
  const position = (value: number) => (span > 0 ? (value - bottom) / span : 0);
  const atLimit = (value: number | null) =>
    validLimit !== undefined && value !== null && value >= validLimit;
  const anyAtLimit = rows.some((row) => row.values.some(atLimit));

  const shareUp = (value: number | null) =>
    value === null || value <= 0 || !(top > 0) ? 0 : Math.max(MIN_SHARE, Math.min(1, value / top));
  const shareDown = (value: number | null) =>
    value === null || value >= 0 || !(bottom < 0)
      ? 0
      : Math.max(MIN_SHARE, Math.min(1, value / bottom));

  // The period: held by the page (`period`) or by the chart.
  const [ownPeriod, setOwnPeriod] = useState(defaultPeriod ?? periods?.[0]?.value);
  const currentPeriod = period ?? ownPeriod;

  // The bar under the pointer or holding focus, whose values the summary line shows in its place.
  const [active, setActive] = useState<string | null>(null);
  const activeRow = rows.find((row) => row.datum.id === active);
  // The row the reading last showed, kept while it fades out so its words never vanish mid-fade.
  const [lastRead, setLastRead] = useState<string | null>(null);
  if (active !== null && active !== lastRead) setLastRead(active);
  const readRow = activeRow ?? rows.find((row) => row.datum.id === lastRead);
  // The bar the keyboard returns to: one tab stop for the whole row of bars.
  const [focusId, setFocusId] = useState<string | null>(null);
  const tabStop = rows.find((row) => row.datum.id === focusId)?.datum.id ?? rows[0]?.datum.id;
  const list = useRef<HTMLOListElement>(null);

  const pending = status === "pending";
  const failed = status === "error";
  const rtl = useDirection() === "rtl";

  const missingText = intl.formatMessage({ id: "barChart.noData" });
  const errorMessage = error?.message ?? intl.formatMessage({ id: "barChart.loadError" });

  // The polite status line (BarChart.md §Rolling numbers): "Loading" once when new values are on their
  // way, the error's words once when they could not load, then the settled summary; otherwise the
  // summary once each time it changes. Never per digit, and never the summary on first draw.
  const [announcement, setAnnouncement] = useState("");
  const summaryText = summary
    ? intl.formatMessage(
        { id: "barChart.summary" },
        { label: summary.label, value: formatter.format(summary.value) },
      )
    : "";
  const loadingText = intl.formatMessage({ id: "barChart.status.loading" });
  // What the status line last reflected: the summary's words (null before the first draw), and the
  // status it was in.
  const shownText = useRef<string | null>(null);
  const shownStatus = useRef<BarChartStatus>("idle");
  useEffect(() => {
    const was = shownStatus.current;
    const settled = was !== "idle" && status === "idle";
    const changed = shownText.current !== null && shownText.current !== summaryText;
    if (status === "pending" && was !== "pending") setAnnouncement(loadingText);
    else if (status === "error" && was !== "error") setAnnouncement(errorMessage);
    else if (status === "idle" && (settled || changed)) setAnnouncement(summaryText);
    shownText.current = summaryText;
    shownStatus.current = status;
  }, [summaryText, status, loadingText, errorMessage]);

  const valueText = (value: number | null) =>
    value === null ? missingText : formatter.format(value);

  const itemText = (row: Row) => {
    const label = row.datum.longLabel ?? row.datum.label;
    if (!grouped) {
      const [value = null] = row.values;
      const id =
        value === null
          ? "barChart.item.missing"
          : atLimit(value)
            ? "barChart.item.limit"
            : "barChart.item";
      return intl.formatMessage({ id }, { label, value: valueText(value) });
    }
    const values = intl.formatList(
      drawnSeries.map((one, index) => {
        const value = row.values[index] ?? null;
        const id =
          value === null
            ? "barChart.seriesValue.missing"
            : atLimit(value)
              ? "barChart.seriesValue.limit"
              : "barChart.seriesValue";
        return intl.formatMessage({ id }, { series: one.label, value: valueText(value) });
      }),
      { type: "unit" },
    );
    return intl.formatMessage({ id: "barChart.group" }, { label, values });
  };

  const moveFocus = (event: KeyboardEvent<HTMLLIElement>, index: number) => {
    const steps: Record<string, number> = {
      ArrowRight: rtl ? -1 : 1,
      ArrowLeft: rtl ? 1 : -1,
    };
    let next: number | undefined;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = rows.length - 1;
    else if (event.key in steps) next = index + (steps[event.key] ?? 0);
    if (next === undefined) return;
    event.preventDefault();
    const target = rows[Math.max(0, Math.min(rows.length - 1, next))];
    if (!target) return;
    setFocusId(target.datum.id);
    list.current
      ?.querySelector<HTMLElement>(`[data-bar-id="${CSS.escape(target.datum.id)}"]`)
      ?.focus();
  };

  const readingFigure = (row: Row) =>
    grouped ? (
      <span className="eulen-bar-chart-readings">
        {drawnSeries.map((one, index) => {
          const value = row.values[index] ?? null;
          return (
            <span key={one.id} className="eulen-bar-chart-reading">
              {swatch(index)}
              <span
                className="eulen-bar-chart-reading-value"
                data-missing={value === null ? "" : undefined}
              >
                {valueText(value)}
              </span>
            </span>
          );
        })}
      </span>
    ) : (
      <span
        className="eulen-bar-chart-figure"
        data-missing={row.values[0] === null ? "" : undefined}
      >
        {valueText(row.values[0] ?? null)}
      </span>
    );

  const showSummary = summary !== undefined && !failed;
  const header = (
    <div className="eulen-bar-chart-header">
      <div className="eulen-bar-chart-heading">
        <div id={titleId} className="eulen-bar-chart-title" dir="auto">
          {title}
        </div>
        <div
          className="eulen-bar-chart-summary"
          data-reading={activeRow ? "" : undefined}
          // The summary is announced through the status line below; a bar's own values are read
          // when it takes focus.
          aria-hidden="true"
        >
          {/* The summary and the reading share one place and cross-fade, so nothing jumps. */}
          <div className="eulen-bar-chart-layer" data-hidden={activeRow ? "" : undefined}>
            {showSummary ? (
              <>
                <RollingNumber
                  className="eulen-bar-chart-figure"
                  value={summary.value}
                  formatter={formatter}
                />
                <span className="eulen-bar-chart-figure-label" dir="auto">
                  {summary.label}
                </span>
              </>
            ) : null}
          </div>
          <div className="eulen-bar-chart-layer" data-hidden={activeRow ? undefined : ""}>
            {readRow ? (
              <>
                {readingFigure(readRow)}
                <span className="eulen-bar-chart-figure-label" dir="auto">
                  {readRow.datum.longLabel ?? readRow.datum.label}
                </span>
              </>
            ) : null}
          </div>
        </div>
      </div>
      {periods && periods.length > 0 ? (
        <TabsList
          aria-label={periodsLabel ?? intl.formatMessage({ id: "barChart.periodsLabel" })}
          // A new period may load new values: arrows move, Enter or Space chooses (Tabs.md).
          activateOnFocus={false}
        >
          {periods.map((option) => (
            <TabsTab key={option.value} value={option.value}>
              {option.label}
            </TabsTab>
          ))}
        </TabsList>
      ) : null}
    </div>
  );

  const axisTicks =
    givenTicks.length > 0
      ? [...new Set(givenTicks.filter((tick) => tick >= bottom && tick <= top))].toSorted(
          (a, b) => a - b,
        )
      : [...new Set(signed ? [bottom, 0, top] : top > 0 ? [0, top / 2, top] : [0])];

  const plot = failed ? (
    message({ message: errorMessage, action: error?.action }, "error")
  ) : rows.length === 0 && !pending ? (
    message(empty, "empty")
  ) : (
    <div
      className="eulen-bar-chart-plot"
      data-limit={validLimit === undefined ? undefined : ""}
      style={cssVariables({ "--zero": position(0) })}
    >
      {variant === "regular" && rows.length > 0 ? (
        <div className="eulen-bar-chart-axis" aria-hidden="true">
          {axisTicks.map((tick, index) => (
            <span
              // By place, so a tick rolls to its new value when the scale changes.
              key={index}
              className="eulen-bar-chart-tick"
              style={cssVariables({ "--tick": position(tick) })}
            >
              <RollingNumber value={tick} formatter={tickFormatter} silent />
            </span>
          ))}
        </div>
      ) : null}
      <ol
        ref={list}
        className="eulen-bar-chart-bars"
        aria-labelledby={titleId}
        // A bar that holds keyboard focus keeps showing its values when the pointer leaves.
        onPointerLeave={() => {
          const focused = list.current?.querySelector<HTMLElement>("[data-bar-id]:focus");
          setActive(focused?.dataset["barId"] ?? null);
        }}
      >
        {rows.map((row, index) => {
          const textId = `${titleId}-${index}`;
          const { id } = row.datum;
          return (
            // A bar is a focus stop so its value can be reached by keyboard (WCAG 2.1.1) and read
            // on focus; it does nothing when activated, so it keeps the list item's role
            // (BarChart.md §Accessibility).
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
            <li
              key={id}
              className="eulen-bar-chart-column"
              data-bar-id={id}
              data-active={active === id ? "" : undefined}
              data-at-limit={row.values.some(atLimit) ? "" : undefined}
              // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
              tabIndex={id === tabStop ? 0 : -1}
              aria-labelledby={textId}
              onFocus={() => {
                setActive(id);
                setFocusId(id);
              }}
              onBlur={(event) => {
                if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) {
                  setActive(null);
                }
              }}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse" || event.pointerType === "pen") {
                  setActive(id);
                }
              }}
              onKeyDown={(event) => moveFocus(event, index)}
            >
              <span id={textId} className="eulen-visually-hidden">
                {itemText(row)}
              </span>
              {variant === "regular" && validLimit !== undefined ? (
                <span className="eulen-bar-chart-marker" aria-hidden="true">
                  {row.values.some(atLimit) ? <TriangleAlert /> : null}
                </span>
              ) : null}
              {signed || grouped ? (
                <span className="eulen-bar-chart-baseline" aria-hidden="true" />
              ) : null}
              <span className="eulen-bar-chart-group" aria-hidden="true">
                {row.values.map((value, slot) => (
                  <span
                    // By series, so each bar keeps its place and eases to its new height.
                    key={drawnSeries[slot]?.id ?? slot}
                    className="eulen-bar-chart-track"
                    data-bare={grouped ? "" : undefined}
                    data-missing={value === null ? "" : undefined}
                    data-slot={slot + 1}
                    style={
                      grouped
                        ? cssVariables({
                            "--series-color": `var(--color-chart-series-${slot + 1})`,
                          })
                        : undefined
                    }
                  >
                    <span className="eulen-bar-chart-side" data-side="up">
                      <span
                        className="eulen-bar-chart-bar"
                        style={cssVariables({ "--bar-share": shareUp(value) })}
                      />
                    </span>
                    {signed ? (
                      <span className="eulen-bar-chart-side" data-side="down">
                        <span
                          className="eulen-bar-chart-bar"
                          style={cssVariables({ "--bar-share": shareDown(value) })}
                        />
                      </span>
                    ) : null}
                  </span>
                ))}
              </span>
              {variant === "regular" ? (
                <span className="eulen-bar-chart-label" aria-hidden="true" dir="auto">
                  {row.datum.label}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
      {pending ? (
        <div className="eulen-bar-chart-pending" aria-hidden="true">
          <Spinner />
          <span>{loadingText}</span>
        </div>
      ) : null}
    </div>
  );

  const showKey = grouped && rows.length > 0 && !failed;
  // The limit's legend explains the marks, which only the regular chart draws.
  const showLimit = variant === "regular" && validLimit !== undefined && anyAtLimit && !failed;
  const legend =
    showKey || showLimit ? (
      <div className="eulen-bar-chart-legends">
        {showKey ? (
          <ul className="eulen-bar-chart-key">
            {drawnSeries.map((one, index) => (
              <li key={one.id}>
                {swatch(index)}
                <span dir="auto">{one.label}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {showLimit ? (
          <p className="eulen-bar-chart-legend">
            <TriangleAlert aria-hidden="true" />
            <span dir="auto">
              {intl.formatMessage(
                { id: "barChart.limitReached" },
                { limit: formatter.format(validLimit) },
              )}
            </span>
          </p>
        ) : null}
      </div>
    ) : null;

  const showsBars = rows.length > 0 && !failed;
  const body = (
    <>
      {header}
      {periods && periods.length > 0 && currentPeriod !== undefined ? (
        <TabsPanel
          value={currentPeriod}
          // The bars (or the message's action) are the panel's focus stops; with neither, the panel
          // takes focus itself, as the tabs pattern asks.
          tabIndex={
            showsBars || (failed ? error?.action : !pending && rows.length === 0 && empty.action)
              ? -1
              : 0
          }
          className="eulen-bar-chart-panel"
        >
          {plot}
        </TabsPanel>
      ) : (
        plot
      )}
      {legend}
    </>
  );

  return (
    <>
      <figure
        className={["eulen-bar-chart", className].filter(Boolean).join(" ")}
        data-variant={variant}
        data-status={status}
        data-grouped={grouped ? "" : undefined}
        aria-labelledby={titleId}
        aria-busy={pending || undefined}
      >
        {periods && periods.length > 0 ? (
          <Tabs
            size="sm"
            className="eulen-bar-chart-tabs"
            {...(currentPeriod === undefined ? {} : { value: currentPeriod })}
            onValueChange={(next) => {
              if (period === undefined) setOwnPeriod(next);
              onPeriodChange?.(next);
            }}
          >
            {body}
          </Tabs>
        ) : (
          <div className="eulen-bar-chart-tabs">{body}</div>
        )}
      </figure>
      {/* Outside the figure, whose aria-busy could hold back what it says. */}
      <output className="eulen-visually-hidden">{announcement}</output>
    </>
  );
}
