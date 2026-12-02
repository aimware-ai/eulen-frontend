import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { CheckboxGroup as BaseCheckboxGroup } from "@base-ui/react/checkbox-group";
import { type ReactNode, type Ref, useId, useMemo, useState } from "react";
import { cue } from "../../lib/sound/sound";
import {
  ChoiceFrame,
  ChoiceGroupContext,
  type ChoiceLabelPosition,
  type ChoiceSize,
  useChoiceGroup,
} from "../choice/Choice";
import { FieldMessages, joinIds, ReadOnlyNote } from "../field/Field";

/**
 * Checkbox: a setting that is on or off, alone or among several (docs/design/components/Checkbox.md).
 * Built on Base UI Checkbox and CheckboxGroup (a `checkbox` with a native input for forms, the mixed
 * state, and a parent that ticks every box of its group). It fills with ink, then draws its check.
 */

type CheckedChangeDetails = BaseCheckbox.Root.ChangeEventDetails;

interface CheckboxOwnProps {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean, details: CheckedChangeDetails) => void;
  /** Some, not all: shows a dash, and reads as "mixed". */
  indeterminate?: boolean;
  /** Inside a `CheckboxGroup` with `allValues`: ticks or clears every box, and shows a dash for some. */
  parent?: boolean;
  /** What this box adds to its group's value, and what a form submits when it is ticked. */
  value?: string;
  /** Submits with a form under this name. Inside a group, the group's `name` is used. */
  name?: string;
  required?: boolean;
  disabled?: boolean;
  /** Shows the state, which cannot be changed. */
  readOnly?: boolean;
  /** A second, quieter line under the label. */
  description?: ReactNode;
  /** What is wrong and how to fix it, under a lone box (a group shows its own). Marks it invalid. */
  error?: string;
  size?: ChoiceSize;
  /** Where the label sits: after the box (`end`) or before it, the box at the row's end (`start`). */
  labelPosition?: ChoiceLabelPosition;
  /** An icon before the words, for cards. Hidden from assistive technology. */
  icon?: ReactNode;
  /** The id of the native input, for a label elsewhere on the page. */
  id?: string;
  className?: string;
  inputRef?: Ref<HTMLInputElement>;
}

/**
 * A checkbox is named by a visible `label` or, where the context labels it, `aria-label`. A description
 * sits under a visible label, so a box without one takes none.
 */
export type CheckboxProps = CheckboxOwnProps &
  (
    | { label: ReactNode; "aria-label"?: never }
    | { label?: never; "aria-label": string; description?: never }
  );

/** Lucide's check (ISC), drawn from its short stroke the way a hand draws it. */
const CHECK_PATH = "M4 12l5 5L20 6";
/** Lucide's minus. */
const DASH_PATH = "M5 12h14";

/** The check and the dash, each drawn along its own length; only the one the state asks for shows. */
const MARKS = (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path className="eulen-checkbox-mark eulen-checkbox-check" d={CHECK_PATH} pathLength={1} />
    <path className="eulen-checkbox-mark eulen-checkbox-dash" d={DASH_PATH} pathLength={1} />
  </svg>
);

/** A checkbox with its label, alone or in a `CheckboxGroup`. */
export function Checkbox({
  checked,
  defaultChecked,
  onCheckedChange,
  indeterminate = false,
  parent = false,
  value,
  name,
  required = false,
  disabled,
  readOnly = false,
  description,
  error,
  size,
  labelPosition = "end",
  icon,
  id,
  className,
  inputRef,
  label,
  "aria-label": ariaLabel,
}: CheckboxProps) {
  const group = useChoiceGroup();
  const labelId = useId();
  const descriptionId = useId();
  const errorId = useId();
  const readOnlyId = useId();
  const drawnSize = size ?? group?.size ?? "md";
  const invalid = error !== undefined && error !== "";
  const labelled = label !== undefined && label !== null && label !== "";

  const control = (
    <BaseCheckbox.Root
      {...(checked === undefined ? {} : { checked })}
      {...(defaultChecked === undefined ? {} : { defaultChecked })}
      {...(value === undefined ? {} : { value })}
      {...(id === undefined ? {} : { id })}
      {...(disabled === undefined ? {} : { disabled })}
      name={name ?? group?.name}
      indeterminate={indeterminate}
      parent={parent}
      required={required}
      readOnly={readOnly}
      inputRef={inputRef}
      className="eulen-choice-box eulen-checkbox"
      data-size={drawnSize}
      data-standalone={labelled ? undefined : ""}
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
        // A box the student ticks or clears sounds `toggle`, going back when it turns off
        // (15-sound.md §4). Boxes a parent changes stay quiet: the parent's own toggle is the sound.
        if (!details.isCanceled) cue("toggle", { direction: next ? "forward" : "back" });
      }}
    >
      <BaseCheckbox.Indicator keepMounted className="eulen-checkbox-indicator">
        {MARKS}
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );

  return (
    <div
      className={["eulen-choice-field", labelled ? undefined : className].filter(Boolean).join(" ")}
    >
      {labelled ? (
        <ChoiceFrame
          layout={group?.layout ?? "inline"}
          size={drawnSize}
          labelPosition={labelPosition}
          label={label}
          labelId={labelId}
          description={description}
          descriptionId={descriptionId}
          icon={icon}
          control={control}
          className={className}
        />
      ) : (
        control
      )}
      {readOnly ? <ReadOnlyNote id={readOnlyId} /> : null}
      <FieldMessages error={error} errorId={errorId} descriptionId={descriptionId} />
    </div>
  );
}

