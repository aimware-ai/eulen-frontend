import type { HTMLAttributes, ReactNode, Ref } from "react";
import { useIntl } from "react-intl";
import "./badge.css";

export const BADGE_VARIANTS = [
  "neutral",
  "primary",
  "outline",
  "brand",
  "success",
  "warning",
  "info",
  "destructive",
] as const;
export const BADGE_SIZES = ["sm", "md", "lg"] as const;

/**
 * `neutral` (a quiet fill) and `primary` (ink) are solid; `outline` is a hairline; `brand` is Royal
 * Blue, for Eulen itself only (06-color.md §4, rule 1); the four states are their tint with their
 * color as the text.
 */
export type BadgeVariant = (typeof BADGE_VARIANTS)[number];
/** Drawn heights of 1, 1.25 and 1.5 rem. */
export type BadgeSize = (typeof BADGE_SIZES)[number];

interface BadgeOwnProps {
  /** Default `neutral`. */
  variant?: BadgeVariant;
  /** Default `md`. */
  size?: BadgeSize;
  /** A small dot before the content, in the text color. Always keep a word beside it. */
  dot?: boolean;
  /** An icon before the content. Decorative: hidden from assistive technology. */
  leadingIcon?: ReactNode;
  /** An icon after the content. */
  trailingIcon?: ReactNode;
  /**
   * What the badge means to a screen reader when its text alone does not say it ("3 unread" for a
   * "3"). The visible content is then hidden from assistive technology and this is read instead.
   */
  label?: string;
  ref?: Ref<HTMLSpanElement>;
}

/** A count, formatted in the interface's digits, shown as "{max}+" beyond `max`. */
interface CountProps {
  count: number;
  /** Default 99. */
  max?: number;
  children?: never;
}

interface ContentProps {
  count?: never;
  max?: never;
  children?: ReactNode;
}

export type BadgeProps = BadgeOwnProps &
  (CountProps | ContentProps) &
  Omit<HTMLAttributes<HTMLSpanElement>, "children">;

/** True for content that is one character, which the badge draws as a circle. */
function isOneCharacter(content: ReactNode): boolean {
  if (typeof content === "number") return Number.isInteger(content) && content >= 0 && content < 10;
  if (typeof content !== "string") return false;
  const segments = new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(content);
  let count = 0;
  for (const _ of segments) {
    count += 1;
    if (count > 1) return false;
  }
  return count === 1;
}

/**
 * A small pill for a count, a status or a label, beside a title, a tab, an icon or inside a button.
 * It is static text: no hover, no press, never focusable. Something that is pressed is a `Chip`.
 */
export function Badge({
  ref,
  variant = "neutral",
  size = "md",
  dot = false,
  leadingIcon,
  trailingIcon,
  label,
  count,
  max = 99,
  className,
  children,
  ...props
}: BadgeProps) {
  const intl = useIntl();
  const content =
    count === undefined
      ? children
      : count > max
        ? intl.formatMessage({ id: "badge.overflow" }, { max })
        : intl.formatNumber(count);
  const circle =
    !dot && leadingIcon === undefined && trailingIcon === undefined && isOneCharacter(content);
  const hidden = label === undefined ? undefined : true;
  return (
    <span
      {...props}
      ref={ref}
      className={["eulen-badge", className].filter(Boolean).join(" ")}
      data-variant={variant}
      data-size={size}
      data-circle={circle ? "" : undefined}
    >
      {dot ? <span className="eulen-badge-dot" aria-hidden="true" /> : null}
      {leadingIcon === undefined ? null : (
        <span className="eulen-badge-icon" aria-hidden="true">
          {leadingIcon}
        </span>
      )}
      {content === undefined || content === null || content === "" ? null : (
        <span className="eulen-badge-label" aria-hidden={hidden} dir="auto">
          {content}
        </span>
      )}
      {trailingIcon === undefined ? null : (
        <span className="eulen-badge-icon" aria-hidden="true">
          {trailingIcon}
        </span>
      )}
      {label === undefined ? null : <span className="eulen-visually-hidden">{label}</span>}
    </span>
  );
}
