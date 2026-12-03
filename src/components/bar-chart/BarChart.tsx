import { useDirection } from "@base-ui/react/direction-provider";
import { TriangleAlert } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { cssVariables } from "../../lib/layout/css-variables";
import { RollingNumber } from "../rolling-number";
import { Spinner } from "../spinner/Spinner";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../tabs";
import "./bar-chart.css";

/**
 * Bar Chart: one series of non-negative values as rounded bars on pale tracks, with a summary that
 * rolls to its new value, optional period tabs, and every value reachable by keyboard and screen
 * reader (docs/design/components/BarChart.md). Drawn by the client from props alone, in the chart
 * tokens (06-color.md §5, D30): it knows nothing of where its numbers come from.
 */

export const BAR_CHART_VARIANTS = ["regular", "compact"] as const;

/** `regular`: an axis and a label under each bar; `compact`: bars only, for a small card. */
export type BarChartVariant = (typeof BAR_CHART_VARIANTS)[number];

export interface BarChartDatum {
  /** Stable across updates, so a bar keeps its place and eases to its new height. */
  id: string;
  /** The short name under the bar ("Mon"). */
  label: string;
  /** The full name, read aloud and shown when the bar is pointed at or focused ("Monday, 1 December"). */
  longLabel?: string;
  /** A finite number, zero or more. Rows that are not are left out. */
  value: number;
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

export interface BarChartEmpty {
  /** Says plainly that there is nothing yet, and why if known. */
  message: string;
  /** The next step, usually a Button. */
  action?: ReactNode;
}

export interface BarChartProps {
  /** Names the chart, visibly and for assistive technology. */
  title: string;
  /** The bars, in order: the first stands at the reading start (the right in Arabic). */
  data: readonly BarChartDatum[];
  /** How values are written (a unit, a percentage), in the interface's language and digits. */
  format?: Intl.NumberFormatOptions;
  /**
   * The most a bar can hold, such as a plan's daily limit: it is the top of every track, and a bar
   * that reaches it is marked. Without it, the top is a round number above the largest value.
   */
  limit?: number;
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
  /** `pending` while new values are on their way: the bars dim and a loading line shows. */
  status?: "idle" | "pending";
  /** What shows when there are no rows: an honest message and a next step, never bars. */
  empty: BarChartEmpty;
  className?: string;
}

/** A round top for the scale: 1, 2 or 5 times a power of ten, at or above the largest value. */
export function niceTop(largest: number): number {
  if (!(largest > 0)) return 0;
  const power = 10 ** Math.floor(Math.log10(largest));
  const step = [1, 2, 5, 10].find((candidate) => largest <= candidate * power) ?? 10;
  return step * power;
}

/** A value above zero always shows a sliver, so it never reads as nothing. */
const MIN_SHARE = 0.03;

function shareOf(value: number, top: number): number {
  if (!(top > 0) || value <= 0) return 0;
  return Math.max(MIN_SHARE, Math.min(1, value / top));
}

export function BarChart({
  title,
  data,
  format,
  limit,
  summary,
  periods,
  period,
  defaultPeriod,
  onPeriodChange,
  periodsLabel,
  variant = "regular",
  status = "idle",
  empty,
  className,
}: BarChartProps) {
  const intl = useIntl();
  const titleId = useId();
  const rows = data.filter((row) => Number.isFinite(row.value) && row.value >= 0);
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
  const largest = rows.reduce((most, row) => Math.max(most, row.value), 0);
  const top = validLimit ?? niceTop(largest);
  const atLimit = (value: number) => validLimit !== undefined && value >= validLimit;
  const anyAtLimit = rows.some((row) => atLimit(row.value));

  // The period: held by the page (`period`) or by the chart.
  const [ownPeriod, setOwnPeriod] = useState(defaultPeriod ?? periods?.[0]?.value);
  const currentPeriod = period ?? ownPeriod;

  // The bar under the pointer or holding focus, whose value the summary line shows in its place.
  const [active, setActive] = useState<string | null>(null);
  const activeRow = rows.find((row) => row.id === active);
  // The bar the keyboard returns to: one tab stop for the whole row of bars.
  const [focusId, setFocusId] = useState<string | null>(null);
  const tabStop = rows.find((row) => row.id === focusId)?.id ?? rows[0]?.id;
  const list = useRef<HTMLOListElement>(null);

  const pending = status === "pending";
  const rtl = useDirection() === "rtl";

  // The polite status line (BarChart.md §Rolling numbers): "Loading" once when new values are on their
  // way, then the settled summary; otherwise the summary once each time it changes. Never per digit,
  // and nothing on first draw.
  const [announcement, setAnnouncement] = useState("");
  const summaryText = summary
    ? intl.formatMessage(
        { id: "barChart.summary" },
        { label: summary.label, value: formatter.format(summary.value) },
      )
    : "";
  const loadingText = intl.formatMessage({ id: "barChart.status.loading" });
  // What the status line last reflected: the summary's words (null before the first draw), and whether
  // values were loading.
  const shownText = useRef<string | null>(null);
  const wasLoading = useRef(false);
  useEffect(() => {
    const loading = status === "pending";
    const settled = wasLoading.current && !loading;
    const changed = shownText.current !== null && shownText.current !== summaryText;
    if (loading && !wasLoading.current) setAnnouncement(loadingText);
    else if (!loading && (settled || changed)) setAnnouncement(summaryText);
    shownText.current = summaryText;
    wasLoading.current = loading;
  }, [summaryText, status, loadingText]);

  const itemText = (row: BarChartDatum) =>
    intl.formatMessage(
      { id: atLimit(row.value) ? "barChart.item.limit" : "barChart.item" },
      { label: row.longLabel ?? row.label, value: formatter.format(row.value) },
    );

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
    setFocusId(target.id);
    list.current?.querySelector<HTMLElement>(`[data-bar-id="${CSS.escape(target.id)}"]`)?.focus();
  };

