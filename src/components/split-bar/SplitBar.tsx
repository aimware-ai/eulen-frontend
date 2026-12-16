import { useDirection } from "@base-ui/react/direction-provider";
import { CircleAlert } from "lucide-react";
import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { cssVariables } from "../../lib/layout/css-variables";
import { cue, soundInput } from "../../lib/sound/sound";
import { Button } from "../button";
import { RollingNumber } from "../rolling-number";
import { Spinner } from "../spinner/Spinner";
import {
  endsOf,
  fitOf,
  LABEL_GAP_REM,
  LABEL_PAD_END_REM,
  LABEL_PAD_START_REM,
  PARTING_GAP_PX,
  needOf,
  partsOf,
  seriesOf,
  sharesOf,
  SMALLEST_SHARE,
  type SplitBarSegment,
  widthsOf,
} from "./split";
import "./split-bar.css";

/**
 * Split Bar: one bar that is always the whole, split into its parts (docs/design/components/SplitBar.md).
 * Point at a part, or arrow onto it, and the readout above the bar gives its name, share, value and the
 * total; the legend turns parts off and on, and the rest stretch to fill the bar. Drawn by the client
 * from props alone in the chart tokens (06-color.md §5, D30): it knows nothing of where its numbers
 * come from.
 */

export type { SplitBarFit, SplitBarSegment, SplitBarSeries } from "./split";

/** Words a page gives for a state, and the next step (the Bar Chart's shape, without sharing it). */
export interface SplitBarMessage {
  /** Says plainly what happened, and why if known. */
  message: string;
  /** The next step, usually a Button. */
  action?: ReactNode;
}

export type SplitBarStatus = "idle" | "pending" | "error";

export interface SplitBarProps {
  /** Names the bar, visibly and for assistive technology. */
  title: string;
  /** A line of context under the title. */
  description?: string;
  /** The parts of the whole, in drawing order from the reading start (the right in Arabic). */
  segments: readonly SplitBarSegment[];
  /** How values are written (a unit, a currency), in the interface's language and digits. */
  format?: Intl.NumberFormatOptions;
  /**
   * Writes a value with its unit for units `Intl` does not name, through the page's own plural message
   * ("2,776 tickets"). Without it, values follow `format`.
   */
  formatQuantity?: (value: number) => string;
  /** What the readout's figure is while no part is highlighted. "Total" by default. */
  totalLabel?: string;
  /** Ids of the parts turned off, when the page holds them; pass with `onHiddenChange`. */
  hidden?: readonly string[];
  /** Ids turned off at first, when the bar holds them. None by default. */
  defaultHidden?: readonly string[];
  /** Called with the ids turned off after the legend turns a part off or on. */
  onHiddenChange?: (hidden: string[]) => void;
  /** The legend under the bar, which lists every part and turns it off or on. Default true. */
  legend?: boolean;
  /**
   * `pending` while new values are on their way: the bar dims and the readout says so. `error` when
   * they could not load: the `error` message and its next step take the bar's place.
   */
  status?: SplitBarStatus;
  /** What shows when no part is above zero: an honest message and a next step, never a bar. */
  empty: SplitBarMessage;
  /** What shows with `status="error"`. A general sentence by default. */
  error?: SplitBarMessage;
  className?: string;
}

/** The legend lists this many parts, then offers the rest behind one button. */
export const LEGEND_LIMIT = 8;

const isMousePointer = (event: PointerEvent) =>
  event.pointerType === "mouse" || event.pointerType === "pen";

/** The number alone, without a unit: the readout's rolling figure. */
function bareOptions(format: Intl.NumberFormatOptions | undefined): Intl.NumberFormatOptions {
  if (format?.style !== "unit") return format ?? {};
  const { unit: _unit, unitDisplay: _display, style: _style, ...rest } = format;
  return rest;
}

/** The measured widths of each part's name and share, in CSS px. */
type LabelWidths = Record<string, { name: number; share: number }>;

