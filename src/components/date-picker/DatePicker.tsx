import { useDirection } from "@base-ui/react/direction-provider";
import { Popover as BasePopover } from "@base-ui/react/popover";
import { CalendarDays } from "lucide-react";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import { Button } from "../button";
import { FieldMessages, joinIds, ReadOnlyNote } from "../field/Field";
import { Calendar } from "./Calendar";
import {
  clampDay,
  type DateRange,
  dayFromIso,
  firstDayOfWeek,
  instantOf,
  type IsoDate,
  isoFromDay,
  today,
  type Weekday,
} from "./calendar-date";
import "../field/field.css";
import "../menu/menu.css";
import "../select/select.css";
import "./date-picker.css";
import { remToPx } from "../../lib/layout/scale";

/**
 * Date Picker: a field-like button that opens a month in a popover, for one date or a range
 * (docs/design/components/DatePicker.md). Built on Base UI Popover (focus moves into the calendar and
 * back to the button, Escape and a press outside close it), drawn as the Select's trigger on the menu
 * surface. Dates are written in the interface's language, digits and calendar (Gregorian), and a form
 * receives them as ISO 8601 dates.
 */

export const DATE_PICKER_SIZES = ["sm", "md", "lg"] as const;

/** Drawn heights of 2, 2.25 and 3 rem, as the Select; each answers to a 44 px tall hit area. */
export type DatePickerSize = (typeof DATE_PICKER_SIZES)[number];

/**
 * The calendar's margin to the screen's edges, in CSS px, for this much room and this day size: at
 * most `margin` (0.75 rem), giving way first on a narrow screen so the seven days keep their size
 * (date-picker.css, where `--calendar-margin` is the same value, from the same width).
 */
export function calendarMargin(roomWidth: number, daySize: number, margin: number): number {
  const spare = (roomWidth - 7 * daySize - 2) / 2;
  return Math.min(Math.max(spare - margin, 0), margin);
}

/**
 * The room the calendar is placed in: the page's width without a classic scrollbar, which is where
 * the popover keeps it. A ResizeObserver also sees a scrollbar come and go, which fires no resize.
 */
function subscribeToRoom(onChange: () => void): () => void {
  window.addEventListener("resize", onChange);
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(onChange) : null;
  observer?.observe(document.documentElement);
  return () => {
    window.removeEventListener("resize", onChange);
    observer?.disconnect();
  };
}

function currentRoomWidth(): number {
  return document.documentElement.clientWidth;
}

/** The target floor from its token (`--target-min`), the size a day keeps while it fits. */
function targetDaySize(): number {
  const token = Number.parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue("--target-min"),
  );
  // Only a page without the stylesheet (a unit test) lacks the token; 44 px is its value.
  return Number.isFinite(token) && token > 0 ? token : 44;
}

/** Day, short month and year: "Dec 2, 2026" in English, "٢ ديسمبر ٢٠٢٦" in Arabic. */
const DEFAULT_FORMAT: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
};

interface DatePickerCommonProps {
  /** Shown in the button while nothing is chosen; "Choose a date" (or "Choose dates") by default. */
  placeholder?: string;
  /** How the chosen date is written, in the interface's language and digits. */
  format?: Intl.DateTimeFormatOptions;
  /** The earliest day that can be chosen. */
  min?: IsoDate;
  /** The latest day that can be chosen. */
  max?: IsoDate;
  /** Days that cannot be chosen, besides those outside `min` and `max` (weekends, for example). */
  isDateUnavailable?: (date: IsoDate) => boolean;
  /** The week's first day, 0 (Sunday) to 6; the interface locale's (CLDR) by default. */
  weekStartsOn?: Weekday;
  size?: DatePickerSize;
  /** Fills the width of its container. */
  fullWidth?: boolean;
  /** Submits the date (ISO 8601, "2026-12-02"; a range as "2026-12-02/2026-12-09") under this name. */
  name?: string;
  /** Leaves out the way to clear a chosen date; the form reports a missing one (`error`). */
  required?: boolean;
  disabled?: boolean;
  /** Shows the date, which cannot be changed: the calendar does not open. */
  readOnly?: boolean;
  /** A hint under the button, read as its description. */
  description?: ReactNode;
  /** What is wrong and how to fix it, under the button. Marks the field invalid. */
  error?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The id of the button, for a label elsewhere on the page. */
  id?: string;
  className?: string;
}

interface SingleProps {
  mode?: "single";
  value?: IsoDate | null;
  defaultValue?: IsoDate | null;
  onValueChange?: (value: IsoDate | null) => void;
}

interface RangeProps {
  /** A first and a last day: the calendar closes once both are chosen. */
  mode: "range";
  value?: DateRange | null;
  defaultValue?: DateRange | null;
  onValueChange?: (value: DateRange | null) => void;
}

