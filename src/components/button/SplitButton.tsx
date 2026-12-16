import { Menu } from "@base-ui/react/menu";
import { ChevronDown } from "lucide-react";
import { createContext, type HTMLAttributes, type ReactNode, type Ref, use } from "react";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue, soundInput } from "../../lib/sound/sound";
import {
  Button,
  ButtonLink,
  type ButtonLinkProps,
  type ButtonProps,
  type ButtonSize,
  type ButtonVariant,
} from "./Button";
import { SlidingHighlight } from "../menu/SlidingHighlight";
import "../menu/menu.css";
import "./button-group.css";
import { remToPx } from "../../lib/layout/scale";

interface SplitLook {
  variant: ButtonVariant;
  size: ButtonSize;
}

const SplitContext = createContext<SplitLook>({ variant: "primary", size: "md" });

export interface SplitButtonProps extends HTMLAttributes<HTMLFieldSetElement> {
  /** The variant of both segments. Default `primary`. */
  variant?: ButtonVariant;
  /** The size of both segments. Default `md`. */
  size?: ButtonSize;
  ref?: Ref<HTMLFieldSetElement>;
}

/**
 * One pill in two segments: the default action, and an arrow that opens a menu of close alternatives
 * (on hover as well as on click). Put a `SplitButtonAction` (or `SplitButtonLink`) and a
 * `SplitButtonMenu` inside.
 */
export function SplitButton({
  ref,
  variant = "primary",
  size = "md",
  className,
  ...props
}: SplitButtonProps) {
  return (
    <SplitContext value={{ variant, size }}>
      <fieldset
        {...props}
        ref={ref}
        data-variant={variant}
        data-size={size}
        className={["eulen-split-button", className].filter(Boolean).join(" ")}
      />
    </SplitContext>
  );
}

export type SplitButtonActionProps = Omit<
  ButtonProps,
  "variant" | "size" | "iconOnly" | "fullWidth" | "static"
>;

/** The default action, at the group's variant and size. */
export function SplitButtonAction({ className, ...props }: SplitButtonActionProps) {
  const { variant, size } = use(SplitContext);
  return (
    <Button
      {...props}
      variant={variant}
      size={size}
      static
      className={["eulen-split-action", className].filter(Boolean).join(" ")}
    />
  );
}

export type SplitButtonLinkProps = Omit<
  ButtonLinkProps,
  "variant" | "size" | "iconOnly" | "fullWidth" | "static"
>;

/** The default action as a link, for navigation: a real anchor at the group's variant and size. */
export function SplitButtonLink({ className, ...props }: SplitButtonLinkProps) {
  const { variant, size } = use(SplitContext);
  return (
    <ButtonLink
      {...props}
      variant={variant}
      size={size}
      static
      className={["eulen-split-action", className].filter(Boolean).join(" ")}
    />
  );
}

export interface SplitButtonMenuProps {
  /** The accessible name of the arrow, for example "More export options". */
  label: string;
  /** Opens while the pointer rests on the arrow. Click, Enter and the arrow keys always open it. */
  openOnHover?: boolean;
  /** Milliseconds the pointer rests before the menu opens. Default 80. */
  delay?: number;
  /** Milliseconds before it closes after the pointer leaves the arrow and the menu. Default 120. */
  closeDelay?: number;
  disabled?: boolean;
  /** `SplitButtonMenuItem`s. */
  children: ReactNode;
}

/** The arrow segment and the menu it opens, aligned to the end of the split button. */
export function SplitButtonMenu({
  label,
  openOnHover = true,
  delay = 80,
  closeDelay = 120,
  disabled,
  children,
}: SplitButtonMenuProps) {
  const { variant, size } = use(SplitContext);
  const reduced = useReducedMotion();
  return (
    // Non-modal, so the page keeps scrolling while the menu is open.
    <Menu.Root
      modal={false}
      onOpenChange={(open, details) => {
        // Opening sounds like picking (`select`); closing is a quiet `close`. A choice closes the
        // menu too, and its own `select` outranks the close.
        if (details.isCanceled) return;
        if (open) cue("select");
        else cue("close", { emphasis: "subtle" });
      }}
    >
      <Menu.Trigger
        openOnHover={openOnHover}
        delay={delay}
        closeDelay={closeDelay}
        disabled={disabled}
        aria-label={label}
        render={
          <Button variant={variant} size={size} iconOnly static className="eulen-split-trigger" />
        }
      >
        <span className="eulen-button-icon eulen-split-chevron" aria-hidden="true">
          <ChevronDown strokeWidth={2} />
        </span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          className="eulen-menu-positioner"
          align="end"
          sideOffset={remToPx(0.5)}
          collisionPadding={remToPx(0.75)}
        >
          <Menu.Popup
            className="eulen-menu"
            data-reduced-motion={reduced ? "" : undefined}
            data-moving-highlight={reduced ? undefined : ""}
          >
            {reduced ? null : <SlidingHighlight restOnChecked={false} />}
            {children}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

export interface SplitButtonMenuItemProps extends Omit<Menu.Item.Props, "className" | "children"> {
  /** An icon before the label, hidden from assistive technology. */
  icon?: ReactNode;
  /** `destructive` for an action that deletes or discards. */
  variant?: "default" | "destructive";
  children: ReactNode;
}

/** One alternative in the split button's menu. */
export function SplitButtonMenuItem({
  icon,
  variant = "default",
  children,
  onClick,
  ...props
}: SplitButtonMenuItemProps) {
  return (
    <Menu.Item
      {...props}
      data-variant={variant}
      className="eulen-menu-item"
      onClick={(event) => {
        onClick?.(event);
        cue("select", { input: soundInput(event) });
      }}
    >
      {icon ? (
        <span className="eulen-menu-item-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="eulen-menu-item-label">{children}</span>
    </Menu.Item>
  );
}
