import { cancelFrame, frame, frameData } from "motion";
import { type Drawing, drawingOf } from "./drawing";
import {
  ambientActive,
  ambientStrength,
  BLINK_MS,
  blinkClosure,
  blinkTimes,
  AMBIENT_BRIEF_MS,
  entranceActive,
  entranceOffset,
  gazeToward,
  type Springs,
  springsAt,
  springsAtRest,
  springTempo,
  stepSprings,
  targetPose,
} from "./motion";
import { pointerPoint } from "./pointer";
import { type CharacterState, type Pose, POSE_KEYS, STATES } from "./states";

/** The drawing's moving parts, found once after the first render. */
export interface CharacterParts {
  root: SVGSVGElement;
  figure: SVGGElement;
  shadow: SVGGElement;
  sheen: SVGGElement;
  face: SVGGElement;
  pupils: readonly [SVGGElement, SVGGElement];
  lids: readonly [SVGPathElement, SVGPathElement];
  closed: readonly [SVGPathElement, SVGPathElement];
  content: readonly [SVGPathElement, SVGPathElement];
}

export interface AnimatorOptions {
  state: CharacterState;
  /** Whether the pointer may steer the gaze at all (the caller's `trackPointer`). */
  track: boolean;
  /** `loop`: the state's motion runs while the state holds (work the student started). */
  loop: boolean;
  /**
   * Paced by an outside rhythm (the caller's `beat`): it holds still on arrival, and its state's motion
   * plays only when the state changes here or the beat moves on to a new non-null value.
   */
  paced: boolean;
  beat: number | null;
}

/** How far back a quiet arrival is dated: past every state's motion and gesture. */
const QUIET_MS = 60_000;

/** A frame after a long stall (a hidden tab, a slow device) moves the springs this far at most. */
const MAX_FRAME_S = 0.1;
/** A gaze jump this large, made by the student's pointer, comes with a blink, as a glance does. */
const GLANCE_BLINK = 0.9;
/** The distance, in CSS pixels, at which the pointer pulls the look two thirds of the way (§6). */
const REACH_PX = 420;

/** Writes a drawing into the parts: only `transform` and `opacity`, nothing that lays out. */
export function applyDrawing(parts: CharacterParts, drawing: Drawing) {
  parts.figure.setAttribute("transform", drawing.figure);
  parts.shadow.setAttribute("transform", drawing.shadow);
  parts.shadow.style.opacity = String(drawing.shadowOpacity);
  parts.sheen.setAttribute("transform", drawing.sheen);
  parts.face.setAttribute("transform", drawing.face);
  for (const index of [0, 1] as const) {
    parts.pupils[index].setAttribute("transform", drawing.pupils[index]);
    parts.lids[index].setAttribute("transform", drawing.lids[index]);
    parts.closed[index].style.opacity = String(drawing.closedOpacity[index]);
    parts.content[index].style.opacity = String(drawing.contentOpacity[index]);
  }
}

let seeds = 0;

/**
 * One character's motion (docs/design/17-character.md §5–§6). It runs on Motion's own frame loop
 * (`frame`), the one animation loop in the app (FRONTEND_TECH_STACK.md §2.1): it reads where the
 * character is in the read step and writes in the render step, so it never forces a layout. It runs
 * only while there is something to move, and stops as soon as the figure is still.
 */
export class CharacterAnimator {
  private readonly parts: CharacterParts;
  private options: AnimatorOptions;
  private readonly springs: Springs;
  private readonly seed = (seeds += 1);
  private enteredAt: number | null = null;
  private lastTime: number | null = null;
  private blinks: number[] = [];
  private extraBlinks: number[] = [];
  private pointer: { x: number; y: number } | null = null;
  private readingSign: 1 | -1 = 1;
  private visible = false;
  private running = false;
  private lastPointer: { x: number; y: number } | null = null;
  /** Holding still on arrival: a paced character's state has not been seen to begin here yet. */
  private quiet: boolean;

  constructor(parts: CharacterParts, options: AnimatorOptions) {
    this.parts = parts;
    this.options = options;
    this.springs = springsAt(STATES[options.state].pose);
    this.quiet = options.paced;
  }

  /**
   * A new state or option. A new state starts its motion and gesture over from where the figure is; so
   * does a paced character's new beat, which replays its state's motion.
   */
  update(options: AnimatorOptions) {
    const changed = options.state !== this.options.state;
    const beaten = options.paced && options.beat !== null && options.beat !== this.options.beat;
    this.options = options;
    if (changed || beaten) {
      this.enteredAt = null;
      this.quiet = false;
    }
    this.wake();
  }

