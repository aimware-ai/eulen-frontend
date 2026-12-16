import { EYES, GROUND, LID_TRAVEL } from "./geometry";
import type { Pose } from "./states";

/**
 * A pose turned into the drawing's transforms (docs/design/17-character.md §2, §5): one function, used
 * for the first render and for every frame after it, so the still drawing and the moving one can never
 * disagree. Only transforms and opacity change: nothing here lays anything out.
 */

/** How far each part travels at the edge of the gaze, in drawing units. */
const PUPIL_X = 10;
const PUPIL_Y = 13;
/** The face slides with the gaze and the sheen against it: the head seems to turn (§2). */
const FACE_X = 11;
const FACE_Y = 8;
const SHEEN_X = -16;
const SHEEN_Y = -10;
/** The figure leans a little toward where it looks. */
const GAZE_TILT = 2.2;

export interface Drawing {
  figure: string;
  shadow: string;
  shadowOpacity: number;
  sheen: string;
  face: string;
  pupils: readonly [string, string];
  lids: readonly [string, string];
  /** The closed eye's resting line: shown only as the lids meet, and not while content. */
  closedOpacity: readonly [number, number];
  /** The closed eye's content line, as the lids meet with `smile`. */
  contentOpacity: readonly [number, number];
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** One value for each eye, physical left then right. */
function pair<T>(each: (index: 0 | 1) => T): readonly [T, T] {
  return [each(0), each(1)];
}

/** 0 below `from`, 1 above `to`, smooth between. */
function smoothstep(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

export function drawingOf(pose: Pose): Drawing {
  const sy = 1 + pose.squash;
  const sx = 1 - pose.squash * 0.7;
  const tilt = pose.tilt + pose.gazeX * GAZE_TILT;
  const { x: gx, y: gy } = GROUND;
  const figure =
    `translate(0 ${round(-pose.lift)}) rotate(${round(tilt)} ${gx} ${gy}) ` +
    `translate(${gx} ${gy}) scale(${round(sx * 1000) / 1000} ${round(sy * 1000) / 1000}) translate(${-gx} ${-gy})`;
  // The contact shadow tightens and fades as the figure rises.
  const rise = Math.max(0, pose.lift);
  const shadowScale = 1 - Math.min(0.35, rise / 80);
  const shadow = `translate(${gx} 0) scale(${round(shadowScale * 1000) / 1000} 1) translate(${-gx} 0)`;
  const lids = [pose.lidLeft, pose.lidRight] as const;
  const content = clamp01(pose.smile);
  return {
    figure,
    shadow,
    shadowOpacity: round(1 - Math.min(0.5, rise / 60)),
    sheen: `translate(${round(pose.gazeX * SHEEN_X)} ${round(pose.gazeY * SHEEN_Y)})`,
    face: `translate(${round(pose.gazeX * FACE_X)} ${round(pose.gazeY * FACE_Y)})`,
    pupils: pair((i) => {
      const eye = EYES[i];
      return `translate(${round(eye.cx + pose.gazeX * PUPIL_X)} ${round(eye.cy + pose.gazeY * PUPIL_Y)})`;
    }),
    lids: pair((i) => {
      const eye = EYES[i];
      return `translate(${eye.cx} ${round(eye.cy + clamp01(lids[i]) * LID_TRAVEL)})`;
    }),
    closedOpacity: pair((i) => round(smoothstep(0.82, 0.98, lids[i]) * (1 - content))),
    contentOpacity: pair((i) => round(smoothstep(0.82, 0.98, lids[i]) * content)),
  };
}
