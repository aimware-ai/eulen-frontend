import { Button as BaseButton } from "@base-ui/react/button";
import { useRender } from "@base-ui/react/use-render";
import type { AnchorHTMLAttributes, MouseEvent, ReactNode, Ref } from "react";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue, soundInput } from "../../lib/sound/sound";
import { ButtonContent } from "./ButtonContent";
import "./button.css";

export const BUTTON_VARIANTS = [
  "primary",
  "secondary",
  "outline",
  "ghost",
  "accent",
  "destructive",
] as const;
export const BUTTON_SIZES = ["xs", "sm", "md", "lg"] as const;

export type ButtonVariant = (typeof BUTTON_VARIANTS)[number];
/** Drawn heights of 1.75, 2, 2.25 and 3 rem; every size answers to a 44 × 44 px hit area. */
export type ButtonSize = (typeof BUTTON_SIZES)[number];

/** Options every button-shaped element shares. */
export interface ButtonLook {
  /** The visual style. Default `primary`; one primary action per view (CLAUDE.md §4.2). */
  variant?: ButtonVariant;
  /** Default `md`. */
  size?: ButtonSize;
  /** Fills the width of its container. */
  fullWidth?: boolean;
  /** Turns off the press scale, for segments joined into one control. */
  static?: boolean;
  /** Turns off this button's content transitions, press scale and spinner. */
  reduceMotion?: boolean;
}

/** The data attributes button.css reads. Shared with ButtonLink and the joined segments. */
export function buttonAttributes({
  variant = "primary",
  size = "md",
  fullWidth,
  static: isStatic,
  reduced,
  iconOnly,
}: {
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  fullWidth?: boolean | undefined;
  static?: boolean | undefined;
  reduced: boolean;
  iconOnly?: boolean | undefined;
}) {
  return {
    "data-variant": variant,
    "data-size": size,
    "data-full-width": fullWidth ? "" : undefined,
    "data-static": isStatic ? "" : undefined,
    "data-reduced-motion": reduced ? "" : undefined,
    "data-icon-only": iconOnly ? "" : undefined,
  };
}

/**
 * How much a press matters (15-sound.md §4): a filled action plays at normal emphasis; a quiet
 * variant, or a button that holds only an icon (toolbars, dismiss), plays subtle.
 */
export function pressEmphasis(
  variant: ButtonVariant | undefined,
  iconOnly: boolean | undefined,
): "subtle" | "normal" {
  const filled =
    variant === undefined ||
    variant === "primary" ||
    variant === "accent" ||
    variant === "destructive";
  return filled && !iconOnly ? "normal" : "subtle";
}

function joinClasses(...classes: (string | false | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

export interface ButtonProps extends Omit<BaseButton.Props, "children" | "className">, ButtonLook {
  children?: ReactNode;
  className?: string;
  /** An icon before the label. Icons are decorative and hidden from assistive technology. */
  leadingIcon?: ReactNode;
  /** An icon after the label. */
  trailingIcon?: ReactNode;
  /** Shows the spinner, keeps focus, and ignores further presses until it ends. */
  loading?: boolean;
  /** Replaces the label while loading, for example "Saving". */
  loadingLabel?: string;
  /** Square, holding only an icon. Use `IconButton`, which requires a label. */
  iconOnly?: boolean;
}

/**
 * Starts an action. Built on the Base UI button, so it has native keyboard and focus behavior, and
 * defaults to `type="button"`. A change of label or icon animates in place.
 */
export function Button({
  ref,
  variant,
  size,
  fullWidth,
  static: isStatic,
  reduceMotion,
  iconOnly,
  loading = false,
  loadingLabel,
  leadingIcon,
  trailingIcon,
  className,
  children,
  disabled,
  focusableWhenDisabled,
  onClick,
  ...props
}: ButtonProps) {
  const reduced = useReducedMotion() || reduceMotion === true;
  return (
    <BaseButton
      {...props}
      ref={ref}
      // Base UI calls this only while the button is enabled. A handler that prevents the default
      // plays its own cue instead of the press.
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          cue("tap", { input: soundInput(event), emphasis: pressEmphasis(variant, iconOnly) });
        }
      }}
      disabled={disabled === true || loading}
      focusableWhenDisabled={loading || focusableWhenDisabled === true}
      aria-busy={loading || undefined}
      data-loading={loading ? "" : undefined}
      {...buttonAttributes({
        variant,
        size,
        fullWidth,
        static: isStatic,
        reduced,
        iconOnly,
      })}
      className={joinClasses("eulen-button", className)}
    >
      <ButtonContent
        iconOnly={iconOnly}
        leadingIcon={leadingIcon}
        trailingIcon={trailingIcon}
        loading={loading}
        loadingLabel={loadingLabel}
        reduced={reduced}
      >
        {children}
      </ButtonContent>
    </BaseButton>
  );
}

export interface IconButtonProps extends Omit<
  ButtonProps,
  "iconOnly" | "leadingIcon" | "trailingIcon" | "loadingLabel"
> {
  /** The accessible name. Required: the button shows no text. */
  label: string;
  /** The icon. */
  children: ReactNode;
}

/** A square button holding one icon. */
export function IconButton({ label, children, ...props }: IconButtonProps) {
  return (
    <Button {...props} iconOnly aria-label={label}>
      <span className="eulen-button-icon" aria-hidden="true">
        {children}
      </span>
    </Button>
  );
}

interface ButtonLinkOwnProps
  extends AnchorHTMLAttributes<HTMLAnchorElement>, Omit<ButtonLook, "reduceMotion"> {
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  reduceMotion?: boolean;
  /** Renders your router's link instead of a plain anchor, for client-side navigation. */
  render?: useRender.RenderProp;
  ref?: Ref<HTMLAnchorElement>;
}

/** An icon-only link has no visible text, so it must be named. */
export type ButtonLinkProps = ButtonLinkOwnProps &
  ({ iconOnly?: false } | { iconOnly: true; "aria-label": string });

/** A link that looks like a button, for navigation. It stays a real anchor. */
export function ButtonLink({
  ref,
  variant,
  size,
  fullWidth,
  static: isStatic,
  reduceMotion,
  iconOnly,
  leadingIcon,
  trailingIcon,
  render,
  className,
  children,
  onClick,
  ...props
}: ButtonLinkProps) {
  const reduced = useReducedMotion() || reduceMotion === true;
  return useRender({
    defaultTagName: "a",
    render,
    ref,
    props: {
      ...props,
      onClick: (event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          cue("navigate", { input: soundInput(event), emphasis: pressEmphasis(variant, iconOnly) });
        }
      },
      ...buttonAttributes({ variant, size, fullWidth, static: isStatic, reduced, iconOnly }),
      className: joinClasses("eulen-button", className),
      children: (
        <ButtonContent
          iconOnly={iconOnly}
          leadingIcon={leadingIcon}
          trailingIcon={trailingIcon}
          reduced={reduced}
        >
          {iconOnly ? (
            <span className="eulen-button-icon" aria-hidden="true">
              {children}
            </span>
          ) : (
            children
          )}
        </ButtonContent>
      ),
    },
  });
}
