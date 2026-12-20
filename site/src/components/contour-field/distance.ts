/**
 * The exact Euclidean distance transform of a grid (Felzenszwalb and Huttenlocher, "Distance Transforms
 * of Sampled Functions", Theory of Computing 8, 2012): for every cell, how far it is from the nearest
 * cell marked inside, in cells. Two passes of a lower envelope of parabolas, one down each column and one
 * along each row, so its cost grows with the number of cells and nothing else: a field the size of a
 * page section takes a few milliseconds.
 */

/** Stands for "no inside cell yet": finite, so the envelope's arithmetic never meets Infinity − Infinity. */
const FAR = 1e20;

/**
 * Squared distances along one line of `length` values (`f`, 0 where the line holds an inside cell and FAR
 * elsewhere), written to `out`. `parabolas` and `bounds` are working space of at least `length` and
 * `length + 1` entries, reused from line to line.
 */
function transformLine(
  f: Float64Array,
  length: number,
  out: Float64Array,
  parabolas: Int32Array,
  bounds: Float64Array,
): void {
  let k = 0;
  parabolas[0] = 0;
  bounds[0] = -Infinity;
  bounds[1] = Infinity;
  for (let q = 1; q < length; q++) {
    const fq = f[q]! + q * q;
    let v = parabolas[k]!;
    let s = (fq - (f[v]! + v * v)) / (2 * q - 2 * v);
    while (s <= bounds[k]!) {
      k--;
      v = parabolas[k]!;
      s = (fq - (f[v]! + v * v)) / (2 * q - 2 * v);
    }
    k++;
    parabolas[k] = q;
    bounds[k] = s;
    bounds[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < length; q++) {
    while (bounds[k + 1]! < q) k++;
    const v = parabolas[k]!;
    const dq = q - v;
    out[q] = dq * dq + f[v]!;
  }
}

/**
 * The distance from each cell of a `width` × `height` grid, row by row, to the nearest cell `inside`
 * marks (non-zero), in cells: 0 on the inside cells themselves. A grid with no inside cell is far from
 * everything, and every distance is then larger than any grid holds.
 */
export function distanceField(inside: Uint8Array, width: number, height: number): Float32Array {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new RangeError(`A field needs whole, positive sides, not ${width} × ${height}`);
  }
  const cells = width * height;
  if (inside.length !== cells) {
    throw new RangeError(`${inside.length} marks for a ${width} × ${height} field`);
  }
  const squared = new Float64Array(cells);
  for (let i = 0; i < cells; i++) squared[i] = inside[i] === 0 ? FAR : 0;

  const longest = Math.max(width, height);
  const line = new Float64Array(longest);
  const out = new Float64Array(longest);
  const parabolas = new Int32Array(longest);
  const bounds = new Float64Array(longest + 1);

  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) line[y] = squared[y * width + x]!;
    transformLine(line, height, out, parabolas, bounds);
    for (let y = 0; y < height; y++) squared[y * width + x] = out[y]!;
  }
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) line[x] = squared[row + x]!;
    transformLine(line, width, out, parabolas, bounds);
    for (let x = 0; x < width; x++) squared[row + x] = out[x]!;
  }

  const distances = new Float32Array(cells);
  for (let i = 0; i < cells; i++) distances[i] = Math.sqrt(squared[i]!);
  return distances;
}

/**
 * A line's value at `i`, which may lie past either end: there the line is continued as a straight
 * line through its end value (`2·v[0] − v[−i]`), not held flat, so a field that climbs steadily to the
 * edge keeps climbing in the blur. Holding it flat would spread the rings apart near every edge.
 */
function valueAt(
  values: Float32Array,
  start: number,
  stride: number,
  length: number,
  i: number,
): number {
  const at = (index: number) => values[start + Math.min(Math.max(index, 0), length - 1) * stride]!;
  if (i < 0) return 2 * at(0) - at(-i);
  if (i >= length) return 2 * at(length - 1) - at(2 * (length - 1) - i);
  return at(i);
}

/** One running-sum box blur of `radius` cells along a line of `length` values `stride` apart. */
function blurLine(
  values: Float32Array,
  out: Float32Array,
  start: number,
  stride: number,
  length: number,
  radius: number,
): void {
  const span = 2 * radius + 1;
  let sum = 0;
  for (let i = -radius; i <= radius; i++) sum += valueAt(values, start, stride, length, i);
  for (let i = 0; i < length; i++) {
    out[start + i * stride] = sum / span;
    sum +=
      valueAt(values, start, stride, length, i + radius + 1) -
      valueAt(values, start, stride, length, i - radius);
  }
}

/**
 * One box blur of `radius` cells along each row, then each column. Three of them in a row come close
 * to a Gaussian whose spread is about `radius`.
 */
function boxBlur(
  values: Float32Array,
  width: number,
  height: number,
  radius: number,
): Float32Array {
  const across = new Float32Array(values.length);
  for (let y = 0; y < height; y++) blurLine(values, across, y * width, 1, width, radius);
  const down = new Float32Array(values.length);
  for (let x = 0; x < width; x++) blurLine(across, down, x, width, height, radius);
  return down;
}

/**
 * The field made calm with distance. Rings far from an outline with hollows in it (the dip between
 * Eulen's ears) keep a crease where they meet across the hollow, out to the page's edge; near the outline
 * those creases are the shape itself and stay. So the field is blended, from `near` to `far` (in cells),
 * into a softened copy of itself, its creases rounded over about `radius` cells. Near the outline the
 * rings follow it exactly; far out they run smooth.
 */
export function softenFar(
  field: Float32Array,
  width: number,
  height: number,
  radius: number,
  near: number,
  far: number,
): Float32Array {
  const r = Math.max(1, Math.round(radius));
  const soft = boxBlur(
    boxBlur(boxBlur(field, width, height, r), width, height, r),
    width,
    height,
    r,
  );
  const result = new Float32Array(field.length);
  const reach = Math.max(far - near, 1e-6);
  for (let i = 0; i < field.length; i++) {
    const d = field[i]!;
    const t = Math.min(Math.max((d - near) / reach, 0), 1);
    const weight = t * t * (3 - 2 * t);
    result[i] = d + (soft[i]! - d) * weight;
  }
  return result;
}
