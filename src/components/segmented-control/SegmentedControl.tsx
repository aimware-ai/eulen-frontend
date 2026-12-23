import { Radio as BaseRadio } from "@base-ui/react/radio";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import { type ReactNode, createContext, use, useEffect, useId, useRef } from "react";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import { ReadOnlyNote } from "../field/Field";
import { SegmentIndicator } from "../menu/SegmentIndicator";
import "../field/field.css";
import "./segmented-control.css";

/**
 * Segmented Control: one setting among two to five, side by side, that changes what the page shows at
 * once (docs/design/components/SegmentedControl.md): a plan's billing period, a list's order. Built on
 * Base UI RadioGroup and Radio (a `radiogroup` of `radio`s: one tab stop, arrow keys that move and
 * choose in the reading direction). The segments share one width, so the raised pill under the choice
 * only travels; it glides there on motion.toggle.
 */

export const SEGMENTED_CONTROL_SIZES = ["sm", "md", "lg"] as const;

/** Segments drawn 24, 28 and 40 px tall in a capsule of 32, 36 and 48 px, as the Tabs'. */
export type SegmentedControlSize = (typeof SEGMENTED_CONTROL_SIZES)[number];

export type SegmentedControlChangeDetails = BaseRadioGroup.ChangeEventDetails;

interface SegmentedControlOwnProps {
  /** The chosen segment, when the page holds it. */
  value?: string;
  /** The segment chosen at first, when the control holds it. */
  defaultValue?: string;
  /** Every choice the student makes. A page's own change of `value` does not call it. */
  onValueChange?: (value: string, details: SegmentedControlChangeDetails) => void;
  /** Default `md`. */
  size?: SegmentedControlSize;
  /** No segment can be chosen. */
  disabled?: boolean;
  /** Shows the choice, which cannot be changed (12-design-system.md §7, item 8). */
  readOnly?: boolean;
  className?: string;
  /** Two to five `Segment`s. */
  children: ReactNode;
}

/** The control is named by a visible `label` or, where the context names it, `aria-label`. */
export type SegmentedControlProps = SegmentedControlOwnProps &
  ({ label: string; "aria-label"?: never } | { label?: never; "aria-label": string });

/**
 * The id of the words "Read only", while the control is: each segment is the focus stop, so each carries
 * them (12-design-system.md §7, item 8, as the Radio's do).
 */
const ReadOnlyContext = createContext<string | undefined>(undefined);

/** Every segment's value, in the order the student meets them. */
function segmentsOf(track: HTMLElement | null): string[] {
  if (!track) return [];
  return Array.from(track.querySelectorAll<HTMLElement>("[data-segment-value]")).map(
    (segment) => segment.dataset.segmentValue ?? "",
  );
}

/** A few short choices in one capsule; exactly one is chosen. */
export function SegmentedControl({
  value,
  defaultValue,
  onValueChange,
  size = "md",
  disabled = false,
  readOnly = false,
  className,
  children,
  label,
  "aria-label": ariaLabel,
}: SegmentedControlProps) {
  const track = useRef<HTMLElement | null>(null);
  const labelId = useId();
  const readOnlyId = useId();
  const reduced = useReducedMotion();
  // The choice before this one, so the cue can say which way the choice moved.
  const previous = useRef<string | null>(value ?? defaultValue ?? null);
  useEffect(() => {
    if (value !== undefined) previous.current = value;
  }, [value]);

  return (
    <div
      className={["eulen-segmented", className].filter(Boolean).join(" ")}
      data-size={size}
      data-disabled={disabled ? "" : undefined}
      data-readonly={readOnly ? "" : undefined}
    >
      {label ? (
        <div id={labelId} className="eulen-field-label" dir="auto">
          {label}
        </div>
      ) : null}
      <BaseRadioGroup<string>
        ref={(node: HTMLElement | null) => {
          track.current = node;
        }}
        {...(value === undefined ? {} : { value })}
        {...(defaultValue === undefined ? {} : { defaultValue })}
        disabled={disabled}
        readOnly={readOnly}
        onValueChange={(next, details) => {
          onValueChange?.(next, details);
          if (details.isCanceled) return;
          // `select`, forward or back by where the choice moved from (15-sound.md §4).
          const order = segmentsOf(track.current);
          const from = previous.current === null ? -1 : order.indexOf(previous.current);
          cue("select", { direction: order.indexOf(next) < from ? "back" : "forward" });
          // A controlled choice is remembered when the page takes it (the effect above).
          if (value === undefined) previous.current = next;
        }}
        className="eulen-segmented-track"
        data-reduced-motion={reduced ? "" : undefined}
        aria-label={ariaLabel}
        aria-labelledby={label ? labelId : undefined}
      >
        <SegmentIndicator segment="eulen-segment" className="eulen-segmented-indicator" />
        <ReadOnlyContext value={readOnly ? readOnlyId : undefined}>{children}</ReadOnlyContext>
      </BaseRadioGroup>
      {readOnly ? <ReadOnlyNote id={readOnlyId} /> : null}
    </div>
  );
}

export interface SegmentProps {
  value: string;
  /** A decorative icon before the words. Hidden from assistive technology; never in place of them. */
  icon?: ReactNode;
  /** This segment alone cannot be chosen: the arrow keys pass over it, so say why in visible words. */
  disabled?: boolean;
  /** The segment's words: short, and its accessible name. */
  children: ReactNode;
}

/** One choice of a `SegmentedControl`. */
export function Segment({ value, icon, disabled, children }: SegmentProps) {
  const readOnlyId = use(ReadOnlyContext);
  return (
    <BaseRadio.Root
      value={value}
      {...(disabled === undefined ? {} : { disabled })}
      className="eulen-segment"
      data-segment-value={value}
      aria-describedby={readOnlyId}
    >
      {icon ? (
        <span className="eulen-segment-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="eulen-segment-label" dir="auto">
        {children}
      </span>
    </BaseRadio.Root>
  );
}
