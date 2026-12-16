import { useRender } from "@base-ui/react/use-render";
import { X } from "lucide-react";
import type { HTMLAttributes, MouseEvent, ReactNode, Ref } from "react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue, soundInput } from "../../lib/sound/sound";
import "./chip.css";

export const CHIP_VARIANTS = ["filled", "outline"] as const;
export const CHIP_SIZES = ["sm", "md", "lg"] as const;

/** `filled`, a quiet fill; `outline`, a hairline and no fill. */
export type ChipVariant = (typeof CHIP_VARIANTS)[number];
/** Drawn heights of 1.375, 1.625 and 2 rem; a chip that is pressed answers to a 44 px tall hit area. */
export type ChipSize = (typeof CHIP_SIZES)[number];

interface ChipLook {
  /** Default `filled`. */
  variant?: ChipVariant;
  /** Default `md`. */
  size?: ChipSize;
  /** Capitals in Latin script, for a short status such as "New". Arabic has no case and is unchanged. */
  uppercase?: boolean;
  /**
   * A soft light that sweeps across the label in its reading direction, for a chip whose subject is
   * new or still in progress ("New", "Reading"): twice, then it rests (src/styles/shimmer.css). A
   * selected or disabled chip draws no shimmer, and it holds still when motion is reduced.
   */
  shimmer?: boolean;
  /** An icon before the label. Decorative: hidden from assistive technology. */
  leadingIcon?: ReactNode;
  /** An icon after the label. */
  trailingIcon?: ReactNode;
  className?: string;
  ref?: Ref<HTMLElement>;
}

type Rest = Omit<HTMLAttributes<HTMLElement>, "onClick" | "children" | "className">;

/** A tag, a status or a label: inline text. */
export interface StaticChipProps extends ChipLook, Rest {
  children: ReactNode;
  selected?: undefined;
  onClick?: undefined;
  href?: undefined;
  render?: undefined;
  onRemove?: undefined;
  disabled?: undefined;
}

/**
 * A filter that turns on and off (`selected`), or a chip that runs an action (`onClick` alone). Both
 * are native buttons; a toggle reports `aria-pressed`.
 */
export interface ButtonChipProps extends ChipLook, Rest {
  children: ReactNode;
  selected?: boolean;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  href?: undefined;
  render?: undefined;
  onRemove?: undefined;
}

/** A tag that leads to a page. `selected` marks the page the student is on (`aria-current`). */
export interface LinkChipProps extends ChipLook, Rest {
  children: ReactNode;
  href?: string;
  /** Renders your router's link, for client-side navigation. */
  render?: useRender.RenderProp;
  selected?: boolean;
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
  /** A disabled link keeps its role and drops its address and its tab stop. */
  disabled?: boolean;
  onRemove?: undefined;
}

/**
 * A tag the student can remove: the whole chip is the remove button, named "Remove {label}", with a
 * cross at its end. Focus moves to the next chip in its group, so the keyboard keeps its place.
 */
export interface RemovableChipProps extends ChipLook, Rest {
  /** The tag's words; the button is named "Remove {children}". */
  children: string;
  onRemove: () => void;
  /** Replaces "Remove {children}" when the name needs other words. */
  removeLabel?: string;
  disabled?: boolean;
  selected?: undefined;
  onClick?: undefined;
  href?: undefined;
  render?: undefined;
}

export type ChipProps = StaticChipProps | ButtonChipProps | LinkChipProps | RemovableChipProps;

/** Every member's props at once, for reading them before the mode is known. */
type ChipPropsUnion = ChipLook &
  Rest & {
    children: ReactNode;
    selected?: boolean | undefined;
    onClick?:
      | ((event: MouseEvent<HTMLButtonElement>) => void)
      | ((event: MouseEvent<HTMLAnchorElement>) => void)
      | undefined;
    href?: string | undefined;
    render?: useRender.RenderProp | undefined;
    onRemove?: (() => void) | undefined;
    removeLabel?: string | undefined;
    disabled?: boolean | undefined;
  };

type Mode = "static" | "toggle" | "action" | "link" | "remove";

function modeOf(props: ChipProps): Mode {
  if (props.onRemove !== undefined) return "remove";
  if (props.href !== undefined || props.render !== undefined) return "link";
  if (props.selected !== undefined) return "toggle";
  if (props.onClick !== undefined) return "action";
  return "static";
}

/**
 * After a tag is removed, focus goes to the chip that takes its place in the group (the next one, or
 * the previous one when it was the last), so a keyboard or screen-reader user keeps their place.
 */
function keepFocusAfterRemoving(chip: HTMLElement) {
  const group = chip.closest(".eulen-chip-group");
  if (!group) return;
  const focusable = [
    ...group.querySelectorAll<HTMLElement>("button.eulen-chip:not(:disabled), a.eulen-chip[href]"),
  ];
  const index = focusable.indexOf(chip);
  const next = focusable[index + 1] ?? focusable[index - 1];
  requestAnimationFrame(() => {
    if (chip.isConnected) return;
    if (next) {
      next.focus();
      return;
    }
    // The last chip is gone: focus rests on the named group, never falls back to the page.
    if (group instanceof HTMLElement) {
      group.tabIndex = -1;
      group.focus();
    }
  });
}

