/**
 * One of Eulen's eyes, at any size and proportion: an upright bar with round ends, an upper lid, and the
 * line it closes to. The character's own eye (src/components/eulen-character/geometry.ts) is one set of
 * these numbers; the two l's of a headline are another. The lid's bow, the line's curve and its weight
 * all follow the bar's width, as they do on the character.
 */

/** Where an eye is and how large, in its drawing's own units. */
export interface EyePlace {
  cx: number;
  cy: number;
  /** Half its width and half its height. */
  hw: number;
  hh: number;
  /**
   * Where the lid stops, when that is not the bar's own foot: an alef that joins the letter before it
   * closes down to the joining stroke, so the word stays a word.
   */
  floor?: number;
  /**
   * Half the width of the line it closes to, where the character's own (a little wider than the eye) would
   * run into the letter beside it.
   */
  shut?: number;
}

/** The parts of one eye in the document. */
export interface EyeParts {
  bar: SVGRectElement;
  /** The clip's shape: everything below the lid's edge. */
  open: SVGPathElement;
  /** The closed eye's line. */
  line: SVGPathElement;
}

/** The character's eye is 42 units wide; its closed line is drawn from these, in that scale. */
const CHARACTER_HALF_WIDTH = 21;

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smoothstep(from: number, to: number, value: number): number {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

/**
 * The region an eye shows through, for a lid at `lid` (0 open, 1 closed): below the character's own lid
 * edge (`UPPER_LID`), an arc much wider than the eye, so across the eye it is all but flat. A lid that
 * comes down to a stroke ends as level as the stroke.
 */
export function openPath(place: EyePlace, lid: number): string {
  const { cx, cy, hw, hh, floor } = place;
  const down = clamp01(lid);
  const top = cy - hh;
  const foot = floor ?? cy + hh + hw * 0.15;
  const bow = hw * 1.1;
  const reach = hw * 2.86;
  const dip = floor === undefined ? bow * 2 : bow * 2 * (1 - down);
  const edge = top + down * (foot - top) - dip / 2;
  const below = cy + hh * 2;
  return `M${round(cx - reach)},${round(edge)}Q${round(cx)},${round(edge + dip)} ${round(cx + reach)},${round(edge)}V${round(below)}H${round(cx - reach)}Z`;
}

/** The closed eye's line: resting it curves down, content it curves up, and anything between. */
export function closedPath(place: EyePlace, smile: number): string {
  const { cx, cy, hw, hh } = place;
  const k = hw / CHARACTER_HALF_WIDTH;
  const at = cy + hh * 0.22 - 16 * k;
  const content = clamp01(smile);
  const ends = at + (12 + 6 * content) * k;
  const middle = at + (36 - 46 * content) * k;
  const reach = place.shut ?? 27 * k;
  return `M${round(cx - reach)},${round(ends)}Q${round(cx)},${round(middle)} ${round(cx + reach)},${round(ends)}`;
}

/** Everything one eye needs written for a place, a lid and a smile. */
export interface EyeDrawing {
  bar: { x: number; y: number; width: number; height: number; rx: number };
  open: string;
  line: string;
  lineOpacity: number;
  lineWidth: number;
}

export function eyeDrawing(place: EyePlace, lid: number, smile: number): EyeDrawing {
  const { cx, cy, hw, hh } = place;
  return {
    bar: {
      x: round(cx - hw),
      y: round(cy - hh),
      width: round(hw * 2),
      height: round(hh * 2),
      rx: round(hw),
    },
    open: openPath(place, lid),
    line: closedPath(place, smile),
    lineOpacity: round(smoothstep(0.82, 0.98, lid)),
    lineWidth: round((hw * 9) / CHARACTER_HALF_WIDTH),
  };
}

/** Writes a drawing into an eye's parts. Attributes of one small shape: nothing on the page moves for it. */
export function paintEye(parts: EyeParts, drawing: EyeDrawing) {
  const { bar, open, line } = parts;
  bar.setAttribute("x", String(drawing.bar.x));
  bar.setAttribute("y", String(drawing.bar.y));
  bar.setAttribute("width", String(drawing.bar.width));
  bar.setAttribute("height", String(drawing.bar.height));
  bar.setAttribute("rx", String(drawing.bar.rx));
  open.setAttribute("d", drawing.open);
  line.setAttribute("d", drawing.line);
  line.setAttribute("opacity", String(drawing.lineOpacity));
  line.setAttribute("stroke-width", String(drawing.lineWidth));
}
