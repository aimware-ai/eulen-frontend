import { Radio as BaseRadio } from "@base-ui/react/radio";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import { type ReactNode, type Ref, useEffect, useId, useMemo, useRef } from "react";
import { cue } from "../../lib/sound/sound";
import {
  ChoiceFrame,
  ChoiceGroupContext,
  type ChoiceLabelPosition,
  type ChoiceSize,
  useChoiceGroup,
} from "../choice/Choice";
import { FieldMessages, joinIds, ReadOnlyNote } from "../field/Field";
import { ItemHighlight } from "../highlight/ItemHighlight";

/**
 * Radio: one choice among a few, all in view (docs/design/components/Radio.md). Built on Base UI
 * RadioGroup and Radio (a `radiogroup` of `radio`s, one tab stop, arrow keys that move and choose, and
 * native inputs for forms). The circle fills with ink, then its dot lands.
 */

export const RADIO_GROUP_VARIANTS = ["list", "cards", "rows"] as const;

/**
 * `list`: radios beside their words (the default); `cards`: a grid of bordered cards; `rows`: list rows
 * on the Dropdown's row, the radio at the row's end, for a choice that reads like a menu.
 */
export type RadioGroupVariant = (typeof RADIO_GROUP_VARIANTS)[number];

type ValueChangeDetails = BaseRadioGroup.ChangeEventDetails;

interface RadioGroupOwnProps {
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string, details: ValueChangeDetails) => void;
  /** Submits the chosen value with a form under this name. */
  name?: string;
  required?: boolean;
  disabled?: boolean;
  /** Shows the choice, which cannot be changed. */
  readOnly?: boolean;
  /** A hint under the group, read as its description. */
  description?: ReactNode;
  /** What is wrong and how to fix it, under the group. Marks the group invalid. */
  error?: string;
  /** `vertical` (the default) or `horizontal`, wrapping when it runs out of room. */
  orientation?: "vertical" | "horizontal";
  size?: ChoiceSize;
  variant?: RadioGroupVariant;
  className?: string;
  inputRef?: Ref<HTMLInputElement>;
  children: ReactNode;
}

/** A group is named by a visible `legend` or, where the context names it, `aria-label`. */
export type RadioGroupProps = RadioGroupOwnProps &
  ({ legend: string; "aria-label"?: never } | { legend?: never; "aria-label": string });

/** Every radio of the group, in the order the student meets them. */
function radiosOf(group: HTMLElement | null): string[] {
  if (!group) return [];
  return Array.from(group.querySelectorAll<HTMLElement>("[data-radio-value]")).map(
    (radio) => radio.dataset.radioValue ?? "",
  );
}

/** A row the pointer can light: one that can be chosen, not disabled or read only. */
function changeable(row: HTMLElement): boolean {
  return row.querySelector(".eulen-choice-box:is([data-disabled], [data-readonly])") === null;
}

