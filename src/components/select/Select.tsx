import { Select as BaseSelect } from "@base-ui/react/select";
import { Check, ChevronDown, CircleAlert } from "lucide-react";
import { Fragment, type ReactNode, useId } from "react";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import { MenuRow } from "../menu/MenuRow";
import { SlidingHighlight } from "../menu/SlidingHighlight";
import "../menu/menu.css";
import "./select.css";

/**
 * Select: a form control for choosing one value from a list (docs/design/components/Select.md). Built
 * on Base UI Select (a button that opens a list of options, with typeahead, keyboard selection, focus
 * return and a hidden input for forms), drawn on the Dropdown's surface with its sliding highlight.
 */

export interface SelectOption {
  value: string;
  /** What the option says, in the list and in the trigger once chosen. */
  label: string;
  /** An icon before the label, hidden from assistive technology. */
  icon?: ReactNode;
  /** A second, quieter line under the label, shown in the list only. */
  description?: string;
  disabled?: boolean;
}

export interface SelectOptionGroup {
  /** A visible heading above the group's options, which also names the group. */
  label: string;
  options: readonly SelectOption[];
}

export const SELECT_SIZES = ["sm", "md", "lg"] as const;
export const SELECT_VARIANTS = ["outline", "secondary", "ghost"] as const;

/** Drawn heights of 32, 36 and 48 px; each answers to a 44 px tall hit area. */
export type SelectSize = (typeof SELECT_SIZES)[number];
/** `outline` for forms (the default); `secondary` filled; `ghost` for a toolbar or a sentence. */
export type SelectVariant = (typeof SELECT_VARIANTS)[number];

type SelectChangeDetails = BaseSelect.Root.ChangeEventDetails;
type SelectOpenDetails = BaseSelect.Root.OpenChangeEventDetails;

interface SelectOwnProps {
  /** The options, or groups of options (shown under their headings, divided by hairlines). */
  options: readonly (SelectOption | SelectOptionGroup)[];
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null, details: SelectChangeDetails) => void;
  /** Shown in the trigger while nothing is chosen. */
  placeholder?: string;
  /** Submits the value with a form under this name. */
  name?: string;
  required?: boolean;
  disabled?: boolean;
  /** Shows the value, which cannot be changed. */
  readOnly?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean, details: SelectOpenDetails) => void;
  variant?: SelectVariant;
  size?: SelectSize;
  /** Fills the width of its container. */
  fullWidth?: boolean;
  /** An icon at the start of the trigger. */
  leadingIcon?: ReactNode;
  /** A hint under the trigger. */
  description?: string;
  /** What is wrong and how to fix it, under the trigger. Marks the field invalid. */
  error?: string;
  /** The id of the trigger, for a label elsewhere on the page. */
  id?: string;
  className?: string;
}

/** A select is named by a visible `label` or, where the context labels it, `aria-label`. */
export type SelectProps = SelectOwnProps &
  ({ label: string; "aria-label"?: never } | { label?: never; "aria-label": string });

function isGroup(entry: SelectOption | SelectOptionGroup): entry is SelectOptionGroup {
  return "options" in entry;
}

function joinIds(...ids: (string | false | undefined)[]): string | undefined {
  const joined = ids.filter(Boolean).join(" ");
  return joined === "" ? undefined : joined;
}

const CHECK = <Check strokeWidth={2} />;

function OptionRow({ option }: { option: SelectOption }) {
  return (
    <BaseSelect.Item
      value={option.value}
      label={option.label}
      disabled={option.disabled === true}
      className="eulen-menu-item"
      data-rest=""
      data-described={option.description ? "" : undefined}
    >
      <MenuRow
        icon={option.icon}
        description={option.description}
        end={
          <BaseSelect.ItemIndicator className="eulen-menu-check">{CHECK}</BaseSelect.ItemIndicator>
        }
      >
        {option.label}
      </MenuRow>
    </BaseSelect.Item>
  );
}

