import { NumberField as BaseNumberField } from "@base-ui/react/number-field";
import { Minus, Plus } from "lucide-react";
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { cue, TYPING_FIELD_PROPS } from "../../lib/sound/sound";
import { FieldMessages, joinIds, ReadOnlyNote, textControlIn } from "../field/Field";
import { normalizeNumberText, readNumberText, separatorsFor } from "./normalize";
import "../field/field.css";
import "../field/text-field.css";
import "./number-field.css";

/**
 * Number field: a number typed in either digit system or stepped (docs/design/components/
 * NumberField.md). Built on Base UI NumberField, in the Input's pill, with the shared label, hint and
 * error. Typed separators are normalized before Base UI parses them (normalize.ts), and the number is
 * shown in the interface locale's digits once it is committed.
 */

export const NUMBER_FIELD_SIZES = ["sm", "md", "lg"] as const;

/** Drawn heights of 2, 2.25 and 3 rem, as the Input; each answers to a 44 px hit area. */
export type NumberFieldSize = (typeof NUMBER_FIELD_SIZES)[number];

export type NumberFieldChangeDetails = BaseNumberField.Root.ChangeEventDetails;

interface NumberFieldOwnProps {
  value?: number | null;
  /** The starting number when the page does not hold it; empty when left out. */
  defaultValue?: number;
  onValueChange?: (value: number | null, details: NumberFieldChangeDetails) => void;
  /** The least the field takes; a smaller number becomes this when the field is left. */
  min?: number;
  /** The most the field takes; a larger number becomes this when the field is left. */
  max?: number;
  /** What a step adds or takes away: the buttons, the arrow keys. */
  step?: number;
  /** What Shift with an arrow key adds or takes away. Ten steps by default. */
  largeStep?: number;
  /**
   * The most digits after the decimal mark, and so whether one can be typed at all (0: whole numbers).
   * As many as the step has by default: whole numbers for a step of 1, one digit for a step of 0.5.
   */
  decimals?: number;
  size?: NumberFieldSize;
  /** A hint under the field, read as its description. */
  description?: ReactNode;
  /** What is wrong and how to fix it, under the field. Marks the field invalid. */
  error?: string;
  /** The − and + buttons. On by default; the arrow keys step the number either way. */
  steppers?: boolean;
  name?: string;
  id?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  "aria-describedby"?: string;
  /** Classes on the field (label, shell and messages). */
  className?: string;
  /** The visible input. */
  ref?: Ref<HTMLInputElement>;
}

/** A number field is named by a visible `label` or, where the context labels it, `aria-label`. */
export type NumberFieldProps = NumberFieldOwnProps &
  ({ label: string; "aria-label"?: never } | { label?: never; "aria-label": string });

/** Digits after the decimal mark in a number written out, so a step of 0.25 allows two. */
function decimalsOf(step: number): number {
  const [, fraction = ""] = String(step).split(".");
  return fraction.length;
}

/** Keys that step back: down, to the start of the range. */
const BACK_KEYS = new Set(["ArrowDown", "Home", "PageDown"]);

