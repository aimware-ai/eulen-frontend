import {
  type ChangeEvent,
  type ComponentPropsWithoutRef,
  type MouseEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import { TYPING_FIELD_PROPS } from "../../lib/sound/sound";
import { FieldMessages, joinIds, textControlIn, useCharacterCount } from "../field/Field";
import "../field/field.css";
import "../field/text-field.css";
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
  const shell = useRef<HTMLDivElement>(null);
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const descriptionId = useId();
  const errorId = useId();
  const countId = useId();
  const invalid = error !== undefined && error !== "";
  const counting = showCount ?? maxLength !== undefined;
  const { length, onText } = useCharacterCount(value, defaultValue, shell);
  const minRows = Math.max(1, rows);
  const mostRows = Math.max(minRows, maxRows);

  // Fits the height to the text, between `rows` and `maxRows` lines. The shell holds its height while
  // the textarea is measured, so the page never shortens for a frame and jumps.
  const fit = useCallback(() => {
    const outer = shell.current;
    const element = textControlIn(outer);
    if (!autoResize || !element || !outer) return;
    const style = getComputedStyle(element);
    const line = Number.parseFloat(style.lineHeight);
    const padding = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
    if (!Number.isFinite(line) || !Number.isFinite(padding)) return;
    const scrollTop = element.scrollTop;
    outer.style.minBlockSize = `${outer.offsetHeight}px`;
    element.style.blockSize = "0px";
    const content = element.scrollHeight;
    const least = minRows * line + padding;
    const most = mostRows * line + padding;
    element.style.blockSize = `${Math.min(Math.max(content, least), most)}px`;
    element.style.overflowY = content > most ? "auto" : "hidden";
    element.scrollTop = scrollTop;
    outer.style.minBlockSize = "";
  }, [autoResize, minRows, mostRows]);

  // Measured before paint after every render: a render is how a new value, size or limit arrives.
  useLayoutEffect(() => {
    fit();
  });

  // And again when the width changes the wrapping, when the fonts arrive, and after a form reset.
  useEffect(() => {
    const element = textControlIn(shell.current);
    if (!autoResize || !element) return undefined;
    let frame = 0;
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };
    let width = element.clientWidth;
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(() => {
            if (element.clientWidth === width) return;
            width = element.clientWidth;
            later();
          });
    observer?.observe(element);
    const form = element.form;
    form?.addEventListener("reset", later);
    // Not every environment has the font loading API (jsdom has none).
    if ("fonts" in document) void document.fonts.ready.then(later);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      form?.removeEventListener("reset", later);
    };
  }, [autoResize, fit]);

  // Turning growth off hands the height back to `rows`.
  useEffect(() => {
    const element = textControlIn(shell.current);
    if (autoResize || !element) return;
    element.style.blockSize = "";
    element.style.overflowY = "";
  }, [autoResize]);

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
