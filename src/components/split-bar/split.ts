import { remToPx } from "../../lib/layout/scale";

/**
 * The Split Bar's arithmetic (docs/design/components/SplitBar.md §Behavior), kept apart from its drawing
 * so every rule can be tested on its own: which values take part, each part's share of the visible
 * whole, how wide each part is drawn (a part pointed at widens; a tiny part keeps a sliver), whether a
 * part's words fit inside it, and which chart series it wears. Nothing here is a business rule: the
 * page passes the values, and this only measures them.
 */

/** One part of the whole. */
export interface SplitBarSegment {
  /** Stable across updates, so a part keeps its place, its color and its legend entry. */
  id: string;
  /** The part's name, in the bar, the legend and the readout. */
  label: string;
  /**
   * A finite number, zero or more. Zero stays in the legend at 0% and draws nothing; a negative or
   * non-finite value is not part of a whole and is left out everywhere.
   */
  value: number;
  /**
   * The chart series (1 to 6, 06-color.md §5.1) this part wears, so a part keeps its color when the
   * parts before it change. By default, the next slot in order, coming round with stripes after six.
   */
  series?: SplitBarSeries;
}

export type SplitBarSeries = 1 | 2 | 3 | 4 | 5 | 6;

/** How a part's words sit inside it: name and share, the share alone, or nothing. */
export type SplitBarFit = "full" | "share" | "none";

/** The six series slots in their fixed order (06-color.md §5.1); past them they come round (§5.3). */
const SLOTS: readonly SplitBarSeries[] = [1, 2, 3, 4, 5, 6];

/** A part pointed at or focused widens by this share of the bar, or as far as its words need. */
export const WIDEN_SHARE = 0.045;

/** The widest a part pointed at may grow, so its neighbours never vanish while it reads. */
export const MAX_ACTIVE_SHARE = 0.8;

/** A part above zero is never drawn narrower than this (rem), so it can always be seen and pointed at. */
export const MIN_SEGMENT_REM = 0.375;

/** The words inside a part, in rem: the space before them, and between name and share. */
export const LABEL_PAD_START_REM = 0.75;
export const LABEL_GAP_REM = 0.375;
/**
 * After the words: the part's full-color edge (0.1875 rem) and air, in rem, and the parting gap, which
 * is a 2 px hairline and does not scale.
 */
export const LABEL_PAD_END_REM = 0.6875;
export const PARTING_GAP_PX = 2;

/** The space around a part's words, in CSS px now. */
function labelPads(): { start: number; gap: number; end: number } {
  return {
    start: remToPx(LABEL_PAD_START_REM),
    gap: remToPx(LABEL_GAP_REM),
    end: remToPx(LABEL_PAD_END_REM) + PARTING_GAP_PX,
  };
}

/** A finite number of zero or more: the values that can be part of a whole. */
export function isPartValue(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

/** The parts that take part, in the page's order: negative and non-finite values are left out. */
export function partsOf(segments: readonly SplitBarSegment[]): SplitBarSegment[] {
  return segments.filter((segment) => isPartValue(segment.value));
}

/** The series slot and stripe round of the part at `index` (06-color.md §5.3). */
export function seriesOf(
  segment: Pick<SplitBarSegment, "series">,
  index: number,
): { slot: SplitBarSeries; round: number } {
  if (segment.series !== undefined) return { slot: segment.series, round: 0 };
  return {
    slot: SLOTS[index % SLOTS.length] ?? 1,
    round: Math.floor(index / SLOTS.length) % 4,
  };
}

/** Each value's share of their sum; all zero when the sum is zero. */
export function sharesOf(values: readonly number[]): number[] {
  const total = values.reduce((sum, value) => sum + value, 0);
  return values.map((value) => (total > 0 ? value / total : 0));
}

export interface WidthOptions {
  /** The bar's drawn width in CSS px; 0 before it has been measured. */
  barPx: number;
  /** The index of the part pointed at or focused, if any. */
  active: number | null;
  /** The width in CSS px the active part's name and share need. */
  activeNeedPx?: number;
}

/**
 * How wide each part is drawn, as shares of the bar that add up to 1 (or all zero). A part pointed at
 * widens by `WIDEN_SHARE`, or enough to hold its words, up to `MAX_ACTIVE_SHARE`, and the others give
 * way in proportion, so it only ever grows on both sides and never slips from under the pointer. Then
 * every part above zero is held to at least `MIN_SEGMENT_REM`, taken in proportion from the parts other
 * than the one pointed at, unless the bar is too narrow to give each its sliver.
 */
export function widthsOf(shares: readonly number[], options: WidthOptions): number[] {
  const widths = [...shares];
  const drawn = widths.filter((width) => width > 0).length;
  const { active, barPx } = options;
  // Parts whose width is settled: the one pointed at once widened, then each sliver raised to the floor.
  const held = new Set<number>();
  if (active !== null && drawn > 1) {
    const own = widths[active] ?? 0;
    if (own > 0) {
      const need = barPx > 0 ? (options.activeNeedPx ?? 0) / barPx : 0;
      const target = Math.min(MAX_ACTIVE_SHARE, Math.max(own + WIDEN_SHARE, need));
      if (target > own) {
        const scale = (1 - target) / (1 - own);
        for (let index = 0; index < widths.length; index += 1) {
          widths[index] = index === active ? target : (widths[index] ?? 0) * scale;
        }
      }
      held.add(active);
    }
  }
  const floor = barPx > 0 ? remToPx(MIN_SEGMENT_REM) / barPx : 0;
  if (floor <= 0 || drawn * floor >= 1) return widths;
  // Raise the slivers to the floor and take what they gain from the parts not yet settled, in
  // proportion, until none is below it.
  for (;;) {
    const below = widths
      .map((width, index) => ({ width, index }))
      .filter(({ width, index }) => width > 0 && width < floor && !held.has(index));
    if (below.length === 0) return widths;
    for (const { index } of below) {
      held.add(index);
      widths[index] = floor;
    }
    const settled = [...held].reduce((sum, index) => sum + (widths[index] ?? 0), 0);
    const rest = widths.reduce((sum, width, index) => (held.has(index) ? sum : sum + width), 0);
    if (!(rest > 0)) return widths;
    const scale = (1 - settled) / rest;
    for (let index = 0; index < widths.length; index += 1) {
      if (!held.has(index)) widths[index] = (widths[index] ?? 0) * scale;
    }
  }
}

/** Where each part ends along the bar: the running sum of the widths. */
export function endsOf(widths: readonly number[]): number[] {
  let sum = 0;
  return widths.map((width) => {
    sum += width;
    return Math.min(1, sum);
  });
}

/** The space a part's words need: its name and share together, or its share alone. */
export function needOf(nameWidth: number, shareWidth: number): { full: number; share: number } {
  const pads = labelPads();
  return {
    full: pads.start + nameWidth + pads.gap + shareWidth + pads.end,
    share: pads.start + shareWidth + pads.end,
  };
}

/** Whether a part drawn `widthPx` wide shows its name and share, its share alone, or no words. */
export function fitOf(widthPx: number, nameWidth: number, shareWidth: number): SplitBarFit {
  if (!(widthPx > 0) || !(shareWidth > 0)) return "none";
  const need = needOf(nameWidth, shareWidth);
  // Half a pixel of tolerance: a part widened to exactly what its words need may land a hair short.
  if (widthPx + 0.5 >= need.full) return "full";
  if (widthPx + 0.5 >= need.share) return "share";
  return "none";
}

/** The smallest share written as a number; anything above zero below it reads "under 0.1%". */
export const SMALLEST_SHARE = 0.001;
