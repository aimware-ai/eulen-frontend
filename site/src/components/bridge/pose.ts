import { VIEW_BOX } from "../../../../src/components/eulen-character/geometry";

/**
 * Eulen's bridge (docs/design/41-site-bridge-and-page.md §1), frame by frame: a pure function of where
 * the character stands on screen, where the next section starts and the screen's size, so every frame
 * is exact and testable.
 *
 * The camera closes in on Eulen itself: from the moment the character in the last Moment's window comes
 * up past the screen's lower part, it grows about a point in its own body, below its eyes, and that
 * point glides to the screen's middle. By the time the next section's top reaches the screen's foot,
 * the body covers the whole screen, so that section rises in the same color with no edge to see.
 */

/** The character's drawing box: where its units start, and its width. */
const { x: VIEW_X, y: VIEW_Y, width: VIEW_WIDTH } = VIEW_BOX;

/**
 * A rectangle safely inside the body, below the eyes, in the drawing's units: measured from the
 * silhouette (inside it everywhere at 50 to 470 × 290 to 470), then inset, so the character's own small
 * lift and breath never bring an edge or an eye on screen. Its middle is the point the camera closes in on.
 */
const INNER = { left: 60, top: 300, right: 460, bottom: 460 } as const;
const FOCUS_X = (INNER.left + INNER.right) / 2;
const FOCUS_Y = (INNER.top + INNER.bottom) / 2;
/** A margin on the final scale, for the same reason. */
const COVER_MARGIN = 1.06;

/** Where the approach starts: the focus point at this fraction of the screen's height. */
const START_AT = 0.6;

export interface Viewport {
  width: number;
  height: number;
}

/** The character's box on screen, as `getBoundingClientRect` gives it. */
export interface SourceBox {
  left: number;
  top: number;
  width: number;
}

export interface BridgeFrame {
  /** 0 while the character is still in its window, 1 once its body covers the screen. */
  progress: number;
  /** The growing character's box on screen: its left and top edges and its width, in pixels. */
  left: number;
  top: number;
  width: number;
}

const ease = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/**
 * The frame for one scroll position. `nextTop` is the next section's top on screen; the character's
 * box and that top move together as the page scrolls, so their distance fixes how far the approach runs.
 */
export function bridgeFrame(viewport: Viewport, source: SourceBox, nextTop: number): BridgeFrame {
  const { width: w, height: h } = viewport;
  const unit = source.width / VIEW_WIDTH;
  const focusX = source.left + (FOCUS_X - VIEW_X) * unit;
  const focusY = source.top + (FOCUS_Y - VIEW_Y) * unit;

  // From the focus point at START_AT of the screen to the next section's top at the screen's foot.
  const distance = nextTop - focusY;
  const travel = Math.max(1, distance - (1 - START_AT) * h);
  const progress = clamp01((START_AT * h - focusY) / travel);

  // Large enough that the rectangle inside the body covers the screen around its middle.
  const cover =
    Math.max(
      w / 2 / ((FOCUS_X - INNER.left) * unit),
      w / 2 / ((INNER.right - FOCUS_X) * unit),
      h / 2 / ((FOCUS_Y - INNER.top) * unit),
      h / 2 / ((INNER.bottom - FOCUS_Y) * unit),
    ) * COVER_MARGIN;
  // An exponential zoom reads as a steady approach; easing its ends leaves the window gently and lands
  // exactly as the next section arrives.
  const scale = Math.max(1, cover) ** ease(progress);
  const glide = ease(clamp01(progress / 0.85));
  const x = focusX + (w / 2 - focusX) * glide;
  const y = focusY + (h / 2 - focusY) * glide;

  return {
    progress,
    left: x - (FOCUS_X - VIEW_X) * unit * scale,
    top: y - (FOCUS_Y - VIEW_Y) * unit * scale,
    width: source.width * scale,
  };
}

/** For the tests: the rectangle inside the body, on screen, for a frame. */
export function innerBox(frame: BridgeFrame) {
  const unit = frame.width / VIEW_WIDTH;
  return {
    left: frame.left + (INNER.left - VIEW_X) * unit,
    top: frame.top + (INNER.top - VIEW_Y) * unit,
    right: frame.left + (INNER.right - VIEW_X) * unit,
    bottom: frame.top + (INNER.bottom - VIEW_Y) * unit,
  };
}
