import { type CharacterState, type Pose, POSE_KEYS, STATES } from "./states";

/**
 * The character's motion as pure functions of time (docs/design/17-character.md §5), so every rule is
 * testable without a frame: the springs that carry a pose to its target, a state's small motion while
 * it holds, its gesture on arrival, and the blinks. Values are the spec's; this file is where they live
 * (12-design-system.md §6, D32: a component's own animation keeps its values beside it).
 */

/**
 * How long a state's own motion may run before it settles still (§5.2): WCAG 2.2.2 lets motion that
 * starts on its own run under 5 s (09-motion.md §2). The last `AMBIENT_FADE_MS` of it eases to rest,
 * and the springs, which follow a little behind, have the last second to come to rest themselves.
 */
export const AMBIENT_BRIEF_MS = 4_000;
export const AMBIENT_FADE_MS = 700;

/** A blink: lids close in 70 ms, stay 30 ms, open by 190 ms. */
export const BLINK_MS = 190;
const BLINK_CLOSE_MS = 70;
const BLINK_HOLD_MS = 30;
/** The first blink after a state arrives (the character "looks up" at the student), then every 2.6–5.4 s. */
const FIRST_BLINK_MS = 260;
const BLINK_GAP_MIN_MS = 2_600;
const BLINK_GAP_SPREAD_MS = 2_800;

/** The gestures on arrival, inside the 450 ms outcome budget (09-motion.md M4). */
export const HOP_MS = 450;
export const SETTLE_MS = 420;

/**
 * Natural frequencies of the critically damped springs (rad/s): the eyes are quick, the lids quicker,
 * the body slower, as a head turns after the eyes do. A state's `tempo` scales them on its way in.
 */
const OMEGA: Readonly<Record<keyof Pose, number>> = {
  gazeX: 15,
  gazeY: 15,
  lidLeft: 18,
  lidRight: 18,
  smile: 14,
  tilt: 8,
  lift: 8,
  squash: 9,
};

/**
 * Close enough to rest: a hundredth of a degree, of a drawing unit or of the eyes' travel, and a
 * twentieth of a percent of the figure's height for its stretch.
 */
const REST: Readonly<Record<keyof Pose, number>> = {
  gazeX: 0.01,
  gazeY: 0.01,
  lidLeft: 0.01,
  lidRight: 0.01,
  smile: 0.01,
  tilt: 0.01,
  lift: 0.01,
  squash: 0.0005,
};

/** The longest step a spring takes, so a frame after a stall (a hidden tab) cannot fling it. */
const MAX_STEP_S = 1 / 30;

export interface Springs {
  value: Pose;
  velocity: Pose;
}

export function springsAt(pose: Pose): Springs {
  return { value: { ...pose }, velocity: zeroPose() };
}

export function zeroPose(): Pose {
  return { gazeX: 0, gazeY: 0, lidLeft: 0, lidRight: 0, smile: 0, tilt: 0, lift: 0, squash: 0 };
}

/**
 * Moves every value toward its target on a critically damped spring (no overshoot, 09-motion.md M5),
 * from where it is and with the speed it has, so a new target mid-way is taken up without a jump (M7).
 * Long frames are taken in steps of at most `MAX_STEP_S`.
 */
export function stepSprings(springs: Springs, target: Pose, dtSeconds: number, tempo: number) {
  let remaining = Math.max(0, dtSeconds);
  while (remaining > 0) {
    const dt = Math.min(remaining, MAX_STEP_S);
    remaining -= dt;
    for (const key of POSE_KEYS) {
      const omega = OMEGA[key] * tempo;
      const x = springs.value[key];
      const v = springs.velocity[key];
      // Semi-implicit Euler on x'' = -ω²(x - target) - 2ωx'.
      const acceleration = -omega * omega * (x - target[key]) - 2 * omega * v;
      const nextV = v + acceleration * dt;
      springs.velocity[key] = nextV;
      springs.value[key] = x + nextV * dt;
    }
  }
}

/**
 * Whether every value has come to rest on its target, so the frame loop can stop: within `REST` of it,
 * far below a pixel at every size.
 */
export function springsAtRest(springs: Springs, target: Pose): boolean {
  return POSE_KEYS.every(
    (key) =>
      Math.abs(springs.value[key] - target[key]) < REST[key] &&
      // A speed, per second: five times the distance still reads as rest, far below a pixel a second.
      Math.abs(springs.velocity[key]) < REST[key] * 5,
  );
}

/**
 * How much of a state's own motion plays `elapsed` ms after it arrived: all of it, then easing to
 * nothing over the last `AMBIENT_FADE_MS` of the brief window; always all of it when it loops.
 */