/** A date picker is named by a visible `label` or, where the context labels it, `aria-label`. */
export type DatePickerProps = DatePickerCommonProps &
  (SingleProps | RangeProps) &
  ({ label: string; "aria-label"?: never } | { label?: never; "aria-label": string });

type Selection = { start: number; end: number } | null;

/** A value (single or range) as day numbers; anything that is not a real date reads as nothing. */
function toSelection(value: IsoDate | DateRange | null | undefined): Selection {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    const day = dayFromIso(value);
    return day === null ? null : { start: day, end: day };
  }
  const start = dayFromIso(value.start);
  const end = dayFromIso(value.end);
  return start === null || end === null
    ? null
    : { start: Math.min(start, end), end: Math.max(start, end) };
}

/** A labeled button that opens a calendar, for one date or a range. */
export function DatePicker(props: DatePickerProps) {
  const {
    placeholder,
    format = DEFAULT_FORMAT,
    min,
    max,
    isDateUnavailable,
    weekStartsOn,
    size = "md",
    fullWidth = false,
    name,
    required = false,
    disabled = false,
    readOnly = false,
    description,
    error,
    open,
    defaultOpen = false,
    onOpenChange,
    id,
    className,
    label,
    "aria-label": ariaLabel,
  } = props;
  const range = props.mode === "range";
  const intl = useIntl();
  const reduced = useReducedMotion();
  // The room the calendar is placed in, kept current: its size and margin follow from it.
  const room = useSyncExternalStore(subscribeToRoom, currentRoomWidth, currentRoomWidth);
  const roomStyle: CSSProperties & Record<"--calendar-room", string> = {
    "--calendar-room": `${room}px`,
  };
  const direction = useDirection();
  const descriptionId = useId();
  const errorId = useId();
  const readOnlyId = useId();
  const generatedTriggerId = useId();
  const triggerId = id ?? generatedTriggerId;
  const invalid = error !== undefined && error !== "";
  const focusRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const minDay = min === undefined ? null : dayFromIso(min);
  const maxDay = max === undefined ? null : dayFromIso(max);
  const firstDay = weekStartsOn ?? firstDayOfWeek(intl.locale);

  // The value, held here when the page does not hold it.
  const [own, setOwn] = useState<Selection>(() => toSelection(props.defaultValue));
  const controlled = props.value !== undefined;
  const selection = controlled ? toSelection(props.value) : own;

  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const isOpen = open ?? ownOpen;
  // In a range, the first day while the last is still to be chosen.
  const [pendingStart, setPendingStart] = useState<number | null>(null);
  // It opens on the chosen day, or today, inside the allowed span.
  const startDay = () => clampDay(selection?.start ?? today(), minDay, maxDay);
  // The day holding the calendar's tab stop.
  const [focused, setFocused] = useState<number>(startDay);
  // Each time it opens, however it is opened (a press, `defaultOpen`, the page's `open`), it starts
  // afresh on that day.
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    setPendingStart(null);
    if (isOpen) setFocused(startDay());
  }

  const setOpen = (next: boolean) => {
    if (open === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };

  const commit = (next: Selection) => {
    if (!controlled) setOwn(next);
    if (props.mode === "range") {
      props.onValueChange?.(
        next === null ? null : { start: isoFromDay(next.start), end: isoFromDay(next.end) },
      );
    } else {
      props.onValueChange?.(next === null ? null : isoFromDay(next.start));
    }
  };

  const onChoose = (day: number) => {
    cue("select");
    if (!range) {
      commit({ start: day, end: day });
      setOpen(false);
      return;
    }
    if (pendingStart === null) {
      setPendingStart(day);
      return;
    }
    commit({ start: Math.min(pendingStart, day), end: Math.max(pendingStart, day) });
    setOpen(false);
  };

  // A form's reset button brings back the first value, as it does for native fields, named or not.
  const defaultSelection = useRef(own);
  useEffect(() => {
    const form = triggerRef.current?.form;
    if (!form || controlled) return undefined;
    const onReset = () => setOwn(defaultSelection.current);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [controlled]);

  const formatter = useMemo(
    () => new Intl.DateTimeFormat(intl.locale, { ...format, timeZone: "UTC" }),
    [intl.locale, format],
  );
  const written =
    selection === null
      ? null
      : range
        ? formatter.formatRange(instantOf(selection.start), instantOf(selection.end))
        : formatter.format(instantOf(selection.start));
  const submitted =
    selection === null
      ? ""
      : range
        ? `${isoFromDay(selection.start)}/${isoFromDay(selection.end)}`
        : isoFromDay(selection.start);

  const shown =
    written ??
    placeholder ??
    intl.formatMessage({ id: range ? "datePicker.placeholder.range" : "datePicker.placeholder" });

  const unavailable = (day: number) => isDateUnavailable?.(isoFromDay(day)) === true;

  return (
    <div
      className={["eulen-select", "eulen-date-picker", className].filter(Boolean).join(" ")}
      data-full-width={fullWidth ? "" : undefined}
    >
      {label ? (
        // As on the Select: a press on the label focuses the button without opening the calendar.
        // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the button it focuses is the keyboard path.
        <div
          className="eulen-field-label"
          dir="auto"
          onClick={() => document.getElementById(triggerId)?.focus()}
        >
          {label}
        </div>
      ) : null}
      <BasePopover.Root
        open={isOpen}
        onOpenChange={(next, details) => {
          // A read-only date is shown, not offered: the calendar stays closed.
          if (next && readOnly) {
            details.cancel();
            return;
          }
          // As the Select it looks like (15-sound.md §4): opening sounds like picking, closing is a
          // quiet `close`; a chosen day closes it with its own `select`.
          if (next) cue("select");
          else cue("close", { emphasis: "subtle" });
          setOpen(next);
        }}
      >
        <BasePopover.Trigger
          ref={triggerRef}
          id={triggerId}
          className="eulen-select-trigger eulen-date-picker-trigger"
          disabled={disabled}
          data-variant="outline"
          data-size={size}
          data-full-width={fullWidth ? "" : undefined}
          data-readonly={readOnly ? "" : undefined}
          data-reduced-motion={reduced ? "" : undefined}
          // Named by its label, then the date it holds, as one message, so the separator is the
          // language's. Not through `aria-labelledby`, which crashed Playwright's Firefox in the
          // whole-playground scans (bisected 2026-12-02).
          aria-label={intl.formatMessage(
            { id: "datePicker.trigger" },
            { label: label ?? ariaLabel, value: shown },
          )}
          aria-invalid={invalid || undefined}
          aria-describedby={joinIds(
            description ? descriptionId : undefined,
            invalid && errorId,
            readOnly && readOnlyId,
          )}
        >
          <span className="eulen-select-icon" aria-hidden="true">
            <CalendarDays strokeWidth={2} />
          </span>
          <span
            className="eulen-select-value"
            data-placeholder={written === null ? "" : undefined}
            dir="auto"
          >
            {shown}
          </span>
        </BasePopover.Trigger>
        <BasePopover.Portal>
          <BasePopover.Positioner
            className="eulen-menu-positioner"
            side="bottom"
            align="start"
            sideOffset={remToPx(0.375)}
            collisionPadding={calendarMargin(room, targetDaySize(), remToPx(0.75))}
          >
            <BasePopover.Popup
              className="eulen-menu eulen-date-picker-popup"
              // The CSS sizes the days from the same room the popover is placed in.
              style={roomStyle}
              // The calendar renders at the end of the page: it keeps the language and direction of
              // the field that opened it, which may differ from the page's.
              lang={new Intl.Locale(intl.locale).language}
              dir={direction}
              data-reduced-motion={reduced ? "" : undefined}
              aria-label={intl.formatMessage({
                id: range ? "datePicker.dialog.range" : "datePicker.dialog",
              })}
              initialFocus={focusRef}
            >
              <Calendar
                mode={range ? "range" : "single"}
                selection={selection}
                pendingStart={pendingStart}
                focused={focused}
                onFocusedChange={setFocused}
                onChoose={onChoose}
                min={minDay}
                max={maxDay}
                isUnavailable={unavailable}
                firstDay={firstDay}
                focusRef={focusRef}
              />
              {range || (selection !== null && !required) ? (
                <div className="eulen-date-picker-footer">
                  {range ? (
                    <p className="eulen-date-picker-hint" aria-live="polite">
                      {intl.formatMessage({
                        id:
                          pendingStart === null
                            ? "datePicker.range.chooseStart"
                            : "datePicker.range.chooseEnd",
                      })}
                    </p>
                  ) : null}
                  {selection !== null && !required ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        commit(null);
                        setOpen(false);
                      }}
                    >
                      {intl.formatMessage({ id: "datePicker.clear" })}
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </BasePopover.Popup>
          </BasePopover.Positioner>
        </BasePopover.Portal>
      </BasePopover.Root>
      {name === undefined ? null : (
        <input type="hidden" name={name} value={submitted} disabled={disabled} />
      )}
      {readOnly ? <ReadOnlyNote id={readOnlyId} /> : null}
      <FieldMessages
        description={description}
        descriptionId={descriptionId}
        error={error}
        errorId={errorId}
      />
    </div>
  );
}
