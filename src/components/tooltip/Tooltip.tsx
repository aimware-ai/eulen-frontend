import { useDirection } from "@base-ui/react/direction-provider";
import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import type { ReactElement, ReactNode } from "react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import "./tooltip.css";
import { remToPx } from "../../lib/layout/scale";

/** Where the tooltip sits against its trigger. The inline sides follow the reading direction. */
export type TooltipSide = "top" | "bottom" | "inline-start" | "inline-end";

export interface TooltipProps {
  /**
   * What the tooltip says: the name of an icon-only control, or the whole of a title cut short. It
   * repeats what the trigger is already called; it never carries the only copy of a name.
   */
  label: ReactNode;
  /** The trigger: one element that accepts props and a ref (a Button, an IconButton, a link). */
  children: ReactElement;
  /** Default `top`. */
  side?: TooltipSide | undefined;
  /** Keeps it closed, for example while the title it would repeat is shown whole. */
  disabled?: boolean | undefined;
}

/**
 * The name of a control that shows only an icon, or a title cut short, shown beside it on a fine
 * pointer's hover (after a short wait) and on keyboard focus (components/Tooltip.md). It never opens on
 * touch, never holds a control, and never carries the only copy of a name: the trigger keeps its own
 * accessible name, so the tooltip adds nothing for assistive technology. It stays open while the
 * pointer is over it and closes on Escape (WCAG 1.4.13). Silent.
 */
export function Tooltip({ label, children, side = "top", disabled = false }: TooltipProps) {
  const intl = useIntl();
  const direction = useDirection();
  const reduced = useReducedMotion();
  return (
    <BaseTooltip.Root disabled={disabled}>
      <BaseTooltip.Trigger render={children} delay={600} closeDelay={0} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner
          className="eulen-tooltip-positioner"
          side={side}
          sideOffset={remToPx(0.375)}
          collisionPadding={remToPx(0.5)}
        >
          <BaseTooltip.Popup
            className="eulen-tooltip"
            // It renders at the end of the page: it keeps the interface's language and direction.
            lang={new Intl.Locale(intl.locale).language}
            dir={direction}
            data-reduced-motion={reduced ? "" : undefined}
          >
            {label}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
