/**
 * The character's drawing, in the founders' source coordinates (docs/design/brand/source/
 * eulen-character.svg, 522 × 589): the silhouette, unchanged, and where its two eyes sit, each drawn
 * as one upright bar with a lid, in the ground's color (docs/design/17-character.md §2).
 */

/** The silhouette's outline, without the eye openings. */
export const BODY =
  "M481.56,418.38c-10.43,34.4-11.65,63.62-21.83,97.36-6.73,22.31-17.91,45.86-37.22,59.81-16.84,12.16-37.51,16.18-57.92,12.29-24.3-4.64-47.65-20.03-65.51-36.71l-24.02-22.44c-30.89-28.86-69.79-41.57-111.68-42.5l-51.37-1.14c-25.87-.58-50.7-4.59-71.74-20.46C14.37,445.04,2.87,413.36.59,381.73c-2.26-31.25,2.1-62.34,11.55-92.27,17.26-54.71,47.53-104.43,87.44-145.46,10.15-10.43,22.89-22.56,29.74-34.79,8.61-15.36,4.47-29.01-1.89-43.99-6.34-14.94-14.13-37.36-9.82-53.24C119.89,3.55,127.04-.94,135.72.16c16.22,2.06,33.83,15.2,45.59,26.41,16.26,15.5,34.88,27.22,56.34,34.33,41.13,13.62,85.51,11.17,125.71-4.3,17.42-6.7,32.43-16.39,46.18-28.79,8.1-7.3,16.79-13.29,26.39-18.24,12.6-6.51,31.24-11.01,38.15,5.52,5.87,14.03,3.05,34.02-.85,48.54-1.96,7.28-3.73,14.18-4.54,21.69-2.46,22.86,5.5,36.43,17.25,54.48,18.19,27.92,29.6,50.75,34.18,84.53,3.05,22.47,2.77,44.74-.31,67.18-4.51,32.89-14.24,61.67-26.09,92.44-4.45,11.56-8.57,22.58-12.16,34.44Z";

export interface Eye {
  /** Its centre, measured from the source's eye opening (its bounding box). */
  cx: number;
  cy: number;
}

/** The eyes, physical left then right: the character is a logo and is never mirrored (16-brand.md §3). */
export const EYES: readonly [Eye, Eye] = [
  {
    cx: 229.1,
    cy: 222.6,
  },
  {
    cx: 356,
    cy: 222.6,
  },
];

/** An eye: an upright bar with round ends, its half width and half height. */
export const EYE_BAR = { halfWidth: 21, halfHeight: 50 } as const;

/**
 * An upper lid in the eye's own coordinates (its centre at 0, 0): a cap whose lower edge bows down, so
 * a half-closed eye reads as relaxed, not cut. Open, the bow sits just above the eye; closed (moved by
 * `LID_TRAVEL`), its edge passes the eye's lowest point.
 */
export const UPPER_LID = "M-60,-230H60V-76Q0,-30,-60,-76Z";
export const LID_TRAVEL = 118;

/** The closed eye's line, drawn when the lids meet: resting, it curves down (sleeping, a blink). */
export const CLOSED_EYE = "M-27,6Q0,30,27,6";
/** Closed and content, it curves up: the eyes of work that finished (17-character.md §4, `completed`). */
export const CONTENT_EYE = "M-27,16Q0,-10,27,16";

/**
 * Thinking's three dots (17-character.md §4): round, in the body's color, across the figure's middle, so
 * the figure seems to gather into them and come back out of them.
 */
export const THINKING_DOT = { cy: 360, r: 46 } as const;
export const THINKING_DOTS = [111, 261, 411] as const;

/** The figure's ground point: tilting and squashing turn about it, so the character stays seated. */
export const GROUND = { x: 262, y: 589 } as const;

/** The drawing's box: the silhouette with room for a hop and a tilt. */
export const VIEW_BOX = { x: -40, y: -60, width: 602, height: 700 } as const;
