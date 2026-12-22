import { Combobox as BaseCombobox } from "@base-ui/react/combobox";
import { Check, ChevronDown, X } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { matchesAll } from "../../lib/text/fold";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import { remToPx } from "../../lib/layout/scale";
import { FieldMessages, joinIds } from "../field/Field";
import "../field/field.css";
import { MenuRow } from "../menu/MenuRow";
import "../menu/menu.css";
import "./combobox.css";

/**
 * Combobox: one value from a long list, found by typing (docs/design/components/Combobox.md). Built on
 * Base UI Combobox (an input that filters a list, with keyboard selection, `aria-activedescendant` and
 * focus return), drawn on the Dropdown's surface. Typing matches every word against each option's names
 * in both languages, folded as the server folds them (`lib/text/fold.ts`).
 */

export interface ComboboxOption {
  value: string;
  /** What the option says, in the list and in the input once chosen. */
  label: string;
  /** A second, quieter line under the label, in the list only. */
  description?: string | undefined;
  /** A mark before the label, in the list and in the field once chosen. Decorative. */
  icon?: ReactNode;
  /** Other names the option is found by, such as its name in the other language. */
  keywords?: readonly string[] | undefined;
}

interface ComboboxOwnProps {
  options: readonly ComboboxOption[];
  /** The chosen option's value, or null for none. */
  value: string | null;
  onValueChange: (value: string | null) => void;
  /** Shown in the input while nothing is chosen. */
  placeholder?: string;
  /** Said in the list when nothing matches what was typed. */
  empty: string;
  /** The clear button's accessible name; without it the choice cannot be cleared here. */
  clearLabel?: string;
  disabled?: boolean;
  description?: string;
  error?: string;
  className?: string;
}

/** Named by a visible `label`, or by `aria-label` where the context labels it. */
export type ComboboxProps = ComboboxOwnProps &
  ({ label: string; "aria-label"?: never } | { label?: never; "aria-label": string });

const CHECK = <Check strokeWidth={2} />;

export function Combobox({
  options,
  value,
  onValueChange,
  placeholder,
  empty,
  clearLabel,
  disabled = false,
  description,
  error,
  className,
  label,
  "aria-label": ariaLabel,
}: ComboboxProps) {
  const reduced = useReducedMotion();
  const inputId = useId();
  const labelId = useId();
  const descriptionId = useId();
  const errorId = useId();
  const invalid = error !== undefined && error !== "";
  const selected = options.find((option) => option.value === value) ?? null;
  // The choice as Base UI is given it: the same object until the choice or its name changes. A new object
  // for the same choice, as when the options arrive, would write its name over what is being typed.
  const [held, setHeld] = useState(selected);
  if (held?.value !== selected?.value || held?.label !== selected?.label) setHeld(selected);

  return (
    <div className={["eulen-combobox", className].filter(Boolean).join(" ")}>
      <BaseCombobox.Root<ComboboxOption>
        items={options}
        value={held}
        onValueChange={(next) => {
          onValueChange(next?.value ?? null);
          if (next !== null) cue("select");
        }}
        itemToStringLabel={(option) => option.label}
        isItemEqualToValue={(option, other) => option.value === other.value}
        filter={(option, query) =>
          matchesAll(query, [option.label, ...(option.keywords ?? []), option.description ?? ""])
        }
        disabled={disabled}
        // Non-modal, like the Select: the page stays reachable while the list is open.
        modal={false}
      >
        {label ? (
          <label id={labelId} htmlFor={inputId} className="eulen-field-label" dir="auto">
            {label}
          </label>
        ) : null}
        <div className="eulen-combobox-field" data-invalid={invalid ? "" : undefined}>
          {selected?.icon ? (
            <span className="eulen-combobox-icon" aria-hidden="true">
              {selected.icon}
            </span>
          ) : null}
          <BaseCombobox.Input
            id={inputId}
            className="eulen-combobox-input"
            placeholder={placeholder}
            dir="auto"
            aria-label={ariaLabel}
            // Named by reference: while the list is open everything outside it, the label
            // included, is hidden from assistive technology, and a referenced label still names.
            aria-labelledby={label ? labelId : undefined}
            aria-invalid={invalid || undefined}
            aria-describedby={joinIds(description ? descriptionId : undefined, invalid && errorId)}
          />
          {clearLabel !== undefined && selected !== null ? (
            <BaseCombobox.Clear className="eulen-combobox-button" aria-label={clearLabel}>
              <X strokeWidth={2} aria-hidden="true" />
            </BaseCombobox.Clear>
          ) : null}
          <BaseCombobox.Trigger className="eulen-combobox-button" tabIndex={-1} aria-hidden="true">
            <ChevronDown strokeWidth={2} aria-hidden="true" />
          </BaseCombobox.Trigger>
        </div>
        <BaseCombobox.Portal>
          <BaseCombobox.Positioner
            className="eulen-menu-positioner"
            side="bottom"
            align="start"
            sideOffset={remToPx(0.375)}
            collisionPadding={remToPx(0.75)}
          >
            <BaseCombobox.Popup
              className="eulen-menu eulen-combobox-popup"
              data-reduced-motion={reduced ? "" : undefined}
            >
              <BaseCombobox.Empty className="eulen-combobox-empty" dir="auto">
                {empty}
              </BaseCombobox.Empty>
              <BaseCombobox.List className="eulen-combobox-list">
                {(option: ComboboxOption) => (
                  <BaseCombobox.Item
                    key={option.value}
                    value={option}
                    className="eulen-menu-item"
                    data-rest=""
                    data-described={option.description ? "" : undefined}
                  >
                    <MenuRow
                      icon={option.icon}
                      description={option.description}
                      end={
                        <BaseCombobox.ItemIndicator className="eulen-menu-check">
                          {CHECK}
                        </BaseCombobox.ItemIndicator>
                      }
                    >
                      {option.label}
                    </MenuRow>
                  </BaseCombobox.Item>
                )}
              </BaseCombobox.List>
            </BaseCombobox.Popup>
          </BaseCombobox.Positioner>
        </BaseCombobox.Portal>
      </BaseCombobox.Root>
      <FieldMessages
        description={description}
        descriptionId={descriptionId}
        error={invalid ? error : undefined}
        errorId={errorId}
      />
    </div>
  );
}