/** A labeled select with its list, hint and error message. */
export function Select({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  name,
  required = false,
  disabled = false,
  readOnly = false,
  open,
  defaultOpen,
  onOpenChange,
  variant = "outline",
  size = "md",
  fullWidth = false,
  leadingIcon,
  description,
  error,
  id,
  className,
  label,
  "aria-label": ariaLabel,
}: SelectProps) {
  const reduced = useReducedMotion();
  const descriptionId = useId();
  const errorId = useId();
  const labelId = useId();
  const generatedTriggerId = useId();
  const triggerId = id ?? generatedTriggerId;
  const items = options.flatMap((entry) => (isGroup(entry) ? entry.options : [entry]));
  const invalid = error !== undefined && error !== "";

  return (
    <div
      className={["eulen-select", className].filter(Boolean).join(" ")}
      data-full-width={fullWidth ? "" : undefined}
    >
      <BaseSelect.Root<string>
        items={items.map((item) => ({ value: item.value, label: item.label }))}
        {...(value === undefined ? {} : { value })}
        {...(defaultValue === undefined ? {} : { defaultValue })}
        {...(open === undefined ? {} : { open })}
        {...(defaultOpen === undefined ? {} : { defaultOpen })}
        {...(name === undefined ? {} : { name })}
        required={required}
        disabled={disabled}
        readOnly={readOnly}
        // Non-modal, like the Dropdown: the page keeps scrolling, and a click outside closes it.
        modal={false}
        onValueChange={(next, details) => {
          onValueChange?.(next, details);
          if (details.reason === "item-press") cue("select");
        }}
        onOpenChange={(isOpen, details) => {
          // A read-only value is shown, not offered: the list stays closed, as the hidden chevron says.
          if (isOpen && readOnly) {
            details.cancel();
            return;
          }
          onOpenChange?.(isOpen, details);
          // Opening sounds like picking; closing is a quiet `close`. A choice that closes the list
          // plays its own `select`, which outranks the close (15-sound.md §5).
          if (details.isCanceled) return;
          if (isOpen) cue("select");
          else cue("close", { emphasis: "subtle" });
        }}
      >
        {label ? (
          // The label names the trigger through `aria-labelledby`, and a click on it focuses the
          // trigger without opening the list, as Base UI's own label does. A plain element is used
          // because with the list open, computing the trigger's name through Base UI's label element
          // crashed Playwright's Firefox (bisected 2026-12-01); the plain element does not.
          // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the trigger it focuses is the keyboard path.
          <div
            id={labelId}
            className="eulen-select-label"
            dir="auto"
            onClick={() => document.getElementById(triggerId)?.focus()}
          >
            {label}
          </div>
        ) : null}
        <BaseSelect.Trigger
          id={triggerId}
          className="eulen-select-trigger"
          data-variant={variant}
          data-size={size}
          data-full-width={fullWidth ? "" : undefined}
          data-reduced-motion={reduced ? "" : undefined}
          aria-label={ariaLabel}
          aria-labelledby={label ? labelId : undefined}
          aria-invalid={invalid || undefined}
          aria-required={required || undefined}
          aria-describedby={joinIds(description ? descriptionId : undefined, invalid && errorId)}
        >
          {leadingIcon ? (
            <span className="eulen-select-icon" aria-hidden="true">
              {leadingIcon}
            </span>
          ) : null}
          <BaseSelect.Value className="eulen-select-value" placeholder={placeholder} />
          <BaseSelect.Icon className="eulen-select-chevron">
            <ChevronDown strokeWidth={2} aria-hidden="true" />
          </BaseSelect.Icon>
        </BaseSelect.Trigger>
        <BaseSelect.Portal>
          <BaseSelect.Positioner
            className="eulen-menu-positioner"
            alignItemWithTrigger={false}
            side="bottom"
            align="start"
            sideOffset={6}
            collisionPadding={12}
          >
            <BaseSelect.Popup
              className="eulen-menu eulen-select-popup"
              data-reduced-motion={reduced ? "" : undefined}
              data-moving-highlight={reduced ? undefined : ""}
            >
              {reduced ? null : <SlidingHighlight />}
              <BaseSelect.List className="eulen-select-list">
                {options.map((entry, index) =>
                  isGroup(entry) ? (
                    <Fragment key={`group-${entry.label}`}>
                      {index > 0 ? <BaseSelect.Separator className="eulen-menu-separator" /> : null}
                      <BaseSelect.Group className="eulen-menu-group">
                        <BaseSelect.GroupLabel className="eulen-menu-label">
                          {entry.label}
                        </BaseSelect.GroupLabel>
                        {entry.options.map((option) => (
                          <OptionRow key={option.value} option={option} />
                        ))}
                      </BaseSelect.Group>
                    </Fragment>
                  ) : (
                    <OptionRow key={entry.value} option={entry} />
                  ),
                )}
              </BaseSelect.List>
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </BaseSelect.Portal>
      </BaseSelect.Root>
      {description ? (
        <p id={descriptionId} className="eulen-select-message" dir="auto">
          {description}
        </p>
      ) : null}
      {invalid ? (
        <p id={errorId} className="eulen-select-message" data-error="">
          <CircleAlert className="eulen-select-message-icon" strokeWidth={2} aria-hidden="true" />
          <span dir="auto">{error}</span>
        </p>
      ) : null}
    </div>
  );
}
