import { Collapsible } from "@base-ui/react/collapsible";
import { ChevronDown } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue, soundInput } from "../../lib/sound/sound";
import "./disclosure.css";

export interface DisclosureProps {
  /**
   * The trigger's words, which name what it shows: "Show thinking", "Hide thinking". A function
   * receives whether it is open, so the words can say what pressing does next.
   */
  label: ReactNode | ((open: boolean) => ReactNode);
  /** An icon before the words, decorative. */
  icon?: ReactNode;
  /** The part it shows and hides. Mounted only while open. */
  children: ReactNode;
  /** Controlled open state. */
  open?: boolean | undefined;
  /** Uncontrolled initial state. Default closed. */
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /**
   * What it holds is still arriving (a reasoning trace while it streams): the words shimmer
   * (`motion.pending`, 09-motion.md §4.5), as a status line does.
   */
  pending?: boolean | undefined;
  className?: string | undefined;
  /** The trigger, for what closes it from elsewhere to give focus back to. */
  triggerRef?: Ref<HTMLButtonElement> | undefined;
}

/**
 * Shows and hides a secondary part in place (components/Disclosure.md): a quiet trigger whose chevron
 * turns, and a panel that opens to its height on `motion.resize`. It is the WAI-ARIA disclosure
 * pattern: a button with `aria-expanded` that controls its panel. Opening sounds `toggle`, subtle;
 * closing plays it back.
 */
export function Disclosure({
  label,
  icon,
  children,
  open,
  defaultOpen = false,
  onOpenChange,
  pending = false,
  className,
  triggerRef,
}: DisclosureProps) {
  const reduced = useReducedMotion();
  return (
    <Collapsible.Root
      className={className ? `eulen-disclosure ${className}` : "eulen-disclosure"}
      data-reduced-motion={reduced ? "" : undefined}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={(next) => onOpenChange?.(next)}
    >
      <Collapsible.Trigger
        ref={triggerRef}
        className="eulen-disclosure-trigger"
        onClick={(event) => {
          // The panel's state after this press is the opposite of the trigger's before it.
          const opening = event.currentTarget.getAttribute("aria-expanded") !== "true";
          cue("toggle", {
            emphasis: "subtle",
            direction: opening ? "forward" : "back",
            input: soundInput(event),
          });
        }}
        render={(props, state) => (
          <button type="button" {...props}>
            {icon ? (
              <span className="eulen-disclosure-icon" aria-hidden="true">
                {icon}
              </span>
            ) : null}
            <span
              className="eulen-disclosure-label"
              dir="auto"
              // The student started the work it waits on, so it may run until it settles; the
              // shimmer stills itself under reduced motion (src/styles/shimmer.css).
              data-shimmer={pending ? "loop" : undefined}
            >
              {typeof label === "function" ? label(state.open) : label}
            </span>
            <ChevronDown className="eulen-disclosure-chevron" strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      />
      <Collapsible.Panel className="eulen-disclosure-panel">
        <div className="eulen-disclosure-content">{children}</div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