/** A few choices under one legend, with one hint and one error; exactly one can be chosen. */
export function RadioGroup({
  value,
  defaultValue,
  onValueChange,
  name,
  required = false,
  disabled = false,
  readOnly = false,
  description,
  error,
  orientation = "vertical",
  size,
  variant = "list",
  className,
  inputRef,
  children,
  legend,
  "aria-label": ariaLabel,
}: RadioGroupProps) {
  // Base UI types its root as a <div>; it renders the <fieldset> given to it, read here as an element.
  const group = useRef<HTMLElement | null>(null);
  const legendId = useId();
  const descriptionId = useId();
  const errorId = useId();
  const invalid = error !== undefined && error !== "";
  // The choice before this one, so the cue can say which way the choice moved.
  const previous = useRef<string | null>(value ?? defaultValue ?? null);
  useEffect(() => {
    if (value !== undefined) previous.current = value;
  }, [value]);
  const context = useMemo(
    () => ({
      size,
      layout:
        variant === "cards"
          ? ("card" as const)
          : variant === "rows"
            ? ("row" as const)
            : ("inline" as const),
      name: undefined,
      readOnly,
    }),
    [size, variant, readOnly],
  );

  return (
    <BaseRadioGroup<string | null>
      ref={(node: HTMLElement | null) => {
        group.current = node;
      }}
      render={<fieldset />}
      {...(value === undefined ? {} : { value })}
      {...(defaultValue === undefined ? {} : { defaultValue })}
      {...(name === undefined ? {} : { name })}
      required={required}
      disabled={disabled}
      readOnly={readOnly}
      inputRef={inputRef}
      onValueChange={(next, details) => {
        // A student can only choose a radio, never clear the choice, so there is always a value.
        if (next === null) return;
        onValueChange?.(next, details);
        if (details.isCanceled) return;
        // `select`, forward or back by where the choice moved from (15-sound.md §4).
        const order = radiosOf(group.current);
        const from = previous.current === null ? -1 : order.indexOf(previous.current);
        cue("select", { direction: order.indexOf(next) < from ? "back" : "forward" });
        // A controlled choice is remembered when the page takes it (the effect above).
        if (value === undefined) previous.current = next;
      }}
      className={["eulen-choice-group", className].filter(Boolean).join(" ")}
      data-orientation={orientation}
      data-variant={variant}
      data-invalid={invalid ? "" : undefined}
      aria-label={ariaLabel}
      aria-labelledby={legend ? legendId : undefined}
      aria-describedby={joinIds(description ? descriptionId : undefined, invalid && errorId)}
      aria-required={required || undefined}
      aria-invalid={invalid || undefined}
    >
      {legend ? (
        <div id={legendId} className="eulen-field-label" dir="auto">
          {legend}
        </div>
      ) : null}
      <ChoiceGroupContext value={context}>
        <div className="eulen-choice-items">
          {variant === "rows" ? (
            <ItemHighlight
              items=".eulen-choice"
              pointable={changeable}
              className="eulen-choice-highlight"
            />
          ) : null}
          {children}
        </div>
      </ChoiceGroupContext>
      <FieldMessages
        description={description}
        descriptionId={descriptionId}
        error={error}
        errorId={errorId}
      />
    </BaseRadioGroup>
  );
}

interface RadioOwnProps {
  value: string;
  /** A second, quieter line under the label. */
  description?: ReactNode;
  /** This choice alone is unavailable. */
  disabled?: boolean;
  /** This choice alone cannot be changed. */
  readOnly?: boolean;
  size?: ChoiceSize;
  /** Where the label sits: after the radio (`end`) or before it, the radio at the row's end (`start`). */
  labelPosition?: ChoiceLabelPosition;
  /** An icon before the words, for cards and list rows. Hidden from assistive technology. */
  icon?: ReactNode;
  className?: string;
}

/**
 * A radio is named by a visible `label` or, where the context labels it, `aria-label`. A description
 * sits under a visible label, so a radio without one takes none.
 */
export type RadioProps = RadioOwnProps &
  (
    | { label: ReactNode; "aria-label"?: never }
    | { label?: never; "aria-label": string; description?: never }
  );

/** One choice of a `RadioGroup`, with its label. */
export function Radio({
  value,
  description,
  disabled,
  readOnly,
  size,
  labelPosition = "end",
  icon,
  className,
  label,
  "aria-label": ariaLabel,
}: RadioProps) {
  const group = useChoiceGroup();
  const labelId = useId();
  const descriptionId = useId();
  const readOnlyId = useId();
  const drawnSize = size ?? group?.size ?? "md";
  const labelled = label !== undefined && label !== null && label !== "";
  // A choice is read only on its own or with its whole group.
  const locked = readOnly === true || group?.readOnly === true;

  const control = (
    <BaseRadio.Root
      value={value}
      {...(disabled === undefined ? {} : { disabled })}
      {...(readOnly === undefined ? {} : { readOnly })}
      className="eulen-choice-box eulen-radio"
      data-size={drawnSize}
      data-radio-value={value}
      data-standalone={labelled ? undefined : ""}
      aria-label={ariaLabel}
      aria-labelledby={labelled ? labelId : undefined}
      aria-describedby={joinIds(description ? descriptionId : undefined, locked && readOnlyId)}
    >
      <BaseRadio.Indicator keepMounted className="eulen-radio-dot" />
    </BaseRadio.Root>
  );

  if (!labelled) {
    return (
      <div className={["eulen-choice-field", className].filter(Boolean).join(" ")}>
        {control}
        {locked ? <ReadOnlyNote id={readOnlyId} /> : null}
      </div>
    );
  }
  return (
    <div className="eulen-choice-field">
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
      {locked ? <ReadOnlyNote id={readOnlyId} /> : null}
    </div>
  );
}