export const CHECKBOX_GROUP_VARIANTS = ["list", "cards"] as const;

/** `list`: rows under the legend (the default); `cards`: a grid of bordered cards. */
export type CheckboxGroupVariant = (typeof CHECKBOX_GROUP_VARIANTS)[number];

type GroupChangeDetails = BaseCheckboxGroup.ChangeEventDetails;

interface CheckboxGroupOwnProps {
  /** The values of the ticked boxes. */
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[], details: GroupChangeDetails) => void;
  /** Every child box's value, for a `parent` box that ticks them all. */
  allValues?: string[];
  /** The name every box submits under. */
  name?: string;
  disabled?: boolean;
  /** A hint under the group, read as its description. */
  description?: ReactNode;
  /** What is wrong and how to fix it, under the group. Marks the group invalid. */
  error?: string;
  /** `vertical` (the default) or `horizontal`, wrapping when it runs out of room. */
  orientation?: "vertical" | "horizontal";
  size?: ChoiceSize;
  variant?: CheckboxGroupVariant;
  className?: string;
  children: ReactNode;
}

/** A group is named by a visible `legend` or, where the context names it, `aria-label`. */
export type CheckboxGroupProps = CheckboxGroupOwnProps &
  ({ legend: string; "aria-label"?: never } | { legend?: never; "aria-label": string });

/** Several checkboxes under one legend, with one hint and one error. */
export function CheckboxGroup({
  value,
  defaultValue,
  onValueChange,
  allValues,
  name,
  disabled = false,
  description,
  error,
  orientation = "vertical",
  size,
  variant = "list",
  className,
  children,
  legend,
  "aria-label": ariaLabel,
}: CheckboxGroupProps) {
  const legendId = useId();
  const descriptionId = useId();
  const errorId = useId();
  const invalid = error !== undefined && error !== "";
  // Base UI's parent box needs the group's value in hand, so an uncontrolled group keeps it here.
  const [own, setOwn] = useState<string[]>(defaultValue ?? []);
  const current = value ?? own;
  const context = useMemo(
    () => ({ size, layout: variant === "cards" ? ("card" as const) : ("inline" as const), name }),
    [size, variant, name],
  );

  return (
    <BaseCheckboxGroup
      render={<fieldset />}
      value={current}
      {...(allValues === undefined ? {} : { allValues })}
      onValueChange={(next, details) => {
        if (value === undefined) setOwn(next);
        onValueChange?.(next, details);
      }}
      disabled={disabled}
      className={["eulen-choice-group", className].filter(Boolean).join(" ")}
      data-orientation={orientation}
      data-variant={variant}
      data-invalid={invalid ? "" : undefined}
      aria-label={ariaLabel}
      aria-labelledby={legend ? legendId : undefined}
      aria-describedby={joinIds(description ? descriptionId : undefined, invalid && errorId)}
    >
      {legend ? (
        <div id={legendId} className="eulen-field-label" dir="auto">
          {legend}
        </div>
      ) : null}
      <ChoiceGroupContext value={context}>
        <div className="eulen-choice-items">{children}</div>
      </ChoiceGroupContext>
      <FieldMessages
        description={description}
        descriptionId={descriptionId}
        error={error}
        errorId={errorId}
      />
    </BaseCheckboxGroup>
  );
}
