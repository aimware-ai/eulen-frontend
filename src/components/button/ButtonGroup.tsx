import { createContext, type HTMLAttributes, type ReactNode, type Ref, use } from "react";
import { cue, soundInput } from "../../lib/sound/sound";
import { Button, type ButtonProps, type ButtonSize } from "./Button";
import "./button-group.css";

const GroupSize = createContext<ButtonSize>("md");

export interface ButtonGroupProps extends HTMLAttributes<HTMLFieldSetElement> {
  /** The size of every item. Default `md`. */
  size?: ButtonSize;
  /** Names the group for assistive technology, for example "View". */
  "aria-label"?: string;
  ref?: Ref<HTMLFieldSetElement>;
}

/** Buttons joined into one control with a shared outline: filters, view switches, toolbars. */
export function ButtonGroup({ ref, size = "md", className, ...props }: ButtonGroupProps) {
  return (
    <GroupSize value={size}>
      <fieldset
        {...props}
        ref={ref}
        data-size={size}
        className={["eulen-button-group", className].filter(Boolean).join(" ")}
      />
    </GroupSize>
  );
}

type ItemBase = Omit<
  ButtonProps,
  "variant" | "size" | "iconOnly" | "fullWidth" | "loading" | "loadingLabel" | "static" | "children"
> & {
  /** Marks the current choice: sets `aria-pressed` and fills the item. Leave it out for a plain action. */
  selected?: boolean;
  children: ReactNode;
};

/** An icon-only item has no visible text, so it must be named. */
export type ButtonGroupItemProps = ItemBase &
  ({ iconOnly?: false } | { iconOnly: true; "aria-label": string });

/** One outlined segment of a `ButtonGroup`, at the group's size. */
export function ButtonGroupItem({
  selected,
  iconOnly,
  className,
  children,
  onClick,
  ...props
}: ButtonGroupItemProps) {
  const size = use(GroupSize);
  return (
    <Button
      {...props}
      // A choice outranks the press: the click flips it, so a selected item is turning off.
      onClick={(event) => {
        onClick?.(event);
        if (selected !== undefined && !event.defaultPrevented) {
          cue("toggle", {
            input: soundInput(event),
            emphasis: "subtle",
            direction: selected ? "back" : "forward",
          });
        }
      }}
      aria-pressed={selected}
      data-selected={selected ? "" : undefined}
      variant="outline"
      size={size}
      iconOnly={iconOnly === true}
      static
      className={["eulen-button-group-item", className].filter(Boolean).join(" ")}
    >
      {iconOnly ? (
        <span className="eulen-button-icon" aria-hidden="true">
          {children}
        </span>
      ) : (
        children
      )}
    </Button>
  );
}