export function ambientStrength(elapsed: number, loop: boolean): number {
  if (loop) return 1;
  const fadeStart = AMBIENT_BRIEF_MS - AMBIENT_FADE_MS;
  if (elapsed <= fadeStart) return 1;
  if (elapsed >= AMBIENT_BRIEF_MS) return 0;
  const left = (AMBIENT_BRIEF_MS - elapsed) / AMBIENT_FADE_MS;
  // Eased, so the motion slows into stillness rather than stopping.
  return left * left * (3 - 2 * left);
}

/** How long a state's `tempo` holds: the arrival. After it, every state moves at the standard pace. */
export const ARRIVAL_MS = 1_800;

/** The springs' pace at `elapsed` ms into `state`: its own tempo while it arrives, the standard after. */
export function springTempo(state: CharacterState, elapsed: number): number {
  return elapsed < ARRIVAL_MS ? STATES[state].tempo : 1;
}

/** Whether a state's own motion is still playing (or about to start) at `elapsed`. */
export function ambientActive(elapsed: number, loop: boolean): boolean {
  return loop || elapsed < AMBIENT_BRIEF_MS;
}

const TAU = Math.PI * 2;

/** One line read in the scan: along the line, then a quick return to the next line's start. */
const SCAN_LINE_MS = 1_500;
const SCAN_RETURN_MS = 320;

/** The consult: where the look rests in turn (a share of its travel across), how long, and the glance. */
const CONSULT_PLACES = [-0.55, 0.1, 0.6, -0.15] as const;
const CONSULT_MS = 1_100;
const CONSULT_GLANCE_MS = 240;
/** A small nod of interest as the look lands on each voice. */
const CONSULT_NOD_MS = 360;

/** The listening squint: on one of the places in turn, the eyes narrow and soften again, as in focus. */
const CONSULT_SQUINT_PLACE = 2;
const CONSULT_SQUINT = 0.42;

/**
 * The wander: where a bored look goes in turn, as offsets from the waiting pose (aside, the other
 * side, up toward the end of the wait, then home), each held, the moves between them slow.
 */
const WANDER_PLACES = [
  { x: -0.7, y: -0.15 },
  { x: 0.55, y: -0.2 },
  { x: 0.15, y: -0.85 },
  { x: 0, y: 0 },
] as const;
const WANDER_MS = 1_050;
const WANDER_MOVE_MS = 460;

/**
 * The innocent look: offsets from the failed pose (up and aside), held, then across to the other side,
 * one quick peek back toward the student, and up and away again, as if whistling.
 */
const INNOCENT_PLACES = [
  { x: 0, y: 0, hold: 1_100 },
  { x: -1, y: 0.05, hold: 950 },
  { x: -0.5, y: 0.7, hold: 700 },
  { x: 0, y: 0, hold: 900 },
] as const;
const INNOCENT_MOVE_MS = 380;

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}

/**
 * A state's own motion at `elapsed` ms, as offsets added to its pose before the springs, at full
 * strength. `readingSign` is 1 when the page reads left to right and -1 when it reads right to left:
 * only the scan follows it (§7).
 */
