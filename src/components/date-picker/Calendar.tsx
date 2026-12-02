import { useDirection } from "@base-ui/react/direction-provider";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { type KeyboardEvent, type RefObject, useId, useMemo, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { cue } from "../../lib/sound/sound";
import { IconButton } from "../button";
import {
  addMonths,
  clampDay,
  instantOf,
  monthGrid,
  monthStartOf,
  partsOf,
  today,
  type Weekday,
  weekStartOf,
} from "./calendar-date";

/**
 * One month as a grid of days (the WAI-ARIA date picker dialog pattern), inside the Date Picker's
 * popover: the month and year between the previous and next buttons, the weekdays, and six weeks of
 * days, one tab stop that the arrow keys move.
 */

export interface CalendarProps {
  mode: "single" | "range";
  /** The chosen day (single), or the first and last day of a chosen range. */
  selection: { start: number; end: number } | null;
  /** In a range, the first day while the last is still to be chosen. */
  pendingStart: number | null;
  /** The day that holds the grid's one tab stop; its month is the month shown. */
  focused: number;
  onFocusedChange: (day: number) => void;
  onChoose: (day: number) => void;
  min: number | null;
  max: number | null;
  /** A day that cannot be chosen, besides those outside `min` and `max`. */
  isUnavailable: (day: number) => boolean;
  firstDay: Weekday;
  /** Receives the button of the focused day, for the popover's first focus. */
  focusRef: RefObject<HTMLButtonElement | null>;
}

const UTC = { timeZone: "UTC" } as const;

export function Calendar({
  mode,
  selection,
  pendingStart,
  focused,
  onFocusedChange,
  onChoose,
  min,
  max,
  isUnavailable,
  firstDay,
  focusRef,
}: CalendarProps) {
  const intl = useIntl();
  const rtl = useDirection() === "rtl";
  const titleId = useId();
  const now = today();
  const monthStart = monthStartOf(focused);
  const weeks = useMemo(() => monthGrid(monthStart, firstDay), [monthStart, firstDay]);
  // A day under the pointer while the range's last day is being chosen, for the preview band.
  const [hovered, setHovered] = useState<number | null>(null);
  // Which way the month last moved, so the new month slides in from that side.
  const [moved, setMoved] = useState<"forward" | "back" | null>(null);
  // Set when the keyboard moves the tab stop, so focus follows it to the day's button once rendered.
  const follow = useRef(false);
  const holdTabStop = (button: HTMLButtonElement | null) => {
    focusRef.current = button;
    if (button && follow.current) {
      follow.current = false;
      button.focus();
    }
  };

  const formats = useMemo(
    () => ({
      title: new Intl.DateTimeFormat(intl.locale, { ...UTC, month: "long", year: "numeric" }),
      weekday: new Intl.DateTimeFormat(intl.locale, { ...UTC, weekday: "narrow" }),
      weekdayName: new Intl.DateTimeFormat(intl.locale, { ...UTC, weekday: "long" }),
      day: new Intl.DateTimeFormat(intl.locale, { ...UTC, day: "numeric" }),
      full: new Intl.DateTimeFormat(intl.locale, { ...UTC, dateStyle: "full" }),
    }),
    [intl.locale],
  );

  const outOfSpan = (day: number) => (min !== null && day < min) || (max !== null && day > max);
  const unavailable = (day: number) => outOfSpan(day) || isUnavailable(day);

  const firstShown = monthStart;
  const lastShown = addMonths(monthStart, 1) - 1;
  const canGoBack = min === null || firstShown > min;
  const canGoForward = max === null || lastShown < max;

  /** Moves the tab stop; a move into another month slides that month in from its side. */
  const moveTo = (day: number, byKeyboard: boolean) => {
    const next = clampDay(day, min, max);
    // At the end of the span nothing moves, and nothing is left waiting to take focus later.
    if (next === focused) return;
    if (monthStartOf(next) !== monthStart) setMoved(next > focused ? "forward" : "back");
    follow.current = byKeyboard;
    onFocusedChange(next);
  };

  const step = (months: number) => {
    cue("navigate", { emphasis: "subtle", direction: months > 0 ? "forward" : "back" });
    moveTo(addMonths(focused, months), false);
  };

  const onDayKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    // Left and right follow the reading direction: in Arabic, left is the next day.
    const ahead = rtl ? -1 : 1;
    const moves: Record<string, () => number> = {
      ArrowRight: () => focused + ahead,
      ArrowLeft: () => focused - ahead,
      ArrowDown: () => focused + 7,
      ArrowUp: () => focused - 7,
      Home: () => weekStartOf(focused, firstDay),
      End: () => weekStartOf(focused, firstDay) + 6,
      PageUp: () => addMonths(focused, event.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focused, event.shiftKey ? 12 : 1),
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    if (event.key === "PageUp" || event.key === "PageDown") {
      cue("navigate", {
        emphasis: "subtle",
        direction: event.key === "PageDown" ? "forward" : "back",
      });
    }
    moveTo(move(), true);
  };

  // The range drawn: the chosen one, or the one being chosen, to the day under the pointer or focus.
  const previewEnd = pendingStart === null ? null : (hovered ?? focused);
  const band =
    pendingStart !== null && previewEnd !== null
      ? { start: Math.min(pendingStart, previewEnd), end: Math.max(pendingStart, previewEnd) }
      : mode === "range"
        ? selection
        : null;

  return (
    <div className="eulen-calendar">
      <div className="eulen-calendar-header">
        <IconButton
          variant="ghost"
          size="sm"
          label={intl.formatMessage({ id: "datePicker.previousMonth" })}
          disabled={!canGoBack}
          // Reaching the first month disables it under the student's focus: focus stays on it.
          focusableWhenDisabled
          onClick={(event) => {
            // Moving between months sounds `navigate`, not the button's press (15-sound.md §4).
            event.preventDefault();
            step(-1);
          }}
        >
          {/* Back points to the reading start, and mirrors in Arabic with every directional icon. */}
          <ChevronLeft className="eulen-icon-directional" />
        </IconButton>
        {/* The live region stays; only the words inside it are replaced, so each month is announced. */}
        <div id={titleId} className="eulen-calendar-title" aria-live="polite">
          <span
            key={monthStart}
            className="eulen-calendar-title-text"
            data-moved={moved ?? undefined}
          >
            {formats.title.format(instantOf(monthStart))}
          </span>
        </div>
        <IconButton
          variant="ghost"
          size="sm"
          label={intl.formatMessage({ id: "datePicker.nextMonth" })}
          disabled={!canGoForward}
          focusableWhenDisabled
          onClick={(event) => {
            event.preventDefault();
            step(1);
          }}
        >
          <ChevronRight className="eulen-icon-directional" />
        </IconButton>
      </div>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- the WAI-ARIA date grid: a table of days that the arrow keys move through. */}
      <table className="eulen-calendar-grid" role="grid" aria-labelledby={titleId}>
        <thead>
          <tr>
            {weeks[0]?.map((day) => (
              <th
                key={partsOf(day).weekday}
                scope="col"
                abbr={formats.weekdayName.format(instantOf(day))}
              >
                <span aria-hidden="true">{formats.weekday.format(instantOf(day))}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody key={monthStart} data-moved={moved ?? undefined}>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((day) => {
                const chosen =
                  mode === "single"
                    ? selection?.start === day
                    : pendingStart === day ||
                      (pendingStart === null &&
                        (selection?.start === day || selection?.end === day));
                const inBand = band !== null && day >= band.start && day <= band.end;
                // Every day of a chosen range is selected; while choosing, the first day is.
                const selected =
                  mode === "single" || pendingStart !== null
                    ? chosen
                    : selection !== null && day >= selection.start && day <= selection.end;
                const isFocused = day === focused;
                const off = unavailable(day);
                return (
                  <td
                    key={day}
                    aria-selected={selected || undefined}
                    className="eulen-calendar-cell"
                    data-band={inBand ? "" : undefined}
                    data-band-start={inBand && day === band.start ? "" : undefined}
                    data-band-end={inBand && day === band.end ? "" : undefined}
                  >
                    <button
                      ref={isFocused ? holdTabStop : undefined}
                      type="button"
                      className="eulen-calendar-day"
                      tabIndex={isFocused ? 0 : -1}
                      aria-label={formats.full.format(instantOf(day))}
                      aria-current={day === now ? "date" : undefined}
                      aria-disabled={off || undefined}
                      data-selected={chosen ? "" : undefined}
                      data-outside={monthStartOf(day) === monthStart ? undefined : ""}
                      data-today={day === now ? "" : undefined}
                      data-unavailable={off ? "" : undefined}
                      onKeyDown={onDayKeyDown}
                      onPointerEnter={() => {
                        if (pendingStart !== null) setHovered(day);
                      }}
                      onPointerLeave={() => setHovered(null)}
                      onClick={() => {
                        if (off) return;
                        if (monthStartOf(day) !== monthStart) {
                          setMoved(day > focused ? "forward" : "back");
                          // The new month replaces the pressed button: focus follows to its day.
                          follow.current = true;
                        }
                        onFocusedChange(day);
                        onChoose(day);
                      }}
                    >
                      {formats.day.format(instantOf(day))}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
