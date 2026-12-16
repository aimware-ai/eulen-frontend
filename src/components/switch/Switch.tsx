import { Switch as BaseSwitch } from "@base-ui/react/switch";
import { createContext, type ReactNode, type Ref, use, useId, useMemo } from "react";
import { cue } from "../../lib/sound/sound";
import { ChoiceFrame, type ChoiceLabelPosition } from "../choice/Choice";
import { FieldMessages, joinIds, ReadOnlyNote } from "../field/Field";
import "../choice/choice.css";
import "./switch.css";

/**
 * Switch: a setting that is on or off and applies at once (docs/design/components/Switch.md). Built on
 * Base UI Switch (a `switch` with a hidden native input for forms). The thumb travels and lands with a
 * small bounce; the track fills with ink when it is on.
 */

export const SWITCH_SIZES = ["sm", "md", "lg"] as const;

/** Tracks of 1.75 × 1, 2.25 × 1.25 and 2.75 × 1.5 rem; every row stays 44 px tall. */
export type SwitchSize = (typeof SWITCH_SIZES)[number];

export type SwitchChangeDetails = BaseSwitch.Root.ChangeEventDetails;

interface SwitchGroupContextValue {
  size: SwitchSize | undefined;
  name: string | undefined;
  disabled: boolean;
}

const SwitchGroupContext = createContext<SwitchGroupContextValue | null>(null);

interface SwitchOwnProps {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean, details: SwitchChangeDetails) => void;
  /** What a form submits under `name` while the switch is on. "on" by default, as a native input. */
  value?: string;
  /** Submits with a form under this name. Inside a `SwitchGroup`, the group's `name` by default. */
  name?: string;
  required?: boolean;
  disabled?: boolean;
  /** Shows the state, which cannot be changed. */
  readOnly?: boolean;
  /** A second, quieter line under the label. */
  description?: ReactNode;
  /** What is wrong and how to fix it, under the switch. Marks it invalid. */
  error?: string;
  /** The track and the thumb scale together. `md` by default, or the group's. */
  size?: SwitchSize;
  /** Where the label sits: after the switch (`end`) or before it, the switch at the row's end (`start`). */
  labelPosition?: ChoiceLabelPosition;
  /** An icon inside the thumb while the switch is on. Hidden from assistive technology. */
  checkedIcon?: ReactNode;
  /** An icon inside the thumb while the switch is off. Hidden from assistive technology. */
  uncheckedIcon?: ReactNode;
  /** The id of the hidden native input, for a label elsewhere on the page. */
  id?: string;
  className?: string;
  inputRef?: Ref<HTMLInputElement>;
}

/**
 * A switch is named by a visible `label` or, where the context labels it, `aria-label`. A description
 * sits under a visible label, so a switch without one takes none.
 */
export type SwitchProps = SwitchOwnProps &
  (
    | { label: ReactNode; "aria-label"?: never }
    | { label?: never; "aria-label": string; description?: never }
  );