export function ambientOffset(state: CharacterState, elapsed: number, readingSign: 1 | -1): Pose {
  const offset = zeroPose();
  switch (STATES[state].ambient) {
    case "breathe": {
      const phase = Math.sin((TAU * elapsed) / 3_600);
      offset.squash = 0.009 * phase;
      offset.lift = 1.2 * phase;
      break;
    }
    case "ponder": {
      offset.gazeX = 0.22 * Math.sin((TAU * elapsed) / 2_800);
      offset.gazeY = 0.06 * Math.sin((TAU * elapsed) / 1_900);
      offset.tilt = 1.6 * Math.sin((TAU * elapsed) / 5_600);
      offset.squash = 0.007 * Math.sin((TAU * elapsed) / 3_200);
      break;
    }
    case "scan": {
      const cycle = SCAN_LINE_MS + SCAN_RETURN_MS;
      const at = elapsed % cycle;
      // -0.55 to 0.55 across the line, in the reading direction, then back to the start.
      const along =
        at < SCAN_LINE_MS
          ? easeInOut(at / SCAN_LINE_MS)
          : 1 - easeInOut((at - SCAN_LINE_MS) / SCAN_RETURN_MS);
      offset.gazeX = readingSign * (-0.55 + 1.1 * along);
      // Each new line sits a little lower, over four lines, then the page starts again.
      const line = Math.floor(elapsed / cycle) % 4;
      offset.gazeY = 0.06 * line - 0.09;
      offset.squash = 0.005 * Math.sin((TAU * elapsed) / cycle);
      break;
    }
    case "consult": {
      // Four places across, a held look at each and a quick, eased glance between them.
      const at = elapsed % (CONSULT_MS * CONSULT_PLACES.length);
      const index = Math.floor(at / CONSULT_MS);
      const from = CONSULT_PLACES[index]!;
      const to = CONSULT_PLACES[(index + 1) % CONSULT_PLACES.length]!;
      const into = at - index * CONSULT_MS;
      const glance =
        into < CONSULT_MS - CONSULT_GLANCE_MS
          ? 0
          : easeInOut((into - (CONSULT_MS - CONSULT_GLANCE_MS)) / CONSULT_GLANCE_MS);
      offset.gazeX = from + (to - from) * glance;
      offset.tilt = 2.4 * (from + (to - from) * glance);
      offset.squash = 0.006 * Math.sin((TAU * elapsed) / 3_400);
      // A small nod of interest as the look lands.
      if (into < CONSULT_NOD_MS) offset.lift = -1.8 * Math.sin((Math.PI * into) / CONSULT_NOD_MS);
      // Now and then, on one voice, the eyes narrow in focus and soften again, leaning in a touch.
      const hold = CONSULT_MS - CONSULT_GLANCE_MS;
      if (index === CONSULT_SQUINT_PLACE && into < hold) {
        const focus = Math.sin((Math.PI * into) / hold);
        offset.lidLeft = CONSULT_SQUINT * focus;
        offset.lidRight = CONSULT_SQUINT * focus;
        offset.lift = -2 * focus;
        offset.squash = -0.008 * focus;
      }
      break;
    }
    case "wander": {
      // A held look at each place and a slow, eased move to the next; the lids droop a little more
      // as the look goes up, and the figure sighs, sinking slightly, on the way back.
      const at = elapsed % (WANDER_MS * WANDER_PLACES.length);
      const index = Math.floor(at / WANDER_MS);
      const from = WANDER_PLACES[index]!;
      const to = WANDER_PLACES[(index + 1) % WANDER_PLACES.length]!;
      const into = at - index * WANDER_MS;
      const move =
        into < WANDER_MS - WANDER_MOVE_MS
          ? 0
          : easeInOut((into - (WANDER_MS - WANDER_MOVE_MS)) / WANDER_MOVE_MS);
      offset.gazeX = from.x + (to.x - from.x) * move;
      offset.gazeY = from.y + (to.y - from.y) * move;
      const upward = Math.max(0, -offset.gazeY);
      offset.lidLeft = 0.08 + 0.1 * upward;
      offset.lidRight = 0.08 + 0.1 * upward;
      offset.tilt = 1.2 * offset.gazeX;
      offset.squash = -0.008 * Math.sin((TAU * elapsed) / (WANDER_MS * WANDER_PLACES.length));
      break;
    }
    case "innocent": {
      // Up and away, across, a quick peek back, and away again; the head sways as if whistling.
      const cycle = INNOCENT_PLACES.reduce((sum, place) => sum + place.hold, 0);
      let at = elapsed % cycle;
      let index = 0;
      while (at >= INNOCENT_PLACES[index]!.hold) {
        at -= INNOCENT_PLACES[index]!.hold;
        index += 1;
      }
      const from = INNOCENT_PLACES[index]!;
      const to = INNOCENT_PLACES[(index + 1) % INNOCENT_PLACES.length]!;
      const moveFrom = Math.max(0, from.hold - INNOCENT_MOVE_MS);
      const move = at < moveFrom ? 0 : easeInOut((at - moveFrom) / (from.hold - moveFrom));
      offset.gazeX = from.x + (to.x - from.x) * move;
      offset.gazeY = from.y + (to.y - from.y) * move;
      offset.tilt = 3 * Math.sin((TAU * elapsed) / 2_400);
      offset.lift = 1.2 * Math.sin((TAU * elapsed) / 1_200);
      break;
    }
    case "doze": {
      const phase = Math.sin((TAU * elapsed) / 4_800);
      offset.squash = 0.016 * phase;
      offset.lift = 1.8 * phase;
      break;
    }
  }
  return offset;
}

/**
 * The arrival gesture's offset at `elapsed`, added after the springs (crisp, and gone by its end, so
 * the springs' pose takes over with nothing to catch up).
 */
