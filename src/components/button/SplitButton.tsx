import { Menu } from "@base-ui/react/menu";
import { ChevronDown } from "lucide-react";
import { createContext, type HTMLAttributes, type ReactNode, type Ref, use, useState } from "react";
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
import "./button-group.css";
import "./menu.css";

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
  const [highlight, setHighlight] = useState<Highlight | null>(null);
  return (
    // Non-modal, so the page keeps scrolling while the menu is open.
    <Menu.Root
      modal={false}
      onItemHighlighted={(item) => {
        const element = item ?? null;
        // Measured in the event, not while rendering: the row is in the document by then.
        setHighlight((previous) => nextHighlight(previous, element));
      }}
      onOpenChange={(open, details) => {
        if (!open) setHighlight(null);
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
          sideOffset={8}
          collisionPadding={12}
        >
          <Menu.Popup
            className="eulen-menu"
            data-reduced-motion={reduced ? "" : undefined}
            data-moving-highlight={reduced ? undefined : ""}
          >
            {reduced ? null : <MenuHighlight highlight={highlight} />}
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

interface Highlight {
  x: number;
  y: number;
  width: number;
  height: number;
  variant: string | undefined;
  /** Shown over a row; a hidden surface keeps its place, so the next row glides in from there. */
  visible: boolean;
  /** The first placement after opening fades in where it is instead of gliding. */
  instant: boolean;
}

/** Where the surface goes when the highlight moves to `item`, or leaves every row. */
function nextHighlight(previous: Highlight | null, item: HTMLElement | null): Highlight | null {
  if (!item || item.hasAttribute("data-disabled")) {
    return previous && { ...previous, visible: false };
  }
  return {
    x: item.offsetLeft,
    y: item.offsetTop,
    width: item.offsetWidth,
    height: item.offsetHeight,
    variant: item.getAttribute("data-variant") ?? undefined,
    visible: true,
    instant: previous === null,
  };
}

/** The surface that slides between rows as the highlight moves. */
function MenuHighlight({ highlight }: { highlight: Highlight | null }) {
  return (
    <span
      className="eulen-menu-highlight"
      aria-hidden="true"
      data-visible={highlight?.visible ? "" : undefined}
      data-instant={highlight?.instant ? "" : undefined}
      data-variant={highlight?.variant}
      style={
        highlight
          ? {
              translate: `${highlight.x}px ${highlight.y}px`,
              width: highlight.width,
              height: highlight.height,
            }
          : undefined
      }
    />
  );
}
