import { useDirection } from "@base-ui/react/direction-provider";
import { Popover as BasePopover } from "@base-ui/react/popover";
import { Clock } from "lucide-react";
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import { FieldMessages, joinIds, ReadOnlyNote } from "../field/Field";
import { ItemHighlight } from "../highlight/ItemHighlight";
import {
  type Choice,
  clockFace,
  minuteChoices,
  minutesOf,
  type TimeOfDay,
  timeOf,
} from "./time-of-day";
import "../field/field.css";
import "../menu/menu.css";
import "../select/select.css";
import "./time-picker.css";
import { remToPx } from "../../lib/layout/scale";

/**
 * Time Picker: a field-like button that opens a short column for each part of a time (the hour, the
 * minute and, where the interface's clock has them, AM and PM) on the menu surface, for one time of
 * day (docs/design/components/TimePicker.md). Built on Base UI Popover, as the Date Picker beside it is
 * (focus moves in and back to the button, Escape and a press outside close it). A choice in a column
 * applies at once; times are written in the interface's language and digits, and a form receives them
 * as "HH:MM".
 */

interface TimePickerCommonProps {
  value?: TimeOfDay | null;
  defaultValue?: TimeOfDay | null;
  onValueChange?: (value: TimeOfDay) => void;
  /** Shown in the button while nothing is chosen; "Choose a time" by default. */
  placeholder?: string;
  /** Submits the time ("18:30") under this name. */
  name?: string;
  disabled?: boolean;
  /** Shows the time, which cannot be changed: the columns do not open. */
  readOnly?: boolean;
  /** A hint under the button, read as its description. */
  description?: ReactNode;
  /** What is wrong and how to fix it, under the button. Marks the field invalid. */
  error?: string;
  /** The id of the button, for a label elsewhere on the page. */
  id?: string;
  className?: string;
}

/** A time picker is named by a visible `label` or, where the context labels it, `aria-label`. */
export type TimePickerProps = TimePickerCommonProps &
  ({ label: string; "aria-label"?: never } | { label?: never; "aria-label": string });

/** The parts of a time, each a column. */
type Unit = "hour" | "minute" | "period";

interface Column {
  unit: Unit;
  choices: readonly Choice[];
  /** The value chosen in this column, or `null` while no time is chosen. */
  selected: number | null;
}

const OPTIONS = ".eulen-time-option";

/** The time after choosing `value` in the `unit` column of `time` (midnight while none is chosen). */
function withChoice(time: number | null, unit: Unit, value: number, twelve: boolean): number {
  const base = time ?? 0;
  let hour = Math.floor(base / 60);
  let minute = base % 60;
  if (unit === "minute") minute = value;
  else if (unit === "period") hour = (hour % 12) + value * 12;
  else hour = twelve ? value + (hour >= 12 ? 12 : 0) : value;
  return hour * 60 + minute;
}