export function entranceOffset(state: CharacterState, elapsed: number): Pose {
  const offset = zeroPose();
  const entrance = STATES[state].entrance;
  if (entrance === "hop" && elapsed >= 0 && elapsed < HOP_MS) {
    // Gather (0–110 ms), spring up (110–270), land with a small give (270–450).
    if (elapsed < 110) {
      const t = elapsed / 110;
      offset.squash = -0.05 * Math.sin((t * Math.PI) / 2);
    } else if (elapsed < 270) {
      const t = (elapsed - 110) / 160;
      offset.lift = 26 * Math.sin(t * Math.PI);
      // From the gathered squash to a slight stretch at the top, and back to nothing as it lands.
      offset.squash = 0.04 * Math.sin(t * Math.PI) - 0.05 * (1 - t) ** 2;
    } else {
      const t = (elapsed - 270) / 180;
      offset.squash = -0.035 * Math.sin(t * Math.PI);
    }
  } else if (entrance === "settle" && elapsed >= 0 && elapsed < SETTLE_MS) {
    const t = elapsed / SETTLE_MS;
    offset.lift = -5 * Math.sin(t * Math.PI);
    offset.squash = -0.012 * Math.sin(t * Math.PI);
  }
  return offset;
}

/** Whether the arrival gesture is still playing at `elapsed`. */
export function entranceActive(state: CharacterState, elapsed: number): boolean {
  const entrance = STATES[state].entrance;
  if (entrance === "hop") return elapsed < HOP_MS;
  if (entrance === "settle") return elapsed < SETTLE_MS;
  return false;
}

/** A small, stable hash, so each character blinks on its own rhythm but the same way every time. */
function hash(seed: number, n: number): number {
  let x = (seed * 374_761_393 + n * 668_265_263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1_274_126_177);
  return ((x ^ (x >>> 16)) >>> 0) / 4_294_967_295;
}

/** The times, in ms after a state arrived, at which blinks start, up to `until`. */
export function blinkTimes(seed: number, until: number): number[] {
  const times: number[] = [];
  let at = FIRST_BLINK_MS;
  let n = 0;
  while (at < until) {
    times.push(at);
    n += 1;
    at += BLINK_GAP_MIN_MS + hash(seed, n) * BLINK_GAP_SPREAD_MS;
  }
  return times;
}

/** How closed a blink starting at `start` holds the lids at `now`: 0 to 1. */
export function blinkClosure(start: number, now: number): number {
  const t = now - start;
  if (t < 0 || t >= BLINK_MS) return 0;
  if (t < BLINK_CLOSE_MS) return t / BLINK_CLOSE_MS;
  if (t < BLINK_CLOSE_MS + BLINK_HOLD_MS) return 1;
  return 1 - (t - BLINK_CLOSE_MS - BLINK_HOLD_MS) / (BLINK_MS - BLINK_CLOSE_MS - BLINK_HOLD_MS);
}

/**
 * The pointer's pull on the gaze (§6): the pointer's offset from the character's centre, softly
 * bounded so a far pointer reaches the edge of the eyes' travel without ever passing it, and a near
 * one is followed in proportion. `reach` is the distance, in CSS pixels, at which the look is about
 * two thirds of the way to its edge.
 */
export function gazeToward(dx: number, dy: number, reach: number): { x: number; y: number } {
  const x = dx / reach;
  const y = dy / reach;
  return { x: x / Math.sqrt(1 + x * x), y: y / Math.sqrt(1 + y * y) };
}

/** Clamps a value into [min, max]. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * The target pose at `elapsed` ms into `state`: its still pose, steered toward the pointer by its
 * attention where there is a pointer to follow, plus its own motion at `strength`.
 */
export function targetPose(
  state: CharacterState,
  elapsed: number,
  strength: number,
  pointer: { x: number; y: number } | null,
  readingSign: 1 | -1,
): Pose {
  const definition = STATES[state];
  const target = { ...definition.pose };
  if (pointer !== null && definition.attention > 0) {
    // A state that avoids the pointer looks to the other side of it, and up.
    const look = definition.avoids
      ? { x: -pointer.x, y: Math.min(-0.4, -Math.abs(pointer.y)) }
      : pointer;
    target.gazeX += (look.x - target.gazeX) * definition.attention;
    target.gazeY += (look.y - target.gazeY) * definition.attention;
  }
  if (strength > 0) {
    const offset = ambientOffset(state, elapsed, readingSign);
    for (const key of POSE_KEYS) target[key] += offset[key] * strength;
  }
  target.gazeX = clamp(target.gazeX, -1, 1);
  target.gazeY = clamp(target.gazeY, -1, 1);
  target.lidLeft = clamp(target.lidLeft, 0, 1);
  target.lidRight = clamp(target.lidRight, 0, 1);
  return target;
}
