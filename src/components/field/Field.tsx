import { CircleAlert } from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useState } from "react";
import { useIntl } from "react-intl";
import "./field.css";

/**
 * The parts every form field shares (docs/design/components/Input.md §Anatomy): the hint, the error
 * and the character count under the control, and the ids that describe the control with them.
 */

/** Joins the ids that describe a control, leaving out the ones that are absent. */
export function joinIds(...ids: (string | false | null | undefined)[]): string | undefined {
  const joined = ids.filter(Boolean).join(" ");
  return joined === "" ? undefined : joined;
}

/** `under` the limit, exactly `at` it, or `over` it (a value set from outside the field). */
export type CountState = "under" | "limit" | "over";

export interface CharacterCount {
  length: number;
  /** The field's `maxLength`, when it has one. */
  max?: number | undefined;
}

export function countState({ length, max }: CharacterCount): CountState {
  if (max === undefined) return "under";
  if (length > max) return "over";
  return length === max ? "limit" : "under";
}

/**
 * The native control inside a text field's shell. The caller's `ref` goes straight to the control, so
 * the field finds it through the shell it owns rather than sharing that ref.
 */
export function textControlIn(
  shell: HTMLElement | null,
): HTMLInputElement | HTMLTextAreaElement | null {
  const control = shell?.querySelector(".eulen-text-field-control");
  return control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement
    ? control
    : null;
}

/**
 * The number of characters in a text field, controlled or not. Characters are counted as the browser
 * counts them for `maxLength` (UTF-16 code units), so the count and the limit never disagree. It
 * follows typing through `onText`, and a form's reset button by reading the field again.
 */
export function useCharacterCount(
  value: string | undefined,
  defaultValue: string | undefined,
  shell: RefObject<HTMLElement | null>,
): { length: number; onText: (text: string) => void } {
  const [uncontrolled, setUncontrolled] = useState(() => (defaultValue ?? "").length);
  const controlled = value !== undefined;

  useEffect(() => {
    const control = textControlIn(shell.current);
    const form = control?.form;
    if (!control || !form || controlled) return undefined;
    // The reset event fires before the browser restores the values, so the field is read after it.
    let frame = 0;
    const onReset = () => {
      frame = requestAnimationFrame(() => setUncontrolled(control.value.length));
    };
    form.addEventListener("reset", onReset);
    return () => {
      form.removeEventListener("reset", onReset);
      cancelAnimationFrame(frame);
    };
  }, [shell, controlled]);

  return {
    length: controlled ? value.length : uncontrolled,
    onText: (text) => {
      if (!controlled) setUncontrolled(text.length);
    },
  };
}

interface FieldMessagesProps {
  description?: ReactNode | undefined;
  descriptionId: string;
  error?: string | undefined;
  errorId: string;
  /** Shown when the field counts its characters. */
  count?: CharacterCount | undefined;
  /** Required with `count`: the id of the sentence that describes it. */
  countId?: string | undefined;
}

/**
 * The visible count is compact ("7/32"); assistive technology reads the whole sentence as part of the
 * field's description instead.
 */
function FieldCount({ count, countId }: { count: CharacterCount; countId: string | undefined }) {
  const intl = useIntl();
  const limited = count.max !== undefined;
  const values = { count: count.length, max: count.max };
  return (
    <p className="eulen-field-count" data-state={countState(count)}>
      <span aria-hidden="true">
        {intl.formatMessage({ id: limited ? "field.count" : "field.count.unlimited" }, values)}
      </span>
      <span id={countId} className="eulen-visually-hidden">
        {intl.formatMessage(
          { id: limited ? "field.count.description" : "field.count.description.unlimited" },
          values,
        )}
      </span>
    </p>
  );
}

/** Polite and empty until the limit is reached, so it speaks once, when it is. */
function LimitAnnouncement({ count }: { count: CharacterCount }) {
  const intl = useIntl();
  return (
    <output className="eulen-visually-hidden">
      {countState(count) === "limit"
        ? intl.formatMessage({ id: "field.count.limit" }, { max: count.max })
        : null}
    </output>
  );
}

/**
 * "Read only", for assistive technology, on a control whose read-only state browsers do not announce:
 * Chrome exposes `readonly` for text fields alone, not for `aria-readonly` on a checkbox, radio,
 * switch or combobox, nor on a spin button, and a button cannot carry the state at all (measured in
 * the accessibility tree, 2026-12-02). The control adds this id to its `aria-describedby`; text
 * fields, which announce it themselves, do not, so a text field never says it twice.
 */
export function ReadOnlyNote({ id }: { id: string }) {
  const intl = useIntl();
  return (
    <span id={id} hidden>
      {intl.formatMessage({ id: "field.readOnly" })}
    </span>
  );
}

/** The hint and the count on one line, then the error, and the limit's announcement. */
export function FieldMessages({
  description,
  descriptionId,
  error,
  errorId,
  count,
  countId,
}: FieldMessagesProps) {
  const hasError = error !== undefined && error !== "";
  if (!description && !hasError && !count) return null;

  return (
    <div className="eulen-field-messages">
      {description || count ? (
        <div className="eulen-field-line">
          {description ? (
            <p id={descriptionId} className="eulen-field-message" dir="auto">
              {description}
            </p>
          ) : null}
          {count ? <FieldCount count={count} countId={countId} /> : null}
        </div>
      ) : null}
      {hasError ? (
        <p id={errorId} className="eulen-field-message" data-error="">
          <CircleAlert className="eulen-field-message-icon" strokeWidth={2} aria-hidden="true" />
          <span dir="auto">{error}</span>
        </p>
      ) : null}
      {count?.max === undefined ? null : <LimitAnnouncement count={count} />}
    </div>
  );
}
