import type { CSSProperties } from "react";

/** An element's style that sets custom properties, which React's own type does not list. */
export type CssVariables = CSSProperties & Record<`--${string}`, number | string>;

/** Custom properties for an element's style, typed so React accepts them. */
export function cssVariables(values: CssVariables): CssVariables {
  return values;
}
