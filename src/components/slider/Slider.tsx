import { Slider as BaseSlider } from "@base-ui/react/slider";
import { type ReactNode, useId, useMemo, useRef } from "react";
import { useIntl } from "react-intl";
import { cue } from "../../lib/sound/sound";
import { FieldMessages } from "../field/Field";
import "../field/field.css";
import "./slider.css";

/**
 * Slider: a value, or a range, picked by feel (docs/design/components/Slider.md). Built on Base UI
 * Slider (one native range input per thumb, the keys of the WAI-ARIA slider pattern, pointer dragging and
 * a press on the track). The label sits above the track with the live value at its end, formatted in the
 * interface's locale and digits.
 */

export const SLIDER_SIZES = ["sm", "md", "lg"] as const;

/**
 * Capsules 16, 20 and 24 px tall, as the Switch's, with rounded-rectangle thumbs of 15 × 10, 21 × 14
 * and 27 × 18 px inside them; every thumb answers to 44 × 44 px.
 */
export type SliderSize = (typeof SLIDER_SIZES)[number];

export type SliderChangeDetails = BaseSlider.Root.ChangeEventDetails;
export type SliderCommitDetails = BaseSlider.Root.CommitEventDetails;

/** One number, or one per thumb for a range (in order, lowest first). */
export type SliderValue = number | readonly number[];

/** The value a change reports: a number for a single thumb, one per thumb for a range (as Base UI). */
export type SliderOutput<Value extends SliderValue> = Value extends number ? number : Value;

interface SliderOwnProps<Value extends SliderValue> {
  value?: Value;
  defaultValue?: Value;
  /** Every change, while dragging too. */
  onValueChange?: (value: SliderOutput<Value>, details: SliderChangeDetails) => void;
  /** Once a drag ends, a press on the track lands or a key moves the thumb. */
  onValueCommitted?: (value: SliderOutput<Value>, details: SliderCommitDetails) => void;
  /** 0 by default. */
  min?: number;
  /** 100 by default. */
  max?: number;
  /** What an arrow key, and each notch of a drag, moves. 1 by default. */
  step?: number;
  /** What Page Up, Page Down and Shift with an arrow key move. Ten steps by default. */
  largeStep?: number;
  /** In a range, the least number of steps kept between the thumbs. */
  minStepsBetweenValues?: number;
  size?: SliderSize;
  /** `horizontal` (the default) or `vertical`, which runs from the bottom up. */
  orientation?: "horizontal" | "vertical";
  /** How the value is written: a percentage, a unit, a currency, in the interface's digits. */
  format?: Intl.NumberFormatOptions;
  /** The live value at the end of the label line; shown by default when there is a visible label. */
  showValue?: boolean;
  /**
   * Writes a value in the page's own words ("Medium" for 2), for the value line and for each thumb as
   * it is read; `format` writes it otherwise.
   */
  getValueText?: (value: number, index: number) => string;
  /** Names each thumb of a range; by default the label with "minimum" or "maximum". */
  getThumbLabel?: (index: number) => string;
  /** A hint under the track, read as the slider's description. */
  description?: ReactNode;
  /** Submits the value with a form under this name (a range submits one value per thumb). */
  name?: string;
  disabled?: boolean;
  className?: string;
}

/** A slider is named by a visible `label` or, where the context labels it, `aria-label`. */
export type SliderProps<Value extends SliderValue = SliderValue> = SliderOwnProps<Value> &
  ({ label: string; "aria-label"?: never } | { label?: never; "aria-label": string });

function asArray(value: SliderValue | undefined): readonly number[] | undefined {
  if (value === undefined) return undefined;
  return typeof value === "number" ? [value] : value;
}

