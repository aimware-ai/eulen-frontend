import type { MarkKind } from "./marks";

/**
 * The attributes that give an element its pen mark: what it is, when it is drawn, after how long, and,
 * for a numeral, its digit.
 */
export function penMark(
  kind: MarkKind,
  {
    when = "seen",
    delay = 0,
    digit,
    trigger,
    scale,
    from,
  }: {
    when?: "seen" | "hover" | undefined;
    delay?: number;
    digit?: number;
    /** For a hover mark: the nearest enclosing element, by selector, whose hover or focus draws it. */
    trigger?: string;
    /** How many times wider than a ballpoint the pen is. */
    scale?: number;
    /** For an arrow: the side of the line it comes from, where that isn't the start. */
    from?: "end";
  } = {},
): Record<string, string> {
  return {
    "data-mark": kind,
    ...(when === "hover" ? { "data-mark-when": "hover" } : {}),
    ...(delay > 0 ? { "data-mark-delay": String(delay) } : {}),
    ...(digit === undefined ? {} : { "data-mark-digit": String(digit) }),
    ...(trigger === undefined ? {} : { "data-mark-trigger": trigger }),
    ...(scale === undefined ? {} : { "data-mark-scale": String(scale) }),
    ...(from === undefined ? {} : { "data-mark-from": from }),
  };
}
