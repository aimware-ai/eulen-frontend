/**
 * The interface's one scale (docs/design/05-layout.md §1): the root's font size is 90% of the reader's
 * own default (src/styles/tokens.css), and every length is written in `rem`, so the whole interface
 * derives from that one ratio.
 */
export const ROOT_SCALE = 0.9;

/**
 * A source opens beside the conversation from this width, in rem; below, as a sheet from the inline
 * end. The frame lays it out and the reader closes it by the same width.
 */
export const PANEL_BESIDE_REM = 88;

/**
 * A viewport media query for a width given in the interface's `rem`. A media query measures `rem`
 * against the browser's initial font size, not the root's, so the width is scaled here to switch at
 * the same point as a width measured in the root's `rem` (`useInlineSizeRem`).
 */
export function minViewportWidth(rem: number): string {
  return `(min-width: ${Number((rem * ROOT_SCALE).toFixed(4))}rem)`;
}

/**
 * A length in the interface's `rem`, in CSS pixels now: for a length script hands to something that
 * takes pixels (a positioner's offset, a motion's travel), so it scales as the stylesheets' lengths do.
 */
export function remToPx(rem: number): number {
  const root =
    typeof document === "undefined"
      ? Number.NaN
      : Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  return rem * (Number.isFinite(root) && root > 0 ? root : 16 * ROOT_SCALE);
}

/** A length a stylesheet states in `px` or `rem`, in CSS pixels; 0 when it states neither. */
export function lengthToPx(value: string): number {
  const length = Number.parseFloat(value);
  if (!Number.isFinite(length)) return 0;
  if (value.trim().endsWith("rem")) return remToPx(length);
  return value.trim().endsWith("px") ? length : 0;
}
