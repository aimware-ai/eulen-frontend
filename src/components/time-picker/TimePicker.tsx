import { useDirection } from "@base-ui/react/direction-provider";
import { Popover as BasePopover } from "@base-ui/react/popover";
import { Clock } from "lucide-react";
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import { FieldMessages, joinIds, ReadOnlyNote } from "../field/Field";
import { ItemHighlight } from "../highlight/ItemHighlight";
import { daySlots, type TimeOfDay } from "./time-of-day";
import "../field/field.css";
import "../menu/menu.css";
import "../select/select.css";
import "./time-picker.css";

/**
 * Time Picker: a field-like button that opens the day's times on the menu surface, grouped into the
 * four parts of the day, for one time of day (docs/design/components/TimePicker.md). Built on Base UI
 * Popover, as the Date Picker beside it is (focus moves in and back to the button, Escape and a press
 * outside close it). Times are written in the interface's language and digits, and a form receives
 * them as "HH:MM".
 */

interface TimePickerCommonProps {
  /** The times that can be chosen, as "HH:MM" on the 24-hour clock; shown in the day's order. */
  times: readonly TimeOfDay[];
  value?: TimeOfDay | null;
  defaultValue?: TimeOfDay | null;
  onValueChange?: (value: TimeOfDay) => void;
  /** Shown in the button while nothing is chosen; "Choose a time" by default. */
  placeholder?: string;
  /** Submits the time ("18:30") under this name. */
  name?: string;
  disabled?: boolean;
  /** Shows the time, which cannot be changed: the times do not open. */
  readOnly?: boolean;
  /** A hint under the button, read as its description. */
  description?: ReactNode;
  /** What is wrong and how to fix it, under the button. Marks the field invalid. */
  error?: string;
  /** The id of the button, for a label elsewhere on the page. */
  id?: string;
  className?: string;
}

/**
 * Four times to a row: an hour and its halves read as pairs, and two hours as one row. Where the popup
 * is narrow or the text is large, the grid has fewer (time-picker.css), and the keys follow what is
 * drawn (`columnsOf`).
 */
const COLUMNS = 4;

/** How many times the grid draws to a row: its resolved tracks, or four where it is not laid out. */
function columnsOf(grid: Element | null): number {
  if (!grid) return COLUMNS;
  const tracks = getComputedStyle(grid)
    .gridTemplateColumns.split(" ")
    .filter((track) => track.endsWith("px"));
  return tracks.length > 0 ? tracks.length : COLUMNS;
}

const OPTIONS = ".eulen-time-option";

/** A time picker is named by a visible `label` or, where the context labels it, `aria-label`. */
export type TimePickerProps = TimePickerCommonProps &
  ({ label: string; "aria-label"?: never } | { label?: never; "aria-label": string });

/** Where the arrow keys take focus in the grid of times: by row and column, across parts of the day. */
function moveWithin(
  sections: readonly { slots: readonly unknown[] }[],
  flat: number,
  key: string,
  ahead: 1 | -1,
  columns: number,
): number | null {
  let section = 0;
  let position = flat;
  while (section < sections.length && position >= (sections[section]?.slots.length ?? 0)) {
    position -= sections[section]?.slots.length ?? 0;
    section += 1;
  }
  const length = (at: number) => sections[at]?.slots.length ?? 0;
  const startOf = (at: number) => sections.slice(0, at).reduce((sum, s) => sum + s.slots.length, 0);
  const total = startOf(sections.length);
  const column = position % columns;
  switch (key) {
    case "ArrowRight":
      return flat + ahead;
    case "ArrowLeft":
      return flat - ahead;
    case "Home":
      return 0;
    case "End":
      return total - 1;
    case "ArrowDown": {
      const lastRow = Math.floor((length(section) - 1) / columns);
      const row = Math.floor(position / columns);
      if (position + columns < length(section)) return flat + columns;
      // A short last row below: its last time.
      if (row < lastRow) return startOf(section) + length(section) - 1;
      if (section + 1 >= sections.length) return null;
      return startOf(section + 1) + Math.min(column, length(section + 1) - 1);
    }
    case "ArrowUp": {
      if (position - columns >= 0) return flat - columns;
      if (section === 0) return null;
      const previous = length(section - 1);
      const lastRowStart = Math.floor((previous - 1) / columns) * columns;
      return startOf(section - 1) + Math.min(lastRowStart + column, previous - 1);
    }
    case "PageDown":
    case "PageUp": {
      const to = section + (key === "PageDown" ? 1 : -1);
      if (to < 0 || to >= sections.length) return null;
      return startOf(to) + Math.min(position, length(to) - 1);
    }
    default:
      return null;
  }
}