  /** Whether the character is on screen: off screen it does not move at all. */
  setVisible(visible: boolean) {
    this.visible = visible;
    if (visible) this.wake();
    else this.stop();
  }

  /** The pointer moved, tapped or left. */
  pointerChanged() {
    if (this.options.track && STATES[this.options.state].attention > 0) this.wake();
  }

  /** Stops for good (the character left the page). */
  dispose() {
    this.stop();
  }

  private wake() {
    if (this.running || !this.visible) return;
    this.running = true;
    this.lastTime = null;
    frame.read(this.read, true);
    frame.render(this.render, true);
  }

  private stop() {
    if (!this.running) return;
    this.running = false;
    cancelFrame(this.read);
    cancelFrame(this.render);
  }

  /** Read step: where the character is on the page, for the pointer, and the page's direction. */
  private readonly read = () => {
    const { state, track } = this.options;
    if (this.enteredAt === null) {
      // Read once per state: only the scan uses it, and the page's direction does not change mid-state.
      this.readingSign = getComputedStyle(this.parts.root).direction === "rtl" ? -1 : 1;
    }
    const point = pointerPoint();
    if (!track || point === null || STATES[state].attention === 0) {
      this.pointer = null;
      return;
    }
    const box = this.parts.root.getBoundingClientRect();
    // The eyes sit about a third of the way down the drawing.
    this.pointer = gazeToward(
      point.x - (box.left + box.width / 2),
      point.y - (box.top + box.height * 0.38),
      REACH_PX,
    );
  };

  /** Render step: the springs, the state's motion, its gesture and blinks, written to the drawing. */
  private readonly render = () => {
    const now = frameData.timestamp;
    const { state, paced } = this.options;
    // Paced, the state's motion is the beat's: never left running on its own.
    const loop = this.options.loop && !paced;
    const definition = STATES[state];
    if (this.enteredAt === null) {
      // Holding still on arrival: as if the state's motion and gesture had long since played.
      this.enteredAt = this.quiet ? now - QUIET_MS : now;
      this.blinks = definition.blinks ? blinkTimes(this.seed, AMBIENT_BRIEF_MS - BLINK_MS) : [];
      this.extraBlinks = [];
    }
    const elapsed = now - this.enteredAt;
    const dt = this.lastTime === null ? 0 : Math.min(MAX_FRAME_S, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (loop && definition.blinks && elapsed > (this.blinks.at(-1) ?? 0)) {
      // A looping state keeps blinking: its next blinks, a window ahead.
      this.blinks = blinkTimes(this.seed, elapsed + AMBIENT_BRIEF_MS);
    }
    this.glanceBlink(elapsed);

    const strength = ambientStrength(elapsed, loop);
    const target = targetPose(state, elapsed, strength, this.pointer, this.readingSign);
    stepSprings(this.springs, target, dt, springTempo(state, elapsed));

    const pose: Pose = { ...this.springs.value };
    const gesture = entranceOffset(state, elapsed);
    for (const key of POSE_KEYS) pose[key] += gesture[key];
    const blink = this.blinkAt(elapsed);
    pose.lidLeft = Math.max(pose.lidLeft, blink);
    pose.lidRight = Math.max(pose.lidRight, blink);
    applyDrawing(this.parts, drawingOf(pose));

    const blinking = blink > 0 || [...this.blinks, ...this.extraBlinks].some((at) => at > elapsed);
    const moving =
      ambientActive(elapsed, loop) ||
      entranceActive(state, elapsed) ||
      (blinking && definition.blinks) ||
      !springsAtRest(this.springs, target);
    if (!moving) this.stop();
  };

  /** A large glance the student's pointer caused comes with one blink. */
  private glanceBlink(elapsed: number) {
    const pointer = this.pointer;
    const last = this.lastPointer;
    this.lastPointer = pointer;
    if (!STATES[this.options.state].blinks || pointer === null) return;
    const jump = last === null ? 2 : Math.hypot(pointer.x - last.x, pointer.y - last.y);
    const busy = [...this.blinks, ...this.extraBlinks].some(
      (at) => elapsed - at < BLINK_MS * 4 && elapsed - at > -BLINK_MS,
    );
    if (jump >= GLANCE_BLINK && !busy) this.extraBlinks.push(elapsed);
  }

  private blinkAt(elapsed: number): number {
    let closure = 0;
    for (const at of this.blinks) closure = Math.max(closure, blinkClosure(at, elapsed));
    for (const at of this.extraBlinks) closure = Math.max(closure, blinkClosure(at, elapsed));
    return closure;
  }
}
