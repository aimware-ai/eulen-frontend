import { createContext, type ReactNode, use } from "react";
import "../field/field.css";
import "./choice.css";

/**
 * What the Checkbox and the Radio share (docs/design/components/Checkbox.md, Radio.md): the row that
 * makes the control and its words one target, its card and list-row layouts, and the group around them
 * with its legend, hint and error.
 */

export const CHOICE_SIZES = ["sm", "md"] as const;

/** A 1 rem control on 0.9375 rem words (`md`), or 0.875 rem on 0.875 rem for dense lists (`sm`). Rows stay 44 px. */
export type ChoiceSize = (typeof CHOICE_SIZES)[number];

/** `inline`: the control beside its words; `card`: a bordered card; `row`: a list row, control at the end. */
export type ChoiceLayout = "inline" | "card" | "row";

/** Where the words sit: after the control (`end`, the default) or before it, the control at the row's end. */
export type ChoiceLabelPosition = "start" | "end";

export interface ChoiceGroupContextValue {
  size: ChoiceSize | undefined;
  layout: ChoiceLayout;
  name: string | undefined;
  /** The whole group cannot be changed; each choice in it says so to assistive technology. */
  readOnly?: boolean;
}

export const ChoiceGroupContext = createContext<ChoiceGroupContextValue | null>(null);

export function useChoiceGroup(): ChoiceGroupContextValue | null {
  return use(ChoiceGroupContext);
}

interface ChoiceFrameProps {
  layout: ChoiceLayout;
  size: ChoiceSize;
  labelPosition: ChoiceLabelPosition;
  label: ReactNode;
  labelId: string;
  description: ReactNode;
  descriptionId: string;
  icon: ReactNode;
  control: ReactNode;
  className: string | undefined;
}

/** A control with its words, inside one `<label>`, so the whole row is the control's target. */
export function ChoiceFrame({
  layout,
  size,
  labelPosition,
  label,
  labelId,
  description,
  descriptionId,
  icon,
  control,
  className,
}: ChoiceFrameProps) {
  return (
    // oxlint-disable-next-line jsx-a11y/label-has-associated-control -- the control (Base UI's checkbox or radio and its native input) is inside the label.
    <label
      className={["eulen-choice", className].filter(Boolean).join(" ")}
      data-layout={layout}
      data-size={size}
      data-label-position={layout === "inline" ? labelPosition : undefined}
      data-described={description ? "" : undefined}
    >
      {icon ? (
        <span className="eulen-choice-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="eulen-choice-control">{control}</span>
      <span className="eulen-choice-text">
        <span id={labelId} className="eulen-choice-label" dir="auto">
          {label}
        </span>
        {description ? (
          <span id={descriptionId} className="eulen-choice-description" dir="auto">
            {description}
          </span>
        ) : null}
      </span>
    </label>
  );
}
