import { describe, expect, it } from "vitest";
import { remToPx } from "../../lib/layout/scale";
import {
  endsOf,
  fitOf,
  LABEL_GAP_REM,
  LABEL_PAD_END_REM,
  LABEL_PAD_START_REM,
  MAX_ACTIVE_SHARE,
  MIN_SEGMENT_REM,
  PARTING_GAP_PX,
  needOf,
  partsOf,
  seriesOf,
  sharesOf,
  WIDEN_SHARE,
  widthsOf,
} from "./split";

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

describe("partsOf", () => {
  it("keeps zero and positive values in order, and leaves out negative and non-finite ones", () => {
    const parts = partsOf([
      { id: "a", label: "A", value: 3 },
      { id: "b", label: "B", value: 0 },
      { id: "c", label: "C", value: -2 },
      { id: "d", label: "D", value: Number.NaN },
      { id: "e", label: "E", value: Number.POSITIVE_INFINITY },
      { id: "f", label: "F", value: 1.5 },
    ]);
    expect(parts.map((part) => part.id)).toEqual(["a", "b", "f"]);
  });
});

describe("sharesOf", () => {
  it("divides each value by the sum", () => {
    expect(sharesOf([1, 3, 0])).toEqual([0.25, 0.75, 0]);
  });

  it("is all zero when nothing is above zero", () => {
    expect(sharesOf([0, 0])).toEqual([0, 0]);
    expect(sharesOf([])).toEqual([]);
  });
});

describe("seriesOf", () => {
  it("takes the slots in order, then comes round with a new stripe each round (06-color.md §5.3)", () => {
    expect([0, 1, 5, 6, 11, 12, 18, 24].map((index) => seriesOf({}, index))).toEqual([
      { slot: 1, round: 0 },
      { slot: 2, round: 0 },
      { slot: 6, round: 0 },
      { slot: 1, round: 1 },
      { slot: 6, round: 1 },
      { slot: 1, round: 2 },
      { slot: 1, round: 3 },
      { slot: 1, round: 0 },
    ]);
  });

  it("keeps a page's own slot, unstriped", () => {
    expect(seriesOf({ series: 4 }, 9)).toEqual({ slot: 4, round: 0 });
  });
});

describe("widthsOf", () => {
  it("draws the shares as they are when nothing is pointed at and every part is wide enough", () => {
    expect(widthsOf([0.5, 0.3, 0.2], { barPx: 600, active: null })).toEqual([0.5, 0.3, 0.2]);
  });

  it("widens the part pointed at by a step, and the others give way in proportion", () => {
    const widths = widthsOf([0.5, 0.3, 0.2], { barPx: 600, active: 2 });
    expect(widths[2]).toBeCloseTo(0.2 + WIDEN_SHARE);
    expect(sum(widths)).toBeCloseTo(1);
    expect((widths[0] ?? 0) / (widths[1] ?? 1)).toBeCloseTo(0.5 / 0.3);
  });

  it("widens as far as the part's words need, up to the most a part may take", () => {
    const fits = widthsOf([0.6, 0.3, 0.1], { barPx: 500, active: 2, activeNeedPx: 150 });
    expect(fits[2]).toBeCloseTo(0.3);
    const capped = widthsOf([0.6, 0.3, 0.1], { barPx: 100, active: 2, activeNeedPx: 400 });
    expect(capped[2]).toBeCloseTo(MAX_ACTIVE_SHARE);
    expect(sum(capped)).toBeCloseTo(1);
  });

  it("only ever grows the part pointed at on both sides, so it stays under the pointer", () => {
    const shares = [0.2, 0.15, 0.4, 0.25];
    const before = endsOf(shares);
    const after = endsOf(widthsOf(shares, { barPx: 800, active: 2, activeNeedPx: 400 }));
    expect(after[1]).toBeLessThanOrEqual(before[1] ?? 0);
    expect(after[2]).toBeGreaterThanOrEqual(before[2] ?? 0);
  });

  it("does not widen a lone part, a part of zero, or anything before the bar is measured", () => {
    expect(widthsOf([1], { barPx: 600, active: 0 })).toEqual([1]);
    expect(widthsOf([0.5, 0, 0.5], { barPx: 600, active: 1 })).toEqual([0.5, 0, 0.5]);
    const unmeasured = widthsOf([0.5, 0.5], { barPx: 0, active: 0, activeNeedPx: 999 });
    expect(unmeasured[0]).toBeCloseTo(0.5 + WIDEN_SHARE);
  });

  it("holds a tiny part to a sliver it can be seen and pointed at by, taken from the rest", () => {
    const widths = widthsOf([0.995, 0.004, 0.001, 0], { barPx: 400, active: null });
    const floor = remToPx(MIN_SEGMENT_REM) / 400;
    expect(widths[1]).toBeCloseTo(floor);
    expect(widths[2]).toBeCloseTo(floor);
    expect(widths[3]).toBe(0);
    expect(sum(widths)).toBeCloseTo(1);
  });

  it("keeps the part pointed at as wide as its words need when slivers take their room", () => {
    const widths = widthsOf([0.8, 0.12, 0.005, 0.075], {
      barPx: 600,
      active: 1,
      activeNeedPx: 143,
    });
    expect((widths[1] ?? 0) * 600).toBeCloseTo(143);
    expect((widths[2] ?? 0) * 600).toBeCloseTo(remToPx(MIN_SEGMENT_REM));
    expect(sum(widths)).toBeCloseTo(1);
  });

  it("leaves the shares alone when the bar is too narrow to give every part its sliver", () => {
    const shares = Array.from({ length: 20 }, () => 0.05);
    expect(widthsOf(shares, { barPx: 100, active: null })).toEqual(shares);
  });
});

describe("endsOf", () => {
  it("runs the widths together, never past the bar's end", () => {
    expect(endsOf([0.25, 0.25, 0.5])).toEqual([0.25, 0.5, 1]);
    expect(endsOf([0.7, 0.4])).toEqual([0.7, 1]);
  });
});

describe("fitOf", () => {
  const name = 60;
  const share = 30;
  const need = needOf(name, share);

  it("measures the words with the space around them", () => {
    const start = remToPx(LABEL_PAD_START_REM);
    const end = remToPx(LABEL_PAD_END_REM) + PARTING_GAP_PX;
    expect(need.full).toBeCloseTo(start + name + remToPx(LABEL_GAP_REM) + share + end);
    expect(need.share).toBeCloseTo(start + share + end);
  });

  it("shows the name and the share, then the share alone, then nothing as the part narrows", () => {
    expect(fitOf(need.full, name, share)).toBe("full");
    expect(fitOf(need.full - 0.4, name, share)).toBe("full");
    expect(fitOf(need.full - 1, name, share)).toBe("share");
    expect(fitOf(need.share, name, share)).toBe("share");
    expect(fitOf(need.share - 1, name, share)).toBe("none");
    expect(fitOf(0, name, share)).toBe("none");
  });

  it("shows nothing before the words have been measured", () => {
    expect(fitOf(500, 0, 0)).toBe("none");
  });
});