export function SplitBar({
  title,
  description,
  segments,
  format,
  formatQuantity,
  totalLabel,
  hidden: hiddenProp,
  defaultHidden,
  onHiddenChange,
  legend: showLegend = true,
  status = "idle",
  empty,
  error,
  className,
}: SplitBarProps) {
  const intl = useIntl();
  const titleId = useId();
  const summaryId = useId();
  const rtl = useDirection() === "rtl";
  const pending = status === "pending";

  const numbers = new Intl.NumberFormat(intl.locale, bareOptions(format));
  const fullFormatter = new Intl.NumberFormat(intl.locale, format);
  const percent = new Intl.NumberFormat(intl.locale, {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const quantity = (value: number) =>
    formatQuantity ? formatQuantity(value) : fullFormatter.format(value);
  const shareText = (share: number) =>
    share > 0 && share < SMALLEST_SHARE
      ? intl.formatMessage(
          { id: "splitBar.share.under" },
          { share: percent.format(SMALLEST_SHARE) },
        )
      : percent.format(share);

  // What is turned off: held by the page (`hidden`) or by the bar.
  const [ownHidden, setOwnHidden] = useState<readonly string[]>(defaultHidden ?? []);
  const hiddenIds = new Set(hiddenProp ?? ownHidden);

  // The parts, in the page's order, with their series, whether they are drawn, and their shares.
  const parts = partsOf(segments).map((segment, index) => ({
    segment,
    ...seriesOf(segment, index),
    off: hiddenIds.has(segment.id),
  }));
  const shown = parts.map((part) => (part.off ? 0 : part.segment.value));
  const total = shown.reduce((sum, value) => sum + value, 0);
  const shares = sharesOf(shown);
  const anyAboveZero = parts.some((part) => part.segment.value > 0);
  const allOff = anyAboveZero && total === 0;
  const barShown = anyAboveZero && status !== "error";

  // The part pointed at or focused, in the bar or the legend: the readout reads it, it widens.
  const [active, setActive] = useState<string | null>(null);
  const activeIndex = parts.findIndex((part) => part.segment.id === active);
  const activePart = activeIndex >= 0 && (shares[activeIndex] ?? 0) > 0 ? parts[activeIndex] : null;

  // The part the keyboard returns to: one tab stop for the bar.
  const [focusId, setFocusId] = useState<string | null>(null);
  const drawnIds = parts.filter((_, index) => (shares[index] ?? 0) > 0).map((p) => p.segment.id);
  const tabStop = drawnIds.find((id) => id === focusId) ?? drawnIds[0];

  // The bar's width and each part's words, measured so the words show only where they fit.
  const barRef = useRef<HTMLOListElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [barPx, setBarPx] = useState(0);
  const [labelWidths, setLabelWidths] = useState<LabelWidths>({});
  // Read after every render, which is cheap and changes state only when a width really moved; and
  // again when the bar is resized or the fonts arrive, which no render follows.
  const remeasure = useRef<() => void>(() => undefined);
  useLayoutEffect(() => {
    remeasure.current = () => {
      const bar = barRef.current;
      const measure = measureRef.current;
      if (!bar || !measure) return;
      const width = bar.getBoundingClientRect().width;
      setBarPx((before) => (Math.abs(width - before) < 0.5 ? before : width));
      const next = widthsIn(measure);
      setLabelWidths((before) => (sameWidths(before, next) ? before : next));
    };
    remeasure.current();
  });
  useEffect(() => {
    const bar = barRef.current;
    if (!barShown || !bar) return undefined;
    let live = true;
    void document.fonts?.ready.then(() => {
      if (live) remeasure.current();
    });
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => remeasure.current());
    observer?.observe(bar);
    return () => {
      live = false;
      observer?.disconnect();
    };
  }, [barShown]);

  const activeNeed = activePart
    ? needOf(
        labelWidths[activePart.segment.id]?.name ?? 0,
        labelWidths[activePart.segment.id]?.share ?? 0,
      ).full
    : 0;
  const widths = widthsOf(shares, {
    barPx,
    active: activePart ? activeIndex : null,
    activeNeedPx: activeNeed,
  });
  const ends = endsOf(widths);

  // After the first draw, a part that joins grows in from nothing (split-bar.css); on the first draw
  // nothing moves.
  const rootRef = useRef<HTMLElement>(null);
  useEffect(() => {
    rootRef.current?.setAttribute("data-live", "");
  }, []);

  // The legend: every part, or the first few and a button for the rest (a part turned off always shows,
  // so it can be turned back on).
  const [legendOpen, setLegendOpen] = useState(false);
  const overflowing = parts.length > LEGEND_LIMIT;
  const legendParts =
    overflowing && !legendOpen
      ? parts.filter((part, index) => index < LEGEND_LIMIT - 1 || part.off)
      : parts;
  const moreCount = parts.length - legendParts.length;

  // The polite status line: "Loading" once when values are on their way, the total once they settle,
  // and the outcome of turning a part off or on. Nothing on first draw.
  const [announcement, setAnnouncement] = useState("");
  const summaryLabel = totalLabel ?? intl.formatMessage({ id: "splitBar.total" });
  const summaryText = intl.formatMessage(
    { id: "splitBar.summary" },
    { label: summaryLabel, total: quantity(total) },
  );
  const loadingText = intl.formatMessage({ id: "splitBar.status.loading" });
  const wasPending = useRef(false);
  useEffect(() => {
    if (pending && !wasPending.current) setAnnouncement(loadingText);
    else if (!pending && wasPending.current && status === "idle") setAnnouncement(summaryText);
    wasPending.current = pending;
  }, [pending, status, loadingText, summaryText]);

  // The total that a legend press last produced: that change is heard as the press's toggle, so the
  // rolling figure stays silent for it (15-sound.md §5, one cue per moment).
  const [toggledTotal, setToggledTotal] = useState<number | null>(null);

  const setHidden = (next: string[]) => {
    if (hiddenProp === undefined) setOwnHidden(next);
    onHiddenChange?.(next);
  };

  const toggle = (id: string, label: string, event: MouseEvent) => {
    const turningOff = !hiddenIds.has(id);
    const next = turningOff ? [...hiddenIds, id] : [...hiddenIds].filter((other) => other !== id);
    const nextTotal = parts.reduce(
      (sum, part) => (next.includes(part.segment.id) ? sum : sum + part.segment.value),
      0,
    );
    cue("toggle", {
      input: soundInput(event),
      emphasis: "subtle",
      direction: turningOff ? "back" : "forward",
    });
    setToggledTotal(nextTotal);
    setHidden(next);
    const nextSummary = intl.formatMessage(
      { id: "splitBar.summary" },
      { label: summaryLabel, total: quantity(nextTotal) },
    );
    setAnnouncement(
      nextTotal === 0 && anyAboveZero
        ? intl.formatMessage({ id: "splitBar.announce.allHidden" }, { label })
        : intl.formatMessage(
            { id: turningOff ? "splitBar.announce.hidden" : "splitBar.announce.shown" },
            { label, summary: nextSummary },
          ),
    );
  };

  const showAll = () => {
    cue("toggle", { emphasis: "subtle", direction: "forward" });
    const nextTotal = parts.reduce((sum, part) => sum + part.segment.value, 0);
    setToggledTotal(nextTotal);
    setHidden([]);
    setAnnouncement(
      intl.formatMessage(
        { id: "splitBar.announce.allShown" },
        {
          summary: intl.formatMessage(
            { id: "splitBar.summary" },
            { label: summaryLabel, total: quantity(nextTotal) },
          ),
        },
      ),
    );
  };

  const itemText = (index: number) => {
    const part = parts[index];
    if (!part) return "";
    return intl.formatMessage(
      { id: "splitBar.item" },
      {
        label: part.segment.label,
        share: shareText(shares[index] ?? 0),
        value: quantity(part.segment.value),
        total: quantity(total),
      },
    );
  };

  const moveFocus = (event: KeyboardEvent<HTMLLIElement>, id: string) => {
    const at = drawnIds.indexOf(id);
    const forward: Record<string, number> = {
      ArrowRight: rtl ? -1 : 1,
      ArrowLeft: rtl ? 1 : -1,
      ArrowDown: 1,
      ArrowUp: -1,
    };
    let next: number | undefined;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = drawnIds.length - 1;
    else if (event.key in forward) next = at + (forward[event.key] ?? 0);
    if (next === undefined) return;
    event.preventDefault();
    const target = drawnIds[Math.max(0, Math.min(drawnIds.length - 1, next))];
    if (target === undefined) return;
    setFocusId(target);
    barRef.current
      ?.querySelector<HTMLElement>(`[data-segment-id="${CSS.escape(target)}"]`)
      ?.focus();
  };

  // Pointer and focus leave: the highlight stays with whatever still holds focus inside the bar.
  const settleActive = () => {
    const focused = rootRef.current?.querySelector<HTMLElement>(
      "[data-segment-id]:focus, [data-legend-id]:focus",
    );
    setActive(focused?.dataset["segmentId"] ?? focused?.dataset["legendId"] ?? null);
  };
  const blurWithin = (event: FocusEvent) => {
    if (!rootRef.current?.contains(event.relatedTarget)) setActive(null);
  };

  const errorMessage = error ?? {
    message: intl.formatMessage({ id: "splitBar.error" }),
  };

  // ---------- The readout: the total, or the part highlighted ----------

  const readout = pending ? (
    <span className="eulen-split-bar-loading" aria-hidden="true">
      <Spinner />
      <span>{loadingText}</span>
    </span>
  ) : status === "error" || total === 0 ? null : activePart ? (
    <span className="eulen-split-bar-readout" data-reading="">
      <span
        className="eulen-split-bar-swatch"
        data-round={activePart.round}
        style={cssVariables({ "--part-color": `var(--color-chart-series-${activePart.slot})` })}
      />
      <span className="eulen-split-bar-readout-label" dir="auto">
        {activePart.segment.label}
      </span>
      <span className="eulen-split-bar-figure">{shareText(shares[activeIndex] ?? 0)}</span>
      <span className="eulen-split-bar-readout-label" dir="auto">
        {intl.formatMessage(
          { id: "splitBar.readout.of" },
          { value: quantity(activePart.segment.value), total: quantity(total) },
        )}
      </span>
    </span>
  ) : (
    <span className="eulen-split-bar-readout">
      <span className="eulen-split-bar-readout-label" dir="auto">
        {summaryLabel}
      </span>
      <RollingNumber
        className="eulen-split-bar-figure"
        value={total}
        formatter={numbers}
        silent={toggledTotal === total}
      />
    </span>
  );

  // ---------- The bar ----------

  const bar = (
    <div className="eulen-split-bar-plot">
      <span id={summaryId} className="eulen-visually-hidden">
        {summaryText}
      </span>
      <ol
        ref={barRef}
        className="eulen-split-bar-bar"
        aria-labelledby={titleId}
        aria-describedby={summaryId}
        onPointerLeave={settleActive}
      >
        {parts.map((part, index) => {
          const width = widths[index] ?? 0;
          const drawn = (shares[index] ?? 0) > 0;
          const measured = labelWidths[part.segment.id];
          const fit =
            drawn && measured ? fitOf(width * barPx, measured.name, measured.share) : "none";
          const isActive = activePart?.segment.id === part.segment.id;
          return (
            // A part is a focus stop so its numbers can be reached by keyboard (WCAG 2.1.1) and read on
            // focus; it does nothing when activated, so it keeps the list item's role, as the Bar
            // Chart's bars (SplitBar.md §Accessibility). A part turned off or at zero is drawn closed
            // and left out of the list.
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
            <li
              key={part.segment.id}
              className="eulen-split-bar-segment"
              data-segment-id={part.segment.id}
              data-active={isActive ? "" : undefined}
              data-round={part.round}
              data-to-end={drawn && (ends[index] ?? 0) >= 1 - 1e-9 ? "" : undefined}
              data-fit={fit}
              aria-hidden={drawn ? undefined : true}
              // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
              tabIndex={drawn ? (part.segment.id === tabStop ? 0 : -1) : undefined}
              aria-label={drawn ? itemText(index) : undefined}
              style={cssVariables({
                "--part-color": `var(--color-chart-series-${part.slot})`,
                "--start": (ends[index] ?? 0) - width,
                "--end": ends[index] ?? 0,
                "--width": width,
                "--layer": parts.length - index,
              })}
              onFocus={() => {
                setActive(part.segment.id);
                setFocusId(part.segment.id);
              }}
              onBlur={blurWithin}
              onPointerEnter={(event) => {
                if (isMousePointer(event) && drawn) setActive(part.segment.id);
              }}
              onKeyDown={(event) => moveFocus(event, part.segment.id)}
            >
              <span className="eulen-split-bar-words" aria-hidden="true">
                <span className="eulen-split-bar-name" dir="auto">
                  {part.segment.label}
                </span>
                <span className="eulen-split-bar-share">{shareText(shares[index] ?? 0)}</span>
              </span>
            </li>
          );
        })}
      </ol>
      {allOff ? (
        <div className="eulen-split-bar-all-off">
          <span dir="auto">{intl.formatMessage({ id: "splitBar.allHidden" })}</span>
          <Button variant="secondary" size="xs" onClick={showAll}>
            {intl.formatMessage({ id: "splitBar.showAll" })}
          </Button>
        </div>
      ) : null}
      {/* Each part's words, laid out unseen so the bar knows what fits. */}
      <div ref={measureRef} className="eulen-split-bar-measure" aria-hidden="true">
        {parts.map((part, index) => (
          <span key={part.segment.id} data-measure-id={part.segment.id}>
            <span data-measure-name="" className="eulen-split-bar-name">
              {part.segment.label}
            </span>
            <span data-measure-share="" className="eulen-split-bar-share">
              {shareText(shares[index] ?? 0)}
            </span>
          </span>
        ))}
      </div>
    </div>
  );

  // ---------- The legend ----------

  const legend =
    showLegend && parts.length > 0 ? (
      <div className="eulen-split-bar-legend">
        <ul
          className="eulen-split-bar-legend-list"
          aria-label={intl.formatMessage({ id: "splitBar.legend" }, { title })}
          onPointerLeave={settleActive}
        >
          {legendParts.map((part) => {
            const index = parts.indexOf(part);
            return (
              <li key={part.segment.id}>
                <button
                  type="button"
                  className="eulen-split-bar-legend-item"
                  data-legend-id={part.segment.id}
                  data-active={activePart?.segment.id === part.segment.id ? "" : undefined}
                  data-round={part.round}
                  aria-pressed={!part.off}
                  style={cssVariables({
                    "--part-color": `var(--color-chart-series-${part.slot})`,
                  })}
                  onClick={(event) => toggle(part.segment.id, part.segment.label, event)}
                  onPointerEnter={(event) => {
                    if (isMousePointer(event)) setActive(part.segment.id);
                  }}
                  onFocus={() => setActive(part.segment.id)}
                  onBlur={blurWithin}
                >
                  <span className="eulen-split-bar-swatch" aria-hidden="true" />
                  <span className="eulen-split-bar-legend-label" dir="auto">
                    {part.segment.label}
                  </span>
                  <span className="eulen-split-bar-legend-share">
                    {part.off
                      ? intl.formatMessage({ id: "splitBar.legend.off" })
                      : shareText(shares[index] ?? 0)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {overflowing ? (
          <button
            type="button"
            className="eulen-split-bar-legend-more"
            aria-expanded={legendOpen}
            onClick={(event) => {
              cue(legendOpen ? "close" : "open", { input: soundInput(event), emphasis: "subtle" });
              setLegendOpen((open) => !open);
            }}
          >
            {legendOpen
              ? intl.formatMessage({ id: "splitBar.legend.fewer" })
              : intl.formatMessage({ id: "splitBar.legend.more" }, { count: moreCount })}
          </button>
        ) : null}
      </div>
    ) : null;

  // ---------- The body, by state ----------

  const body =
    status === "error" ? (
      <StateMessage content={errorMessage} kind="error" />
    ) : !anyAboveZero && !pending ? (
      <StateMessage content={empty} kind="empty" />
    ) : !anyAboveZero ? (
      <div className="eulen-split-bar-first-load" aria-hidden="true" />
    ) : (
      <>
        {bar}
        {legend}
      </>
    );

  return (
    <>
      <figure
        ref={rootRef}
        className={["eulen-split-bar", className].filter(Boolean).join(" ")}
        aria-labelledby={titleId}
        aria-busy={pending || undefined}
        data-status={status}
        data-all-off={allOff ? "" : undefined}
        style={cssVariables({
          "--label-pad-start": `${LABEL_PAD_START_REM}rem`,
          "--label-gap": `${LABEL_GAP_REM}rem`,
          "--label-pad-end": `calc(${LABEL_PAD_END_REM}rem + ${PARTING_GAP_PX}px)`,
        })}
      >
        <div className="eulen-split-bar-header">
          <div className="eulen-split-bar-heading">
            <div id={titleId} className="eulen-split-bar-title" dir="auto">
              {title}
            </div>
            {description ? (
              <p className="eulen-split-bar-description" dir="auto">
                {description}
              </p>
            ) : null}
          </div>
          {/* The readout is said by each part's name and the summary; it is drawn for the eye. */}
          <div className="eulen-split-bar-readout-slot" aria-hidden="true">
            {readout}
          </div>
        </div>
        {body}
      </figure>
      {/* Outside the figure, whose aria-busy could hold back what it says. */}
      <output className="eulen-visually-hidden">{announcement}</output>
    </>
  );
}

/** A state's words and next step, in the bar's place. */
function StateMessage({ content, kind }: { content: SplitBarMessage; kind: "empty" | "error" }) {
  return (
    <div className="eulen-split-bar-message" data-kind={kind}>
      <p dir="auto">
        {kind === "error" ? <CircleAlert aria-hidden="true" /> : null}
        <span>{content.message}</span>
      </p>
      {content.action ? (
        <div className="eulen-split-bar-message-action">{content.action}</div>
      ) : null}
    </div>
  );
}

/** The width in CSS px of each part's name and share, as laid out unseen. */
function widthsIn(measure: HTMLElement): LabelWidths {
  const widths: LabelWidths = {};
  for (const row of measure.querySelectorAll<HTMLElement>("[data-measure-id]")) {
    widths[row.dataset["measureId"] ?? ""] = {
      name: row.querySelector("[data-measure-name]")?.getBoundingClientRect().width ?? 0,
      share: row.querySelector("[data-measure-share]")?.getBoundingClientRect().width ?? 0,
    };
  }
  return widths;
}

function sameWidths(a: LabelWidths, b: LabelWidths): boolean {
  const keys = Object.keys(b);
  if (keys.length !== Object.keys(a).length) return false;
  return keys.every(
    (key) =>
      Math.abs((a[key]?.name ?? -1) - (b[key]?.name ?? 0)) < 0.5 &&
      Math.abs((a[key]?.share ?? -1) - (b[key]?.share ?? 0)) < 0.5,
  );
}