/** A labeled slider, for one value or a range. */
export function Slider<Value extends SliderValue = number>({
  value,
  defaultValue,
  onValueChange,
  onValueCommitted,
  min = 0,
  max = 100,
  step = 1,
  largeStep,
  minStepsBetweenValues,
  size = "md",
  orientation = "horizontal",
  format,
  showValue,
  getValueText,
  getThumbLabel,
  description,
  name,
  disabled = false,
  className,
  label,
  "aria-label": ariaLabel,
}: SliderProps<Value>) {
  const intl = useIntl();
  const descriptionId = useId();
  const errorId = useId();
  const accessibleName = label ?? ariaLabel;
  const thumbs = (asArray(value) ?? asArray(defaultValue) ?? [min]).length;
  const range = thumbs > 1;
  const formatter = useMemo(
    () => new Intl.NumberFormat(intl.locale, format),
    [intl.locale, format],
  );
  // The value each thumb held, so a step's sound can say which way it went.
  const previous = useRef<readonly number[]>(asArray(value) ?? asArray(defaultValue) ?? [min]);

  const thumbLabel = (index: number): string => {
    if (getThumbLabel) return getThumbLabel(index);
    if (!range) return accessibleName;
    return intl.formatMessage(
      { id: index === 0 ? "slider.thumb.min" : "slider.thumb.max" },
      { label: accessibleName },
    );
  };

  const written = (values: readonly number[]): string => {
    const [first = min, second] = values;
    if (getValueText) {
      return second === undefined
        ? getValueText(first, 0)
        : intl.formatMessage(
            { id: "slider.range.value" },
            { start: getValueText(first, 0), end: getValueText(second, 1) },
          );
    }
    return second === undefined ? formatter.format(first) : formatter.formatRange(first, second);
  };

  const visibleValue = showValue ?? label !== undefined;

  return (
    <BaseSlider.Root<Value>
      {...(value === undefined ? {} : { value })}
      {...(defaultValue === undefined ? {} : { defaultValue })}
      {...(name === undefined ? {} : { name })}
      {...(minStepsBetweenValues === undefined ? {} : { minStepsBetweenValues })}
      min={min}
      max={max}
      step={step}
      largeStep={largeStep ?? step * 10}
      orientation={orientation}
      disabled={disabled}
      locale={intl.locale}
      {...(format === undefined ? {} : { format })}
      className={["eulen-slider", className].filter(Boolean).join(" ")}
      data-size={size}
      onValueChange={(next, details) => {
        onValueChange?.(next, details);
        if (details.isCanceled) return;
        const reported: SliderValue = next;
        const values = typeof reported === "number" ? [reported] : reported;
        const index = details.activeThumbIndex;
        // A page that holds the value may have changed it since: its value is the one before this step.
        const before = (asArray(value) ?? previous.current)[index];
        const after = values[index];
        previous.current = values;
        // A step sounds `count`, subtle, back when it falls; a drag ticks, never faster than the
        // sound layer's 50 ms (15-sound.md §5).
        if (before !== undefined && after !== undefined && before !== after) {
          cue("count", { emphasis: "subtle", direction: after < before ? "back" : "forward" });
        }
      }}
      {...(onValueCommitted === undefined ? {} : { onValueCommitted })}
    >
      {label || visibleValue ? (
        <div className="eulen-slider-header">
          {label ? (
            <BaseSlider.Label className="eulen-field-label" dir="auto">
              {label}
            </BaseSlider.Label>
          ) : null}
          {visibleValue ? (
            // The thumbs already speak their values; the visible copy is not read twice, nor
            // announced on every step of a drag, as an <output> would be.
            <BaseSlider.Value className="eulen-slider-value" aria-hidden="true">
              {(_formatted, values) => written(values)}
            </BaseSlider.Value>
          ) : null}
        </div>
      ) : null}
      <BaseSlider.Control className="eulen-slider-control">
        <BaseSlider.Track className="eulen-slider-track">
          <BaseSlider.Indicator className="eulen-slider-indicator" />
          {Array.from({ length: thumbs }, (_, index) => (
            <BaseSlider.Thumb
              // Thumbs are positional: the first is the lowest.
              // oxlint-disable-next-line react/no-array-index-key
              key={index}
              index={index}
              className="eulen-slider-thumb"
              getAriaLabel={thumbLabel}
              getAriaValueText={(formatted, thumbValue, thumbIndex) =>
                getValueText ? getValueText(thumbValue, thumbIndex) : formatted
              }
              // Base UI names and values the thumb's range input; its hint is linked here, on the input.
              inputRef={(input: HTMLInputElement | null) => {
                if (!input) return;
                if (description) input.setAttribute("aria-describedby", descriptionId);
                else input.removeAttribute("aria-describedby");
              }}
            />
          ))}
        </BaseSlider.Track>
      </BaseSlider.Control>
      <FieldMessages description={description} descriptionId={descriptionId} errorId={errorId} />
    </BaseSlider.Root>
  );
}