/** A labeled button that opens the hour, minute and AM or PM columns, for one time of day. */
export function TimePicker(props: TimePickerProps) {
  const {
    placeholder,
    name,
    disabled = false,
    readOnly = false,
    description,
    error,
    id,
    className,
    label,
    "aria-label": ariaLabel,
  } = props;
  const intl = useIntl();
  const reduced = useReducedMotion();
  const direction = useDirection();
  const descriptionId = useId();
  const errorId = useId();
  const readOnlyId = useId();
  const readoutId = useId();
  const generatedTriggerId = useId();
  const triggerId = id ?? generatedTriggerId;
  const invalid = error !== undefined && error !== "";
  const triggerRef = useRef<HTMLButtonElement>(null);
  const focusRef = useRef<HTMLDivElement>(null);
  // The popup, once Base UI has drawn it (a render after it opens), and `null` while it is closed.
  const [popup, setPopup] = useState<HTMLDivElement | null>(null);

  const [own, setOwn] = useState<TimeOfDay | null>(props.defaultValue ?? null);
  const controlled = props.value !== undefined;
  const value = controlled ? (props.value ?? null) : own;
  const time = value === null ? null : minutesOf(value);
  const [open, setOpen] = useState(false);

  const face = useMemo(() => clockFace(intl.locale), [intl.locale]);
  const twelve = face.periods !== null;
  const minute = time === null ? null : time % 60;
  const columns: Column[] = [
    {
      unit: "hour",
      choices: face.hours,
      selected: time === null ? null : Math.floor(time / 60) % (twelve ? 12 : 24),
    },
    {
      unit: "minute",
      choices: minuteChoices(minute).map((each) => ({ value: each, words: face.minute(each) })),
      selected: minute,
    },
    ...(face.periods === null
      ? []
      : [
          {
            unit: "period" as const,
            choices: face.periods,
            selected: time === null ? null : +(time >= 720),
          },
        ]),
  ];
  /*
   * The columns from left to right as drawn: the hour and the minute always read in that order, left to
   * right, as the digits of a time do in either language; AM or PM go where the language writes them,
   * before or after the time, at the start or end of the line in its own direction.
   */
  const period = columns.find((column) => column.unit === "period");
  const line: (Column | "clock")[] =
    period === undefined ? ["clock"] : face.periodFirst ? [period, "clock"] : ["clock", period];
  const drawn = (direction === "rtl" ? line.toReversed() : line).flatMap((part) =>
    part === "clock" ? columns.slice(0, 2) : [part],
  );

  // A form's reset button brings back the first value, as it does for native fields.
  const defaultTime = useRef(own);
  useEffect(() => {
    const form = triggerRef.current?.form;
    if (!form || controlled) return undefined;
    const onReset = () => setOwn(defaultTime.current);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [controlled]);

  /*
   * After a choice from the keys, the option to focus: its column's rows may have been redrawn (a minute
   * between the steps leaves its column once another is chosen). A pressed row has focus already.
   */
  const pending = useRef<{ unit: Unit; value: number } | null>(null);
  /** The time the columns were last centered on while open; `undefined` while closed. */
  const centered = useRef<number | null | undefined>(undefined);

  // Each column holds its chosen row in the middle, where its rows above and below allow: at once when
  // it opens, gliding when the time changes (at once under reduced motion).
  useLayoutEffect(() => {
    if (!open || !popup) {
      centered.current = undefined;
      return;
    }
    if (centered.current === time) return;
    const opening = centered.current === undefined;
    centered.current = time;
    const behavior: ScrollBehavior = opening || reduced ? "auto" : "smooth";
    for (const column of popup.querySelectorAll<HTMLElement>(".eulen-time-column")) {
      const row =
        column.querySelector<HTMLElement>('[aria-selected="true"]') ??
        column.querySelector<HTMLElement>(OPTIONS);
      if (!row) continue;
      const top = row.offsetTop - (column.clientHeight - row.offsetHeight) / 2;
      if (typeof column.scrollTo === "function") column.scrollTo({ top, behavior });
      else column.scrollTop = top;
    }
    const target = opening ? null : pending.current;
    pending.current = null;
    if (target) {
      popup
        .querySelector<HTMLElement>(
          `.eulen-time-column[data-unit="${target.unit}"] [data-value="${target.value}"]`,
        )
        ?.focus({ preventScroll: true, focusVisible: true });
    }
  }, [popup, open, time, reduced]);

  const choose = (unit: Unit, choice: number, byKey: boolean) => {
    const next = withChoice(time, unit, choice, twelve);
    // Replaced on every choice, so a change a controlling parent declined leaves no target behind.
    pending.current = byKey ? { unit, value: choice } : null;
    if (next === time) return false;
    if (!controlled) setOwn(timeOf(next));
    props.onValueChange?.(timeOf(next));
    return true;
  };

  const close = () => {
    cue("close", { emphasis: "subtle" });
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, column: Column, index: number) => {
    const { key } = event;
    const last = column.choices.length - 1;
    const here = column.choices[index]?.value ?? 0;
    if (key === "Enter") {
      event.preventDefault();
      // Nothing chosen yet: the row holding focus is the choice.
      if (column.selected === null) choose(column.unit, here, true);
      close();
      return;
    }
    if (key === " ") {
      event.preventDefault();
      choose(column.unit, here, true);
      return;
    }
    if (key === "ArrowLeft" || key === "ArrowRight") {
      event.preventDefault();
      const at = drawn.indexOf(column) + (key === "ArrowRight" ? 1 : -1);
      const to = drawn[at];
      if (!to) return;
      popup
        ?.querySelector<HTMLElement>(`.eulen-time-column[data-unit="${to.unit}"] [tabindex="0"]`)
        ?.focus({ preventScroll: true, focusVisible: true });
      return;
    }
    let to: number | null = null;
    // In a column with nothing chosen, the first arrow chooses the row holding focus.
    const step = column.selected === null ? 0 : 1;
    if (key === "ArrowDown") to = Math.min(index + step, last);
    else if (key === "ArrowUp") to = Math.max(index - step, 0);
    else if (key === "Home") to = 0;
    else if (key === "End") to = last;
    if (to === null) return;
    // At an edge the key does nothing, and the page does not scroll under the popup.
    event.preventDefault();
    const choice = column.choices[to];
    if (choice && (to !== index || column.selected === null))
      choose(column.unit, choice.value, true);
  };

  const shown =
    time === null
      ? (placeholder ?? intl.formatMessage({ id: "timePicker.placeholder" }))
      : face.words(time);

  const renderColumn = (column: Column) => {
    // The row holding the column's one tab stop: the chosen one, or the first.
    const stop = column.selected ?? column.choices[0]?.value;
    return (
      <div key={column.unit} className="eulen-time-column" data-unit={column.unit}>
        <ItemHighlight items={OPTIONS} className="eulen-time-highlight" />
        {/* A WAI-ARIA list box per part of the time, the choice following the arrow keys as a native
            time field's does: a native <select> cannot draw a short column that holds its choice in the
            middle, as these must. */}
        <div
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- see above.
          role="listbox"
          aria-label={intl.formatMessage({ id: `timePicker.${column.unit}` })}
          aria-describedby={readoutId}
          className="eulen-time-options"
        >
          {column.choices.map((choice) => {
            const selected = choice.value === column.selected;
            const tabStop = choice.value === stop;
            return (
              <div
                key={choice.value}
                ref={tabStop && column.unit === "hour" ? focusRef : undefined}
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an option of the list box above.
                role="option"
                tabIndex={tabStop ? 0 : -1}
                aria-selected={selected}
                className="eulen-time-option"
                data-value={choice.value}
                data-selected={selected ? "" : undefined}
                onKeyDown={(event) => onKeyDown(event, column, column.choices.indexOf(choice))}
                onClick={() => {
                  if (choose(column.unit, choice.value, false)) cue("select");
                }}
              >
                {choice.words}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className={["eulen-select", "eulen-time-picker", className].filter(Boolean).join(" ")}>
      {label ? (
        // As on the Select: a press on the label focuses the button without opening the columns.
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
        open={open}
        onOpenChange={(next, details) => {
          // A read-only time is shown, not offered: the columns stay closed.
          if (next && readOnly) {
            details.cancel();
            return;
          }
          // As the Select and the Date Picker (15-sound.md §4): opening sounds like picking, closing
          // is a quiet `close`.
          if (next) cue("select");
          else cue("close", { emphasis: "subtle" });
          setOpen(next);
        }}
      >
        <BasePopover.Trigger
          ref={triggerRef}
          id={triggerId}
          className="eulen-select-trigger eulen-time-picker-trigger"
          disabled={disabled}
          data-variant="outline"
          data-size="md"
          data-readonly={readOnly ? "" : undefined}
          data-reduced-motion={reduced ? "" : undefined}
          // Named by its label, then the time it holds, as one message, as the Date Picker is.
          aria-label={intl.formatMessage(
            { id: "timePicker.trigger" },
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
            <Clock strokeWidth={2} />
          </span>
          <span
            className="eulen-select-value"
            data-placeholder={time === null ? "" : undefined}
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
            collisionPadding={remToPx(0.75)}
          >
            <BasePopover.Popup
              ref={setPopup}
              className="eulen-menu eulen-time-picker-popup"
              // The columns render at the end of the page: they keep the language and direction of
              // the field that opened them, which may differ from the page's.
              lang={new Intl.Locale(intl.locale).language}
              dir={direction}
              data-reduced-motion={reduced ? "" : undefined}
              aria-label={intl.formatMessage({ id: "timePicker.dialog" })}
              initialFocus={focusRef}
            >
              <div className="eulen-time-columns">
                {line.map((part) =>
                  part === "clock" ? (
                    <div key="clock" className="eulen-time-clock" dir="ltr">
                      {columns.slice(0, 2).map(renderColumn)}
                    </div>
                  ) : (
                    renderColumn(part)
                  ),
                )}
              </div>
              {/* The whole time, as each column's description: a column's row alone ("30") is read
                  with the time it makes. */}
              <span id={readoutId} hidden>
                {shown}
              </span>
            </BasePopover.Popup>
          </BasePopover.Positioner>
        </BasePopover.Portal>
      </BasePopover.Root>
      {name === undefined ? null : (
        <input type="hidden" name={name} value={value ?? ""} disabled={disabled} />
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