  const header = (
    <div className="eulen-bar-chart-header">
      <div className="eulen-bar-chart-heading">
        <div id={titleId} className="eulen-bar-chart-title" dir="auto">
          {title}
        </div>
        <div
          className="eulen-bar-chart-summary"
          data-reading={activeRow ? "" : undefined}
          // The summary is announced through the status line below; a bar's own value is read
          // when it takes focus.
          aria-hidden="true"
        >
          {activeRow ? (
            <>
              <span className="eulen-bar-chart-figure">{formatter.format(activeRow.value)}</span>
              <span className="eulen-bar-chart-figure-label" dir="auto">
                {activeRow.longLabel ?? activeRow.label}
              </span>
            </>
          ) : summary ? (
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

  const ticks = top > 0 ? [0, top / 2, top] : [0];

  const plot =
    rows.length === 0 && !pending ? (
      <div className="eulen-bar-chart-empty">
        <p dir="auto">{empty.message}</p>
        {empty.action ? <div className="eulen-bar-chart-empty-action">{empty.action}</div> : null}
      </div>
    ) : (
      <div className="eulen-bar-chart-plot" data-limit={validLimit === undefined ? undefined : ""}>
        {variant === "regular" && rows.length > 0 ? (
          <div className="eulen-bar-chart-axis" aria-hidden="true">
            {ticks.map((tick) => (
              <span
                key={tick}
                className="eulen-bar-chart-tick"
                style={cssVariables({ "--tick": top > 0 ? tick / top : 0 })}
              >
                {tickFormatter.format(tick)}
              </span>
            ))}
          </div>
        ) : null}
        <ol
          ref={list}
          className="eulen-bar-chart-bars"
          aria-labelledby={titleId}
          // A bar that holds keyboard focus keeps showing its value when the pointer leaves.
          onPointerLeave={() => {
            const focused = list.current?.querySelector<HTMLElement>("[data-bar-id]:focus");
            setActive(focused?.dataset["barId"] ?? null);
          }}
        >
          {rows.map((row, index) => {
            const share = shareOf(row.value, top);
            const textId = `${titleId}-${index}`;
            return (
              // A bar is a focus stop so its value can be reached by keyboard (WCAG 2.1.1) and read
              // on focus; it does nothing when activated, so it keeps the list item's role
              // (BarChart.md §Accessibility).
              // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
              <li
                key={row.id}
                className="eulen-bar-chart-column"
                data-bar-id={row.id}
                data-active={active === row.id ? "" : undefined}
                data-at-limit={atLimit(row.value) ? "" : undefined}
                // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                tabIndex={row.id === tabStop ? 0 : -1}
                aria-labelledby={textId}
                onFocus={() => {
                  setActive(row.id);
                  setFocusId(row.id);
                }}
                onBlur={(event) => {
                  if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) {
                    setActive(null);
                  }
                }}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse" || event.pointerType === "pen") {
                    setActive(row.id);
                  }
                }}
                onKeyDown={(event) => moveFocus(event, index)}
              >
                <span id={textId} className="eulen-visually-hidden">
                  {itemText(row)}
                </span>
                {variant === "regular" && validLimit !== undefined ? (
                  <span className="eulen-bar-chart-marker" aria-hidden="true">
                    {atLimit(row.value) ? <TriangleAlert /> : null}
                  </span>
                ) : null}
                <span className="eulen-bar-chart-track" aria-hidden="true">
                  <span
                    className="eulen-bar-chart-bar"
                    style={cssVariables({ "--bar-share": share })}
                  />
                </span>
                {variant === "regular" ? (
                  <span className="eulen-bar-chart-label" aria-hidden="true" dir="auto">
                    {row.label}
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

  const legend =
    // The legend explains the marks, which only the regular chart draws.
    variant === "regular" && validLimit !== undefined && anyAtLimit ? (
      <p className="eulen-bar-chart-legend">
        <TriangleAlert aria-hidden="true" />
        <span dir="auto">
          {intl.formatMessage(
            { id: "barChart.limitReached" },
            { limit: formatter.format(validLimit) },
          )}
        </span>
      </p>
    ) : null;

  const body = (
    <>
      {header}
      {periods && periods.length > 0 && currentPeriod !== undefined ? (
        <TabsPanel
          value={currentPeriod}
          // The bars (or the empty state's action) are the panel's focus stops; with neither, the
          // panel takes focus itself, as the tabs pattern asks.
          tabIndex={rows.length > 0 || (empty.action && !pending) ? -1 : 0}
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
