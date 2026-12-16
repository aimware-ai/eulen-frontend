/**
 * Motion values for buttons (docs/design/09-motion.md §4.9). Durations are in seconds, because Motion
 * takes seconds; eases are cubic-bezier control points. The CSS side of the same values (colors,
 * press) lives in `src/styles/tokens.css`.
 */

/** Ease-in-out for cross-fading content (a quadratic in-out). */
const EASE_CROSS: [number, number, number, number] = [0.455, 0.03, 0.515, 0.955];
/** A strong ease-out for the box resizing to its new content (a quintic out). */
const EASE_RESIZE: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const BUTTON_MOTION = {
  /** A label that changes slides 0.25 rem (`travel`, in rem) and cross-blurs. */
  text: { duration: 0.15, travel: 0.25, blur: 2, ease: EASE_CROSS },
  /** A label change that also resizes the button fades on the resize curve, keeping pace with the edge. */
  textResize: { duration: 0.18, ease: EASE_RESIZE },
  /** An icon that changes scales from a quarter of its size and cross-blurs. */
  icon: { duration: 0.25, scale: 0.25, blur: 2, ease: EASE_CROSS },
  /** The button's width follows its content. */
  resize: { duration: 0.24, ease: EASE_RESIZE },
} as const;
