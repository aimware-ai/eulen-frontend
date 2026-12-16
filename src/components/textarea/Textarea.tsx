import {
  type ChangeEvent,
  type ComponentPropsWithoutRef,
  type MouseEvent,
  type ReactNode,
  type Ref,
  useId,
} from "react";
import { TYPING_FIELD_PROPS } from "../../lib/sound/sound";
import { FieldMessages, joinIds, textControlIn, useCharacterCount } from "../field/Field";
import "../field/field.css";
import "../field/text-field.css";
import { useGrowingTextarea } from "./grow";
import "./textarea.css";

/**
 * Textarea: several lines of text (docs/design/components/Textarea.md). A native `<textarea>` (Base UI
 * has no textarea part; the native element is the accessible one) in the Input's shell, grown taller:
 * it keeps the Input's corner radius at its size, and it can grow with its text.
 */

export const TEXTAREA_SIZES = ["sm", "md", "lg"] as const;

/** The Input's sizes: the same insets, text and corner radius. */
export type TextareaSize = (typeof TEXTAREA_SIZES)[number];

type NativeTextareaProps = Omit<
  ComponentPropsWithoutRef<"textarea">,
  | "value"
  | "defaultValue"
  | "className"
  | "children"
  | "rows"
  | "aria-label"
  | "aria-labelledby"
  | "aria-invalid"
>;

interface TextareaOwnProps extends NativeTextareaProps {
  size?: TextareaSize;
  value?: string;
  defaultValue?: string;
  /** The new text, on every change; the native `onChange` still runs too. */
  onValueChange?: (value: string) => void;
  /** Lines shown at rest, and the least it shrinks to when it grows with its text. Default 3. */
  rows?: number;
  /** Grows with its text, line by line, up to `maxRows`, then scrolls. */
  autoResize?: boolean;
  /** The most lines it grows to with `autoResize`. Default 8, never fewer than `rows`. */
  maxRows?: number;
  /** Whether the student can drag its height. `autoResize` takes precedence. Default `vertical`. */
  resize?: "vertical" | "none";
  description?: ReactNode;
  error?: string;
  /** Shows the character count under the field. On by default when `maxLength` is set. */
  showCount?: boolean;
  /**
   * The student writes to Eulen here (what to change, what to do): the field takes the Composer's
   * 2 px edge (docs/design/08-interaction.md §5).
   */
  prompt?: boolean;
  className?: string;
  ref?: Ref<HTMLTextAreaElement>;
}

/** A textarea is named by a visible `label` or, where the context labels it, `aria-label`. */
export type TextareaProps = TextareaOwnProps &
  ({ label: string; "aria-label"?: never } | { label?: never; "aria-label": string });

/** A labeled multi-line text field. */
export function Textarea({
  size = "md",
  value,
  defaultValue,
  onValueChange,
  onChange,
  rows = 3,
  autoResize = false,
  maxRows = 8,
  resize = "vertical",
  description,
  error,
  showCount,
  prompt = false,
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
}: TextareaProps) {
  const { shell, fit } = useGrowingTextarea({ enabled: autoResize, rows, maxRows });
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const descriptionId = useId();
  const errorId = useId();
  const countId = useId();
  const invalid = error !== undefined && error !== "";
  const counting = showCount ?? maxLength !== undefined;
  const { length, onText } = useCharacterCount(value, defaultValue, shell);
  const minRows = Math.max(1, rows);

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
        <label htmlFor={textareaId} className="eulen-field-label" dir="auto">
          {label}
        </label>
      ) : null}
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- a pointer convenience; the textarea it focuses is the keyboard path. */}
      <div
        ref={shell}
        className="eulen-text-field eulen-textarea"
        data-size={size}
        data-prompt={prompt ? "" : undefined}
        data-invalid={invalid ? "" : undefined}
        data-disabled={disabled ? "" : undefined}
        data-readonly={readOnly ? "" : undefined}
        onMouseDown={onShellMouseDown}
      >
        <textarea
          {...native}
          {...TYPING_FIELD_PROPS}
          {...(value === undefined ? {} : { value })}
          {...(defaultValue === undefined ? {} : { defaultValue })}
          ref={ref}
          id={textareaId}
          className="eulen-text-field-control"
          data-resize={autoResize ? "none" : resize}
          dir={native.dir ?? "auto"}
          rows={minRows}
          maxLength={maxLength}
          disabled={disabled}
          readOnly={readOnly}
          required={required}
          aria-label={ariaLabel}
          aria-invalid={invalid || undefined}
          aria-describedby={joinIds(
            describedBy,
            description ? descriptionId : undefined,
            invalid && errorId,
            counting && countId,
          )}
          onChange={(event: ChangeEvent<HTMLTextAreaElement>) => {
            onChange?.(event);
            const text = event.currentTarget.value;
            onText(text);
            onValueChange?.(text);
            // Uncontrolled text has no render to measure after, so it is measured as it changes.
            if (value === undefined) fit();
          }}
        />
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
