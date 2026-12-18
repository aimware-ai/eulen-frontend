import { Search, X } from "lucide-react";
import { type KeyboardEvent, type Ref, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { cue, soundInput } from "../../lib/sound/sound";
import { IconButton } from "../button";
import { Input, type InputProps } from "../input";
import { Tooltip } from "../tooltip";
import "./search-field.css";

/**
 * Search field: words to find something by, in one line (docs/design/components/SearchField.md). It
 * is the Input (`type="search"`, a `searchbox`) with what every search in Eulen needs, built once: the
 * glass at its start, a Clear button at its end while there are words to clear, and Escape, which
 * clears the words before it does anything else. Clearing keeps the focus in the field and is heard
 * as `close`, subtle.
 */

/** The Input's own props that the search field decides for itself. */
type Decided =
  | "type"
  | "leadingIcon"
  | "trailingIcon"
  | "action"
  | "prefix"
  | "suffix"
  | "value"
  | "defaultValue"
  | "onValueChange"
  | "label"
  | "aria-label"
  | "ref";

type SearchFieldOwnProps = Omit<Extract<InputProps, { label: string }>, Decided> & {
  /** The words, when the page holds them. */
  value?: string;
  /** The words at first, when the field holds them. */
  defaultValue?: string;
  /** Every change: typed, pasted, or cleared (then `""`). */
  onValueChange?: (value: string) => void;
  ref?: Ref<HTMLInputElement>;
};

/**
 * A search field is named by a visible `label` or, where the context names it (a toolbar's field,
 * with a placeholder that repeats its name), `aria-label`.
 */
export type SearchFieldProps = SearchFieldOwnProps &
  ({ label: string; "aria-label"?: never } | { label?: never; "aria-label": string });

/** One line of words to search by, with Clear and Escape. */
export function SearchField({
  value,
  defaultValue,
  onValueChange,
  onKeyDown,
  disabled = false,
  readOnly = false,
  className,
  ref,
  ...props
}: SearchFieldProps) {
  const intl = useIntl();
  const field = useRef<HTMLInputElement | null>(null);
  const [own, setOwn] = useState(defaultValue ?? "");
  const words = value ?? own;
  const clearable = words !== "" && !disabled && !readOnly;

  const change = (next: string) => {
    if (value === undefined) setOwn(next);
    onValueChange?.(next);
  };

  const attach = (node: HTMLInputElement | null) => {
    field.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };

  const clearLabel = intl.formatMessage({ id: "searchField.clear" });

  return (
    <Input
      {...props}
      ref={attach}
      type="search"
      className={["eulen-search-field", className].filter(Boolean).join(" ")}
      value={words}
      onValueChange={change}
      disabled={disabled}
      readOnly={readOnly}
      autoComplete="off"
      enterKeyHint="search"
      leadingIcon={<Search strokeWidth={2} />}
      onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
        onKeyDown?.(event);
        if (event.defaultPrevented) return;
        // Escape takes the words away first; only an empty field lets it go on (a dialog closes).
        if (event.key === "Escape" && clearable && !event.nativeEvent.isComposing) {
          event.preventDefault();
          event.stopPropagation();
          change("");
          cue("close", { emphasis: "subtle", input: soundInput(event) });
        }
      }}
      action={
        clearable ? (
          <Tooltip label={clearLabel}>
            <IconButton
              variant="ghost"
              size="xs"
              label={clearLabel}
              className="eulen-search-field-clear"
              onClick={(event) => {
                // Clearing is heard as `close`, not as the press (15-sound.md §4).
                event.preventDefault();
                change("");
                cue("close", { emphasis: "subtle", input: soundInput(event) });
                // The button leaves with the words: the field keeps, or takes back, the focus.
                field.current?.focus();
              }}
            >
              <X strokeWidth={2} />
            </IconButton>
          </Tooltip>
        ) : null
      }
    />
  );
}