const preventNavigation = (event: MouseEvent) => event.preventDefault();

/**
 * A roomy pill for tags, statuses and filters. Inline text by default; with `selected` a toggle, with
 * `onClick` an action, with `href` (or `render`) a link, with `onRemove` a tag that can be removed.
 */
export function Chip(props: ChipProps) {
  const {
    ref,
    variant = "filled",
    size = "md",
    uppercase,
    shimmer,
    leadingIcon,
    trailingIcon,
    className,
    children,
    selected,
    onClick,
    href,
    render,
    onRemove,
    removeLabel,
    disabled,
    ...rest
  }: ChipPropsUnion = props;
  const intl = useIntl();
  const reduced = useReducedMotion();
  const mode = modeOf(props);
  const interactive = mode !== "static";
  const isDisabled = interactive && disabled === true;
  // A chip's label starts shimmering on its own, so it sweeps briefly (09-motion.md §2). A selected
  // label is already the strongest ink on its ground, and a disabled one is inactive: neither shimmers.
  const shimmering = shimmer === true && selected !== true && !isDisabled;

  let modeProps: Record<string, unknown> = {};
  switch (mode) {
    case "static":
      break;
    case "toggle":
    case "action":
      modeProps = {
        type: "button",
        disabled: isDisabled,
        "aria-pressed": mode === "toggle" ? selected === true : undefined,
        onClick: (event: MouseEvent<HTMLButtonElement & HTMLAnchorElement>) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          if (mode === "toggle") {
            // A filter turning on goes forward; turning off goes back (15-sound.md §4).
            cue("toggle", {
              input: soundInput(event),
              emphasis: "subtle",
              direction: selected === true ? "back" : "forward",
            });
          } else {
            cue("tap", { input: soundInput(event), emphasis: "subtle" });
          }
        },
      };
      break;
    case "link":
      modeProps = isDisabled
        ? { role: "link", "aria-disabled": true, tabIndex: -1, onClick: preventNavigation }
        : {
            href,
            "aria-current": selected === true ? "page" : undefined,
            onClick: (event: MouseEvent<HTMLButtonElement & HTMLAnchorElement>) => {
              onClick?.(event);
              if (!event.defaultPrevented) {
                cue("navigate", { input: soundInput(event), emphasis: "subtle" });
              }
            },
          };
      break;
    case "remove":
      modeProps = {
        type: "button",
        disabled: isDisabled,
        "aria-label":
          removeLabel ??
          intl.formatMessage(
            { id: "chip.remove" },
            { label: typeof children === "string" ? children : "" },
          ),
        onClick: (event: MouseEvent<HTMLButtonElement & HTMLAnchorElement>) => {
          keepFocusAfterRemoving(event.currentTarget);
          cue("close", { input: soundInput(event), emphasis: "subtle" });
          onRemove?.();
        },
      };
      break;
    default: {
      const unreachable: never = mode;
      throw new Error(`Unknown chip mode: ${String(unreachable)}`);
    }
  }

  return useRender({
    defaultTagName: mode === "link" ? "a" : interactive ? "button" : "span",
    render,
    ref,
    props: {
      ...rest,
      ...modeProps,
      className: ["eulen-chip", className].filter(Boolean).join(" "),
      "data-variant": variant,
      "data-size": size,
      "data-uppercase": uppercase ? "" : undefined,
      "data-interactive": interactive ? "" : undefined,
      "data-selected": selected === true ? "" : undefined,
      "data-disabled": isDisabled ? "" : undefined,
      "data-reduced-motion": reduced ? "" : undefined,
      children: (
        <>
          {leadingIcon === undefined ? null : (
            <span className="eulen-chip-icon" aria-hidden="true">
              {leadingIcon}
            </span>
          )}
          <span
            className="eulen-chip-label"
            data-shimmer={shimmering ? "brief" : undefined}
            dir="auto"
          >
            {children}
          </span>
          {trailingIcon === undefined ? null : (
            <span className="eulen-chip-icon" aria-hidden="true">
              {trailingIcon}
            </span>
          )}
          {mode === "remove" ? (
            <span className="eulen-chip-icon" data-remove="" aria-hidden="true">
              <X strokeWidth={2.25} />
            </span>
          ) : null}
        </>
      ),
    },
  });
}

export interface ChipGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** Names the group for assistive technology; give one whenever the group holds choices. */
  "aria-label"?: string;
  /** Sets the chips side by side with no space between them, as one unit ("New · 2 days ago"). */
  joined?: boolean;
  ref?: Ref<HTMLDivElement>;
}

/** Chips side by side: a set of filters, a list of tags, or a joined pair. */
export function ChipGroup({ joined, className, ...props }: ChipGroupProps) {
  return (
    <div
      // A set of tags or filters with a name, not a form's fieldset: the WAI-ARIA group role.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      {...props}
      data-joined={joined ? "" : undefined}
      className={["eulen-chip-group", className].filter(Boolean).join(" ")}
    />
  );
}
