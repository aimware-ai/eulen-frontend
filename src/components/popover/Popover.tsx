import { useDirection } from "@base-ui/react/direction-provider";
import { Popover as BasePopover } from "@base-ui/react/popover";
import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import { Button, type ButtonSize, type ButtonVariant } from "../button";
import "../menu/menu.css";
import "./popover.css";
import { remToPx } from "../../lib/layout/scale";

/**
 * Popover: a small panel that explains something or asks for one small thing, in place, beside the
 * control that opened it (docs/design/components/Popover.md). Built on Base UI Popover, so the dialog
 * role, focus moving in and back, Escape, a press outside and collision handling are the primitive's;
 * Eulen adds the menu surface it shares with the Dropdown, its words, and its sounds.
 */

export type PopoverProps = BasePopover.Root.Props;

/** Owns the open state. Put a `PopoverTrigger` and a `PopoverContent` inside. */
export function Popover({ onOpenChange, ...props }: PopoverProps) {
  return (
    <BasePopover.Root
      {...props}
      onOpenChange={(open, details) => {
        onOpenChange?.(open, details);
        if (details.isCanceled) return;
        // A popover is a surface opening and closing (15-sound.md §4: `open`, `close`), quietly.
        cue(open ? "open" : "close", { emphasis: "subtle" });
      }}
    />
  );
}

/**
 * The control that opens it: give it an Eulen button through `render`. It is told it opens a dialog
 * and whether it is open; its own name stays its name.
 */
export type PopoverTriggerProps = BasePopover.Trigger.Props;

export function PopoverTrigger(props: PopoverTriggerProps) {
  return <BasePopover.Trigger {...props} />;
}

interface PopoverContentOwnProps extends Omit<
  BasePopover.Popup.Props,
  "className" | "render" | "style" | "title" | "children" | "aria-label"
> {
  /** What the panel says: the explanation, or what the small task is for. */
  description?: ReactNode;
  /** What the student can do here: at most one primary action, or a small form. */
  children?: ReactNode;
  /** Default `bottom`; it flips when there is no room. The inline sides follow the reading direction. */
  side?: BasePopover.Positioner.Props["side"];
  /** Default `start`: it lines up with the trigger's start edge. */
  align?: BasePopover.Positioner.Props["align"];
  /** A CSS length, or px. Default 18rem. */
  width?: number | string;
  className?: string;
}

/**
 * A dialog is named: by its `title`, a short heading, or, where a heading would only repeat the control
 * that opened it, by `aria-label` (that control's name).
 */
export type PopoverContentProps = PopoverContentOwnProps &
  (
    | { title: Exclude<ReactNode, null | undefined | boolean>; "aria-label"?: never }
    | { title?: never; "aria-label": string }
  );

/** The panel, in a portal, on the menu surface, growing from its trigger. */
export function PopoverContent({
  title,
  description,
  children,
  side = "bottom",
  align = "start",
  width,
  className,
  ...props
}: PopoverContentProps) {
  const intl = useIntl();
  const direction = useDirection();
  const reduced = useReducedMotion();
  const inlineSize =
    width === undefined ? undefined : typeof width === "number" ? `${width}px` : width;
  return (
    <BasePopover.Portal>
      <BasePopover.Positioner
        className="eulen-menu-positioner"
        side={side}
        align={align}
        sideOffset={remToPx(0.5)}
        collisionPadding={remToPx(0.75)}
      >
        <BasePopover.Popup
          {...props}
          className={["eulen-menu", "eulen-popover", className].filter(Boolean).join(" ")}
          style={inlineSize ? { inlineSize } : undefined}
          // It renders at the end of the page: it keeps the interface's language and direction.
          lang={new Intl.Locale(intl.locale).language}
          dir={direction}
          data-reduced-motion={reduced ? "" : undefined}
        >
          {title === undefined ? null : (
            <BasePopover.Title className="eulen-popover-title" dir="auto">
              {title}
            </BasePopover.Title>
          )}
          {description === undefined ? null : (
            <BasePopover.Description className="eulen-popover-description" dir="auto">
              {description}
            </BasePopover.Description>
          )}
          {children}
        </BasePopover.Popup>
      </BasePopover.Positioner>
    </BasePopover.Portal>
  );
}

export interface PopoverCloseProps extends Omit<
  BasePopover.Close.Props,
  "className" | "render" | "children"
> {
  /** Default `outline`. */
  variant?: ButtonVariant;
  /** Default `sm`. */
  size?: ButtonSize;
  children: ReactNode;
}

/** A button that closes the panel and returns focus to its trigger: Cancel, Done. */
export function PopoverClose({
  variant = "outline",
  size = "sm",
  children,
  ...props
}: PopoverCloseProps) {
  return (
    <BasePopover.Close {...props} render={<Button variant={variant} size={size} />}>
      {children}
    </BasePopover.Close>
  );
}
