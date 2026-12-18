import { Input as BaseInput } from "@base-ui/react/input";
import {
  type ComponentPropsWithoutRef,
  type MouseEvent,
  type ReactNode,
  type Ref,
  useId,
  useRef,
} from "react";
import { TYPING_FIELD_PROPS } from "../../lib/sound/sound";
import { FieldMessages, joinIds, textControlIn, useCharacterCount } from "../field/Field";
import "../field/field.css";
import "../field/text-field.css";

/**
 * Input: one line of text, with its label, hint, error and character count
 * (docs/design/components/Input.md). Built on Base UI Input (a native `<input>`), in Eulen's pill.
 */

export const INPUT_SIZES = ["sm", "md", "lg"] as const;

/** Drawn heights of 2, 2.25 and 3 rem, as the Button and the Select; each answers to a 44 px hit area. */
export type InputSize = (typeof INPUT_SIZES)[number];

/** Text kinds only: numbers have their own field, which reads both digit systems (NumberField.md). */
export type InputType = "text" | "email" | "search" | "url" | "tel" | "password";

type InputChangeDetails = BaseInput.ChangeEventDetails;

type NativeInputProps = Omit<
  ComponentPropsWithoutRef<"input">,
  | "size"
  | "type"
  | "value"
  | "defaultValue"
  | "prefix"
  | "className"
  | "children"
  | "aria-label"
  | "aria-labelledby"
  | "aria-invalid"
>;

interface InputOwnProps extends NativeInputProps {
  type?: InputType;
  size?: InputSize;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string, details: InputChangeDetails) => void;
  /** A hint under the field, read as the input's description. */
  description?: ReactNode;
  /** What is wrong and how to fix it, under the field. Marks the input invalid. */
  error?: string;
  /** A decorative icon at the start of the field. */
  leadingIcon?: ReactNode;
  /** A decorative icon at the end of the field. */
  trailingIcon?: ReactNode;
  /**
   * One control at the very end of the field, inside its edge, such as the Search field's Clear. A press
   * on it keeps the focus in the field; it stays reachable by Tab.
   */
  action?: ReactNode;
  /** Text fixed before the value, such as `https://`. Read as part of the description. */
  prefix?: string;
  /** Text fixed after the value. Read as part of the description. */
  suffix?: string;
  /**
   * Shows the character count under the field. On by default when `maxLength` is set, except in a
   * search field, whose limit guards the request rather than budgets the writing: a count there is
   * noise, and the line it takes under a field in a toolbar lifts the field off its buttons' line.
   */
  showCount?: boolean;
  /** Classes on the field (label, shell and messages). */
  className?: string;
  ref?: Ref<HTMLInputElement>;
}

/** An input is named by a visible `label` or, where the context labels it, `aria-label`. */
export type InputProps = InputOwnProps &
  ({ label: string; "aria-label"?: never } | { label?: never; "aria-label": string });

/** A labeled single-line text field. */
export function Input({
  type = "text",
  size = "md",
  value,
  defaultValue,
  onValueChange,
  description,
  error,
  leadingIcon,
  trailingIcon,
  action,
  prefix,
  suffix,
  showCount,
  maxLength,
  className,
  label,
  "aria-label": ariaLabel,
  "aria-describedby": describedBy,
  id,
  disabled = false,
  readOnly = false,
  required = false,
  ref,
  ...native
}: InputProps) {
  const shell = useRef<HTMLDivElement>(null);
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descriptionId = useId();
  const errorId = useId();
  const countId = useId();
  const prefixId = useId();
  const suffixId = useId();
  const invalid = error !== undefined && error !== "";
  const counting = showCount ?? (maxLength !== undefined && type !== "search");
  const { length, onText } = useCharacterCount(value, defaultValue, shell);

  // The shell answers to presses around the text (its padding, icons, affixes and 44 px hit area) by
  // focusing the control, as a press on the control itself would.
  const onShellMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    const control = textControlIn(shell.current);
    if (event.target === control || disabled) return;
    event.preventDefault();
    control?.focus();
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
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- a pointer convenience; the input it focuses is the keyboard path. */}
      <div
        ref={shell}
        className="eulen-text-field"
        data-size={size}
        data-invalid={invalid ? "" : undefined}
        data-disabled={disabled ? "" : undefined}
        data-readonly={readOnly ? "" : undefined}
        // A field set to one direction (an address, a link) lays out its icons and fixed text in that
        // direction too, so `https://` stays before the link in an Arabic page. The label keeps the page's.
        dir={native.dir === "ltr" || native.dir === "rtl" ? native.dir : undefined}
        onMouseDown={onShellMouseDown}
      >
        {leadingIcon ? (
          <span className="eulen-text-field-icon" data-side="start" aria-hidden="true">
            {leadingIcon}
          </span>
        ) : null}
        {prefix ? (
          <span id={prefixId} className="eulen-text-field-affix" dir="auto">
            {prefix}
          </span>
        ) : null}
        <BaseInput
          {...native}
          // Keystrokes sound `type`; the sound layer leaves out passwords, shortcuts and composition.
          {...TYPING_FIELD_PROPS}
          {...(value === undefined ? {} : { value })}
          {...(defaultValue === undefined ? {} : { defaultValue })}
          ref={ref}
          id={inputId}
          type={type}
          className="eulen-text-field-control"
          dir={native.dir ?? "auto"}
          maxLength={maxLength}
          disabled={disabled}
          readOnly={readOnly}
          required={required}
          aria-label={ariaLabel}
          aria-invalid={invalid || undefined}
          aria-describedby={joinIds(
            describedBy,
            prefix && prefixId,
            suffix && suffixId,
            description ? descriptionId : undefined,
            invalid && errorId,
            counting && countId,
          )}
          onValueChange={(next, details) => {
            onText(next);
            onValueChange?.(next, details);
          }}
        />
        {suffix ? (
          <span id={suffixId} className="eulen-text-field-affix" dir="auto">
            {suffix}
          </span>
        ) : null}
        {trailingIcon ? (
          <span className="eulen-text-field-icon" data-side="end" aria-hidden="true">
            {trailingIcon}
          </span>
        ) : null}
        {action === undefined || action === null ? null : (
          <span className="eulen-text-field-action">{action}</span>
        )}
      </div>
      <FieldMessages
        description={description}
        descriptionId={descriptionId}
        error={error}
        errorId={errorId}
        count={counting ? { length, max: maxLength } : undefined}
        countId={countId}
      />
    </div>
  );
}
