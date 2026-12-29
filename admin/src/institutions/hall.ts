/**
 * An institution's seats as a lecture hall (docs/design/56-admin.md §6): curved rows around the front,
 * filled from the front as people take them. Geometry only; `SeatHall` draws it.
 */
export interface HallPlan {
  /** Every place, in the order people fill them: the front row first, from its middle outwards. */
  places: readonly { x: number; y: number }[];
  /** How many seats one mark stands for: 1 until there are more than can be told apart. */
  each: number;
  /** The hall's own size, in units of one row's depth; the front is at its bottom centre. */
  width: number;
  height: number;
  /** The side of the largest square that stands at the front clear of the first row. */
  front: number;
}

/** The first row's distance from the front, which leaves Eulen its room there. */
const FRONT = 4.6;
/** How far round the rows go: a little short of a half circle at each end. */
const SWEEP = Math.PI * 0.86;
/** One mark's radius, so neighbours in a row and between rows stand clearly apart. */
export const MARK = 0.3;
const SCALES = [1, 2, 5, 10, 20, 25, 50, 100] as const;
/** The least a hall measures, so three seats are not drawn as three plates. */
const SMALLEST = 8;

const inRow = (row: number) => Math.floor(SWEEP * (FRONT + row)) + 1;

export function planHall(seats: number, most: number): HallPlan {
  const each = SCALES.find((scale) => seats / scale <= most) ?? 100;
  const marks = Math.ceil(seats / each);
  let rows = 0;
  let room = 0;
  while (room < marks) {
    room += inRow(rows);
    rows += 1;
  }
  const places: { x: number; y: number }[] = [];
  let left = marks;
  for (let row = 0; row < rows; row += 1) {
    const radius = FRONT + row;
    const count = Math.min(left, inRow(row));
    left -= count;
    // The same spacing in every row, so the last, unfilled one still lines up with the rest.
    const step = SWEEP / (inRow(row) - 1);
    const angles = Array.from({ length: count }, (_, index) => (index - (count - 1) / 2) * step);
    angles.sort((a, b) => Math.abs(a) - Math.abs(b) || a - b);
    for (const angle of angles) {
      places.push({ x: radius * Math.sin(angle), y: -radius * Math.cos(angle) });
    }
  }
  const reach = Math.max(SMALLEST, FRONT + rows - 1) + MARK * 1.6;
  // Its far corners are the nearest to the row.
  const front = (FRONT - MARK) / Math.hypot(1, 0.5);
  return { places, each, width: reach * 2, height: reach, front };
}

/** Places as one path of circles, so a hall of any size is two or three elements. */
export function marksPath(places: readonly { x: number; y: number }[], radius: number): string {
  return places
    .map(
      ({ x, y }) =>
        `M${(x - radius).toFixed(2)} ${y.toFixed(2)}a${radius} ${radius} 0 1 0 ${radius * 2} 0a${radius} ${radius} 0 1 0 ${-radius * 2} 0`,
    )
    .join("");
}
