import { useRender } from "@base-ui/react/use-render";
import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  CSSProperties,
  HTMLAttributes,
  MouseEvent,
  ReactNode,
  Ref,
} from "react";
import { cue, soundInput } from "../../lib/sound/sound";
import "./card.css";

export const CARD_VARIANTS = ["outline", "filled"] as const;
export const CARD_SIZES = ["sm", "md", "lg"] as const;

/** `outline`, a hairline on the background; `filled`, a quiet fill with no visible edge. */
export type CardVariant = (typeof CARD_VARIANTS)[number];
/** Padding of 0.75, 1 and 1.5 rem; `sm` is the compact card. */
export type CardSize = (typeof CARD_SIZES)[number];

function joinClasses(...classes: (string | false | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

interface PartProps extends HTMLAttributes<HTMLElement> {
  /** Renders another element, for example `render={<h2 />}` for a title or `render={<li />}` for a card. */
  render?: useRender.RenderProp;
  ref?: Ref<HTMLElement>;
}

function usePart(
  tag: "div" | "h3" | "p",
  part: string,
  { render, ref, className, ...props }: PartProps,
  extra: Record<string, unknown> = {},
) {
  return useRender({
    defaultTagName: tag,
    render,
    ref,
    props: { ...props, ...extra, className: joinClasses(part, className) },
  });
}

export interface CardProps extends PartProps {
  /** Default `outline`. */
  variant?: CardVariant;
  /** Default `md`. */
  size?: CardSize;
}

/**
 * A surface for grouped content, composed of `CardMedia`, `CardHeader` (with `CardTitle`,
 * `CardDescription` and `CardAction`), `CardContent` and `CardFooter`; every part is optional. A card
 * becomes one link or one button through a `CardLink` or `CardButton` in its title, whose hit area
 * stretches over the whole card; the actions in its header and footer stay their own controls.
 */
export function Card({ variant = "outline", size = "md", ...props }: CardProps) {
  return usePart("div", "eulen-card", props, { "data-variant": variant, "data-size": size });
}

/** The title and description, with an optional `CardAction` at the inline end. */
export function CardHeader(props: PartProps) {
  return usePart("div", "eulen-card-header", props);
}

/** A level 3 heading by default; pass `render={<h2 />}` to fit the page's outline. */
export function CardTitle(props: PartProps) {
  return usePart("h3", "eulen-card-title", props, { dir: "auto" });
}

export function CardDescription(props: PartProps) {
  return usePart("p", "eulen-card-description", props, { dir: "auto" });
}

/** A control at the header's inline end: a menu button, a badge. It stays above a stretched link. */
export function CardAction(props: PartProps) {
  return usePart("div", "eulen-card-action", props);
}

export function CardContent(props: PartProps) {
  return usePart("div", "eulen-card-content", props);
}

/** A wrapping row of buttons and links, held at the card's end when cards in a row share a height. */
export function CardFooter(props: PartProps) {
  return usePart("div", "eulen-card-footer", props);
}

export interface CardMediaProps extends PartProps {
  /** Runs the media to the card's edges; its outer corners follow the card's. Default: inset. */
  bleed?: boolean;
  /** The box's aspect ratio, as CSS writes it. Default `16 / 9`; use the media's own to avoid cropping. */
  ratio?: string;
}

/**
 * A picture, a video or a drawing that fills its box. Its content says whether it is decorative: an
 * `<img alt="">`, or a video with captions or `aria-hidden`. A video never plays by itself here.
 */
export function CardMedia({ bleed, ratio = "16 / 9", style, ...props }: CardMediaProps) {
  const sized: CSSProperties = { aspectRatio: ratio, ...style };
  return usePart(
    "div",
    "eulen-card-media",
    { ...props, style: sized },
    {
      "data-bleed": bleed ? "" : undefined,
    },
  );
}

const preventNavigation = (event: MouseEvent) => event.preventDefault();

export interface CardLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  /** Renders your router's link, for client-side navigation. */
  render?: useRender.RenderProp;
  /** A disabled link keeps its role and drops its address and its tab stop. */
  disabled?: boolean;
  children: ReactNode;
  ref?: Ref<HTMLAnchorElement>;
}

/**
 * The card's one link, placed in its `CardTitle`: the title's words name it, and its hit area covers
 * the whole card, so nothing interactive is nested inside a link.
 */
export function CardLink({
  render,
  disabled,
  href,
  onClick,
  className,
  ref,
  ...props
}: CardLinkProps) {
  return useRender({
    defaultTagName: "a",
    render,
    ref,
    props: {
      ...props,
      ...(disabled === true
        ? { role: "link", "aria-disabled": true, tabIndex: -1, onClick: preventNavigation }
        : {
            href,
            onClick: (event: MouseEvent<HTMLAnchorElement>) => {
              onClick?.(event);
              if (!event.defaultPrevented) {
                cue("navigate", { input: soundInput(event), emphasis: "subtle" });
              }
            },
          }),
      "data-disabled": disabled === true ? "" : undefined,
      className: joinClasses("eulen-card-primary", className),
    },
  });
}

export interface CardButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> {
  children: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

/**
 * The card's one button, placed in its `CardTitle`: the title's words name it, and its hit area covers
 * the whole card. Its other actions sit beside it, never inside it.
 */
export function CardButton({ onClick, disabled, className, ref, ...props }: CardButtonProps) {
  return (
    <button
      {...props}
      ref={ref}
      type="button"
      disabled={disabled}
      data-disabled={disabled === true ? "" : undefined}
      className={joinClasses("eulen-card-primary", className)}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          cue("tap", { input: soundInput(event), emphasis: "subtle" });
        }
      }}
    />
  );
}