/** A switch with its label, alone or in a `SwitchGroup`. */
export function Switch({
  checked,
  defaultChecked,
  onCheckedChange,
  value,
  name,
  required = false,
  disabled,
  readOnly = false,
  description,
  error,
  size,
  labelPosition = "end",
  checkedIcon,
  uncheckedIcon,
  id,
  className,
  inputRef,
  label,
  "aria-label": ariaLabel,
}: SwitchProps) {
  const group = use(SwitchGroupContext);
  const labelId = useId();
  const descriptionId = useId();
  const errorId = useId();
  const readOnlyId = useId();
  const drawnSize = size ?? group?.size ?? "md";
  const invalid = error !== undefined && error !== "";
  const labelled = label !== undefined && label !== null && label !== "";
  const hasIcons = checkedIcon !== undefined || uncheckedIcon !== undefined;

  const control = (
    <BaseSwitch.Root
      {...(checked === undefined ? {} : { checked })}
      {...(defaultChecked === undefined ? {} : { defaultChecked })}
      {...(value === undefined ? {} : { value })}
      {...(id === undefined ? {} : { id })}
      name={name ?? group?.name}
      // A disabled group disables every switch in it, as its fieldset disables their inputs.
      disabled={disabled === true || group?.disabled === true}
      required={required}
      readOnly={readOnly}
      inputRef={inputRef}
      className="eulen-switch"
      data-size={drawnSize}
      data-standalone={labelled ? undefined : ""}
      data-icons={hasIcons ? "" : undefined}
      aria-label={ariaLabel}
      aria-labelledby={labelled ? labelId : undefined}
      aria-describedby={joinIds(
        description ? descriptionId : undefined,
        invalid && errorId,
        readOnly && readOnlyId,
      )}
      aria-invalid={invalid || undefined}
      onCheckedChange={(next, details) => {
        onCheckedChange?.(next, details);
        // `toggle`, going back when it turns off (15-sound.md §4).
        if (!details.isCanceled) cue("toggle", { direction: next ? "forward" : "back" });
      }}
    >
      <BaseSwitch.Thumb className="eulen-switch-thumb">
        {hasIcons ? (
          <>
            <span className="eulen-switch-icon" data-when="on" aria-hidden="true">
              {checkedIcon}
            </span>
            <span className="eulen-switch-icon" data-when="off" aria-hidden="true">
              {uncheckedIcon}
            </span>
          </>
        ) : null}
      </BaseSwitch.Thumb>
    </BaseSwitch.Root>
  );

  return (
    <div
      className={["eulen-choice-field", labelled ? undefined : className].filter(Boolean).join(" ")}
    >
      {labelled ? (
        <ChoiceFrame
          layout="inline"
          size={drawnSize === "sm" ? "sm" : "md"}
          labelPosition={labelPosition}
          label={label}
          labelId={labelId}
          description={description}
          descriptionId={descriptionId}
          icon={undefined}
          control={control}
          className={["eulen-switch-row", className].filter(Boolean).join(" ")}
        />
      ) : (
        control
      )}
      {readOnly ? <ReadOnlyNote id={readOnlyId} /> : null}
      <FieldMessages error={error} errorId={errorId} descriptionId={descriptionId} />
    </div>
  );
}

interface SwitchGroupOwnProps {
  /** The name every switch submits under, unless a switch names itself. */
  name?: string;
  /** Turns off every switch in the group. */
  disabled?: boolean;
  /** A hint under the group, read as its description. */
  description?: ReactNode;
  /** What is wrong and how to fix it, under the group. Marks the group invalid. */
  error?: string;
  /** `vertical` (the default) or `horizontal`, wrapping when it runs out of room. */
  orientation?: "vertical" | "horizontal";
  size?: SwitchSize;
  className?: string;
  children: ReactNode;
}

/** A group is named by a visible `legend` or, where the context names it, `aria-label`. */
export type SwitchGroupProps = SwitchGroupOwnProps &
  ({ legend: string; "aria-label"?: never } | { legend?: never; "aria-label": string });

/** Several switches under one legend, with one hint and one error. Each switch keeps its own state. */
export function SwitchGroup({
  name,
  disabled = false,
  description,
  error,
  orientation = "vertical",
  size,
  className,
  children,
  legend,
  "aria-label": ariaLabel,
}: SwitchGroupProps) {
  const legendId = useId();
  const descriptionId = useId();
  const errorId = useId();
  const invalid = error !== undefined && error !== "";
  const context = useMemo(() => ({ size, name, disabled }), [size, name, disabled]);

  return (
    <fieldset
      className={["eulen-choice-group", "eulen-switch-group", className].filter(Boolean).join(" ")}
      data-orientation={orientation}
      data-invalid={invalid ? "" : undefined}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-labelledby={legend ? legendId : undefined}
      aria-describedby={joinIds(description ? descriptionId : undefined, invalid && errorId)}
    >
      {legend ? (
        <div id={legendId} className="eulen-field-label" dir="auto">
          {legend}
        </div>
      ) : null}
      <SwitchGroupContext value={context}>
        <div className="eulen-choice-items">{children}</div>
      </SwitchGroupContext>
      <FieldMessages
        description={description}
        descriptionId={descriptionId}
        error={error}
        errorId={errorId}
      />
    </fieldset>
  );
}