/** A labeled button that opens the day's times, for one time of day. */
export function TimePicker(props: TimePickerProps) {
  const {
    times,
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
  const rtl = direction === "rtl";
  const descriptionId = useId();
  const errorId = useId();
  const readOnlyId = useId();
  const listId = useId();
  const generatedTriggerId = useId();
  const triggerId = id ?? generatedTriggerId;
  const invalid = error !== undefined && error !== "";
  const triggerRef = useRef<HTMLButtonElement>(null);
  const focusRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [own, setOwn] = useState<TimeOfDay | null>(props.defaultValue ?? null);
  const controlled = props.value !== undefined;
  const value = controlled ? (props.value ?? null) : own;
  const [open, setOpen] = useState(false);

  const formatter = useMemo(
    () => new Intl.DateTimeFormat(intl.locale, { timeStyle: "short", timeZone: "UTC" }),
    [intl.locale],
  );
  const sections = useMemo(() => daySlots(times, formatter), [times, formatter]);
  const slots = useMemo(() => sections.flatMap((section) => section.slots), [sections]);
  const chosen = slots.find((slot) => slot.time === value) ?? null;

  // The time holding the one tab stop: the chosen one when it opens, or the first.
  const [focused, setFocused] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setFocused(chosen === null ? 0 : slots.indexOf(chosen));
  }

  // A form's reset button brings back the first value, as it does for native fields.
  const defaultTime = useRef(own);
  useEffect(() => {
    const form = triggerRef.current?.form;
    if (!form || controlled) return undefined;
    const onReset = () => setOwn(defaultTime.current);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [controlled]);

  const choose = (time: TimeOfDay) => {
    cue("select");
    if (!controlled) setOwn(time);
    props.onValueChange?.(time);
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, index: number, time: TimeOfDay) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(time);
      return;
    }
    const columns = columnsOf(event.currentTarget.parentElement);
    const next = moveWithin(sections, index, event.key, rtl ? -1 : 1, columns);
    if (next === null) {
      // At an edge the key does nothing, and the page does not scroll under the popup.
      if (event.key.startsWith("Arrow") || event.key.startsWith("Page")) event.preventDefault();
      return;
    }
    event.preventDefault();
    if (event.key === "PageUp" || event.key === "PageDown") {
      cue("navigate", {
        emphasis: "subtle",
        direction: event.key === "PageDown" ? "forward" : "back",
      });
    }
    const to = Math.min(Math.max(next, 0), slots.length - 1);
    if (to === index) return;
    setFocused(to);
    listRef.current?.querySelectorAll<HTMLElement>(OPTIONS).item(to)?.focus({ focusVisible: true });
  };

  const shown =
    chosen?.words ?? placeholder ?? intl.formatMessage({ id: "timePicker.placeholder" });

  return (
    <div className={["eulen-select", "eulen-time-picker", className].filter(Boolean).join(" ")}>
      {label ? (
        // As on the Select: a press on the label focuses the button without opening the times.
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
          // A read-only time is shown, not offered: the times stay closed.
          if (next && readOnly) {
            details.cancel();
            return;
          }
          // As the Select and the Date Picker (15-sound.md §4): opening sounds like picking, closing
          // is a quiet `close`; a chosen time closes it with its own `select`.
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
            data-placeholder={chosen === null ? "" : undefined}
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
            sideOffset={6}
            collisionPadding={12}
          >
            <BasePopover.Popup
              className="eulen-menu eulen-time-picker-popup"
              // The times render at the end of the page: they keep the language and direction of
              // the field that opened them, which may differ from the page's.
              lang={new Intl.Locale(intl.locale).language}
              dir={direction}
              data-reduced-motion={reduced ? "" : undefined}
              aria-label={intl.formatMessage({ id: "timePicker.dialog" })}
              initialFocus={focusRef}
            >
              <div className="eulen-time-list">
                <ItemHighlight items={OPTIONS} className="eulen-time-highlight" />
                {/* The WAI-ARIA list box, its times grouped by part of the day: a native <select> cannot lay
                    its options out as a grid or group them under these names, as this one must. */}
                <div
                  ref={listRef}
                  id={listId}
                  // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- see above.
                  role="listbox"
                  aria-label={label ?? ariaLabel}
                  className="eulen-time-parts"
                >
                  {sections.map((section) => {
                    const headingId = `${listId}-${section.part}`;
                    return (
                      <div
                        key={section.part}
                        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a group of the list box's options.
                        role="group"
                        aria-labelledby={headingId}
                        className="eulen-time-part"
                      >
                        <div id={headingId} className="eulen-time-part-label" dir="auto">
                          {intl.formatMessage({ id: `timePicker.part.${section.part}` })}
                        </div>
                        <div className="eulen-time-grid">
                          {section.slots.map((slot) => {
                            const index = slots.indexOf(slot);
                            const selected = slot.time === value;
                            return (
                              <div
                                key={slot.time}
                                ref={index === focused ? focusRef : undefined}
                                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an option of the list box above.
                                role="option"
                                tabIndex={index === focused ? 0 : -1}
                                aria-selected={selected}
                                className="eulen-time-option"
                                data-selected={selected ? "" : undefined}
                                onKeyDown={(event) => onKeyDown(event, index, slot.time)}
                                onFocus={() => setFocused(index)}
                                onClick={() => choose(slot.time)}
                              >
                                {slot.words}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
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
