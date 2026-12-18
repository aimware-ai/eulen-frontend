/**
 * The character's states (docs/design/17-character.md §4): the one place each state's pose, how it
 * moves while it holds, how it arrives and how far the pointer may steer it are written. A state names
 * something the product's data says, never a mood the character invents; the caller maps its data to
 * one of these and says the same thing in words beside it.
 */

/** Every state, in the order the spec lists them. */
export const CHARACTER_STATES = [
  "idle",
  "waiting",
  "thinking",
  "working",
  "listening",
  "completed",
  "sleeping",
  "failed",
] as const;

export type CharacterState = (typeof CHARACTER_STATES)[number];

export function isCharacterState(value: unknown): value is CharacterState {
  return typeof value === "string" && (CHARACTER_STATES as readonly string[]).includes(value);
}

/**
 * A pose: everything the drawing can do, as numbers the springs move between.
 * - `gazeX`, `gazeY`: where the eyes look, -1 to 1 each, physical (right and down are positive).
 * - `lidLeft`, `lidRight`: each upper lid, 0 open to 1 closed (physical left and right eye).
 * - `smile`: how content the closed eyes are, 0 (a resting line, curving down) to 1 (curving up).
 * - `tilt`: the figure's lean in degrees about its ground point, clockwise positive.
 * - `lift`: how far the figure rises off its ground, in drawing units (negative sinks it).
 * - `squash`: its stretch, positive taller and narrower, negative shorter and wider.
 */
export interface Pose {
  gazeX: number;
  gazeY: number;
  lidLeft: number;
  lidRight: number;
  smile: number;
  tilt: number;
  lift: number;
  squash: number;
}

export const POSE_KEYS = [
  "gazeX",
  "gazeY",
  "lidLeft",
  "lidRight",
  "smile",
  "tilt",
  "lift",
  "squash",
] as const satisfies readonly (keyof Pose)[];

/**
 * How a state moves while it holds (17-character.md §5.2), each very small:
 * - `breathe`: a slow rise and fall;
 * - `ponder`: the gaze drifting along the top of its look, the head swaying with it;
 * - `scan`: the eyes reading line after line, in the reading direction of the page;
 * - `consult`: the look resting on one place after another across, as on several voices in turn, the
 *   eyes narrowing now and then on one of them, as when listening closely;
 * - `wander`: a bored look about, to one side, to the other, then up, as a wait drags on;
 * - `innocent`: the look up and away, swaying, with one quick peek back, as if it had nothing to do
 *   with what happened;
 * - `doze`: a sleeper's deeper, slower breath.
 */
export type Ambient = "breathe" | "ponder" | "scan" | "consult" | "wander" | "innocent" | "doze";

/**
 * A one-time gesture as a state arrives (§5.3), inside the 450 ms outcome budget (09-motion.md M4):
 * - `hop`: one small hop and landing, for work that finished;
 * - `settle`: a slight sink and recovery, for something that did not work.
 */
export type Entrance = "hop" | "settle";

export interface StateDefinition {
  /** The still pose: what the state looks like, and all of it under reduced motion. */
  pose: Pose;
  /** How far the pointer steers the gaze, 0 (not at all) to 1 (fully). */
  attention: number;
  /** Whether the look turns away from the pointer, up and to the other side, rather than toward it. */
  avoids?: boolean;
  /** Whether the eyes blink while the state's motion runs. */
  blinks: boolean;
  ambient: Ambient;
  entrance: Entrance | null;
  /**
   * How quickly the springs carry the figure into this state, 1 being the standard, for as long as it
   * arrives (`ARRIVAL_MS`): falling asleep is slow, everything else arrives at the standard pace.
   */
  tempo: number;
}

const OPEN: Pose = {
  gazeX: 0,
  gazeY: 0,
  lidLeft: 0.06,
  lidRight: 0.06,
  smile: 0,
  tilt: 0,
  lift: 0,
  squash: 0,
};

export const STATES: Readonly<Record<CharacterState, StateDefinition>> = {
  /** Ready, nothing under way: looking out, a little toward where the source mark looks. */
  idle: {
    pose: { ...OPEN, gazeX: 0.18 },
    attention: 0.9,
    blinks: true,
    ambient: "breathe",
    entrance: null,
    tempo: 1,
  },
  /**
   * The student is writing to Eulen: it waits, a little bored, lids heavy, looking about and up as if
   * wondering how much longer, then settling with its look down to where they write.
   */
  waiting: {
    pose: { ...OPEN, gazeX: 0.1, gazeY: 0.4, lidLeft: 0.3, lidRight: 0.3, tilt: 3, lift: 1 },
    attention: 0.25,
    blinks: true,
    ambient: "wander",
    entrance: null,
    tempo: 1,
  },
  /**
   * Before the first word: the figure gathers into three bouncing dots (eulen-character.css); behind
   * them its look turns up and aside, as when working something out, and is there when they part.
   */
  thinking: {
    pose: {
      ...OPEN,
      gazeX: 0.55,
      gazeY: -0.8,
      lidLeft: 0.02,
      lidRight: 0.02,
      tilt: -4,
      lift: 3,
    },
    attention: 0,
    blinks: false,
    ambient: "ponder",
    entrance: null,
    tempo: 1,
  },
  /** Reading the student's files or the sources: eyes down, scanning line by line. */
  working: {
    pose: { ...OPEN, gazeY: 0.5, lidLeft: 0.2, lidRight: 0.2, tilt: 1.5, lift: 1 },
    attention: 0,
    blinks: false,
    ambient: "scan",
    entrance: null,
    tempo: 1,
  },
  /**
   * Hearing several views out: level, attentive, the look resting on one and then another across
   * (Council's views forming, 30-council-and-tasks.md; 17-character.md §4).
   */
  listening: {
    pose: { ...OPEN, gazeY: -0.08, lidLeft: 0.02, lidRight: 0.02, lift: 2 },
    attention: 0.4,
    blinks: true,
    ambient: "consult",
    entrance: null,
    tempo: 1,
  },
  /** Done: eyes closed and content, one small hop on arrival and nothing more. */
  completed: {
    pose: { ...OPEN, lidLeft: 1, lidRight: 1, smile: 1, lift: 2 },
    attention: 0,
    blinks: false,
    ambient: "breathe",
    entrance: "hop",
    tempo: 1,
  },
  /** Nothing due, nothing to do now: eyes closed, settled lower, breathing slowly. */
  sleeping: {
    pose: {
      ...OPEN,
      gazeY: 0.3,
      lidLeft: 1,
      lidRight: 1,
      tilt: 4,
      lift: -6,
      squash: -0.022,
    },
    attention: 0,
    blinks: false,
    ambient: "doze",
    entrance: null,
    tempo: 0.45,
  },
  /**
   * Something could not be shown or done: after a small "oops", it looks up and away, swaying a
   * little, as if it had nothing to do with it, and turns its look away from the pointer; never sad
   * (16-brand.md §2), and the words below say what to do.
   */
  failed: {
    pose: {
      ...OPEN,
      gazeX: 0.5,
      gazeY: -0.6,
      lidLeft: 0.1,
      lidRight: 0.1,
      tilt: 3,
    },
    attention: 0.45,
    avoids: true,
    blinks: true,
    ambient: "innocent",
    entrance: "settle",
    tempo: 1,
  },
};
