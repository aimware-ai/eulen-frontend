import { useRender } from "@base-ui/react/use-render";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, MouseEvent, ReactNode, Ref } from "react";
import { cue, soundInput } from "../../lib/sound/sound";
import "./link-button.css";

export type LinkButtonVariant = "primary" | "secondary";
export type LinkButtonSize = "xs" | "sm" | "md";
export type LinkButtonUnderline = "hover" | "always" | "none";

interface CommonProps {
  /** `primary` in the text color; `secondary` quieter until hovered. Default `primary`. */
  variant?: LinkButtonVariant;
  /** Default `md`. */
  size?: LinkButtonSize;
  /** When the underline shows. Default `hover`. */
  underline?: LinkButtonUnderline;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  disabled?: boolean;
  /** Renders your router's link, for client-side navigation. */
  render?: useRender.RenderProp;
  ref?: Ref<HTMLElement>;
}

type AnchorProps = CommonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string };
type ActionProps = CommonProps & ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined };
export type LinkButtonProps = AnchorProps | ActionProps;

function Icon({ side, children }: { side: "start" | "end"; children: ReactNode }) {
  return (
    <span className="eulen-link-button-icon" data-icon={side} aria-hidden="true">
      {children}
    </span>
  );
}

const preventNavigation = (event: MouseEvent) => event.preventDefault();

/**
 * A quiet text action, in a sentence or a card. With `href` (or `render`) it is a link; without, a
 * button that runs `onClick`, so the same look navigates or acts.
 */
export function LinkButton({
  ref,
  variant = "primary",
  size = "md",
  underline = "hover",
  leadingIcon,
  trailingIcon,
  disabled,
  render,
  className,
  children,
  href,
  onClick,
  ...props
}: LinkButtonProps) {
  const isLink = href !== undefined || render !== undefined;
  const disabledProps = disabled
    ? isLink
      ? // A disabled link must not navigate: it keeps its role, loses its address and its tab stop.
        { "aria-disabled": true, role: "link", tabIndex: -1, onClick: preventNavigation }
      : { disabled: true }
    : {
        href,
        // A quiet action: a link travels, an action presses, both at subtle emphasis.
        onClick: (event: MouseEvent<HTMLAnchorElement & HTMLButtonElement>) => {
          onClick?.(event);
          if (!event.defaultPrevented) {
            cue(isLink ? "navigate" : "tap", { input: soundInput(event), emphasis: "subtle" });
          }
        },
      };
  return useRender({
    defaultTagName: href === undefined ? "button" : "a",
    render,
    ref,
    props: {
      ...(isLink ? {} : { type: "button" as const }),
      ...props,
      ...disabledProps,
      "data-variant": variant,
      "data-size": size,
      "data-underline": underline,
      "data-disabled": disabled ? "" : undefined,
      className: ["eulen-link-button", className].filter(Boolean).join(" "),
      children: (
        <>
          {leadingIcon ? <Icon side="start">{leadingIcon}</Icon> : null}
          {children}
          {trailingIcon ? <Icon side="end">{trailingIcon}</Icon> : null}
        </>
      ),
    },
  });
}