/** A labeled field for a number. */
export function NumberField({
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  step = 1,
  largeStep,
  decimals,
  size = "md",
  description,
  error,
  steppers = true,
  name,
  id,
  placeholder,
  required = false,
  disabled = false,
  readOnly = false,
  "aria-describedby": describedBy,
  className,
  label,
  "aria-label": ariaLabel,
  ref,
}: NumberFieldProps) {
  const intl = useIntl();
  const shell = useRef<HTMLDivElement>(null);
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descriptionId = useId();
  const errorId = useId();
  const readOnlyId = useId();
  const invalid = error !== undefined && error !== "";
  const fractionDigits = decimals ?? decimalsOf(step);
  const separators = useMemo(() => separatorsFor(intl.locale), [intl.locale]);
  const format = useMemo(() => ({ maximumFractionDigits: fractionDigits }), [fractionDigits]);

  // The number as it stands, for its accessible value; Base UI holds it when the page does not.
  const [uncontrolled, setUncontrolled] = useState<number | null>(defaultValue ?? null);
  const current = value === undefined ? uncontrolled : value;

  // A step sounds once per press or key press, never while a button or key is held (15-sound.md §4).
  const armed = useRef(false);
  const lastKey = useRef("");
  // The number the text wrote when the field was left: Base UI keeps the number inside the range as it
  // is typed, so this is how the field knows to tell the student it changed what they wrote.
  const typed = useRef<number | null>(null);
  const [clamped, setClamped] = useState("");

  const onShellMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    const control = textControlIn(shell.current);
    if (disabled || event.target === control) return;
    if (event.target instanceof Element && event.target.closest("button")) return;
    event.preventDefault();
    control?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!event.repeat) armed.current = true;
    lastKey.current = event.key;
  };

  return (
    <div
      className={["eulen-field", className].filter(Boolean).join(" ")}
      data-disabled={disabled ? "" : undefined}
    >
      {label ? (
        <label htmlFor={inputId} className="eulen-field-label" dir="auto">
          {label}
        </label>
      ) : null}
      <BaseNumberField.Root
        {...(value === undefined ? {} : { value })}
        {...(defaultValue === undefined ? {} : { defaultValue })}
        id={inputId}
        locale={intl.locale}
        format={format}
        step={step}
        smallStep={step}
        largeStep={largeStep ?? step * 10}
        {...(min === undefined ? {} : { min })}
        {...(max === undefined ? {} : { max })}
        {...(name === undefined ? {} : { name })}
        required={required}
        disabled={disabled}
        readOnly={readOnly}
        inputRef={ref}
        onValueChange={(next, details) => {
          const { reason } = details;
          if (reason === "input-change" || reason === "input-paste" || reason === "input-clear") {
            setClamped("");
          } else if (reason === "input-blur") {
            if (
              typed.current !== null &&
              next !== null &&
              next !== typed.current &&
              (next === max || next === min)
            ) {
              setClamped(
                intl.formatMessage(
                  { id: next === max ? "numberField.clamped.max" : "numberField.clamped.min" },
                  { value: intl.formatNumber(next, format) },
                ),
              );
            }
            typed.current = null;
          } else if (
            (reason === "increment-press" ||
              reason === "decrement-press" ||
              reason === "keyboard") &&
            armed.current &&
            next !== null
          ) {
            armed.current = false;
            const back =
              reason === "decrement-press" ||
              (reason === "keyboard" && BACK_KEYS.has(lastKey.current));
            cue("count", { emphasis: "subtle", direction: back ? "back" : "forward" });
          }
          if (value === undefined) setUncontrolled(next);
          onValueChange?.(next, details);
        }}
      >
        {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- a pointer convenience; the input it focuses is the keyboard path. */}
        <BaseNumberField.Group
          ref={shell}
          className="eulen-text-field eulen-number-field"
          data-size={size}
          data-steppers={steppers ? "" : undefined}
          data-invalid={invalid ? "" : undefined}
          data-disabled={disabled ? "" : undefined}
          data-readonly={readOnly ? "" : undefined}
          onMouseDown={onShellMouseDown}
        >
          {steppers ? (
            <BaseNumberField.Decrement
              className="eulen-number-field-step"
              aria-label={intl.formatMessage({ id: "numberField.decrease" })}
              onPointerDown={() => {
                armed.current = true;
              }}
              onClick={(event) => {
                // A click with no pointer press before it: the keyboard, or a screen reader.
                if (event.detail === 0) armed.current = true;
              }}
            >
              <Minus strokeWidth={2} aria-hidden="true" />
            </BaseNumberField.Decrement>
          ) : null}
          <BaseNumberField.Input
            // Keystrokes sound `type`; the sound layer leaves out arrows, shortcuts and composition.
            {...TYPING_FIELD_PROPS}
            className="eulen-text-field-control eulen-number-field-control"
            placeholder={placeholder}
            // The WAI-ARIA spin button: its value is announced as it steps, in the interface's digits.
            // It is an <input> already; a native type="number" would refuse Arabic-Indic digits.
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
            role="spinbutton"
            aria-roledescription={undefined}
            aria-valuenow={current ?? undefined}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuetext={current === null ? undefined : intl.formatNumber(current, format)}
            aria-label={ariaLabel}
            aria-invalid={invalid || undefined}
            aria-describedby={joinIds(
              describedBy,
              description ? descriptionId : undefined,
              invalid && errorId,
              readOnly && readOnlyId,
            )}
            onKeyDown={onKeyDown}
            onBlur={(event) => {
              typed.current = readNumberText(event.currentTarget.value, separators);
            }}
            onChange={(event) => {
              const input = event.currentTarget;
              const normalized = normalizeNumberText(
                input.value,
                input.selectionStart ?? input.value.length,
                separators,
                fractionDigits,
              );
              // A second decimal mark, one in a whole number, or more decimals than the field keeps
              // is refused: the text stays as it was.
              if (normalized === null) {
                event.preventBaseUIHandler();
                return;
              }
              if (normalized.text !== input.value) {
                input.value = normalized.text;
                input.setSelectionRange(normalized.caret, normalized.caret);
              }
            }}
            onPaste={(event) => {
              // Pasted text takes the typed path, so it is normalized the same way.
              event.preventBaseUIHandler();
            }}
          />
          {steppers ? (
            <BaseNumberField.Increment
              className="eulen-number-field-step"
              aria-label={intl.formatMessage({ id: "numberField.increase" })}
              onPointerDown={() => {
                armed.current = true;
              }}
              onClick={(event) => {
                if (event.detail === 0) armed.current = true;
              }}
            >
              <Plus strokeWidth={2} aria-hidden="true" />
            </BaseNumberField.Increment>
          ) : null}
        </BaseNumberField.Group>
      </BaseNumberField.Root>
      {readOnly ? <ReadOnlyNote id={readOnlyId} /> : null}
      <FieldMessages
        description={description}
        descriptionId={descriptionId}
        error={error}
        errorId={errorId}
      />
      {/* Polite and empty until leaving the field moves the number into its range. */}
      <output className="eulen-visually-hidden">{clamped}</output>
    </div>
  );
}
