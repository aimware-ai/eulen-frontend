import { cancelFrame, frame, frameData } from "motion";
import {
  BLINK_MS,
  blinkClosure,
  clamp,
  entranceOffset,
  gazeToward,
  HOP_MS,
  type Springs,
  springsAt,
  springsAtRest,
  stepSprings,
  zeroPose,
} from "../../../../src/components/eulen-character/motion";
import { pointerPoint, subscribePointer } from "../../../../src/components/eulen-character/pointer";
import { type Pose, POSE_KEYS } from "../../../../src/components/eulen-character/states";

/**
 * What moves a pair of Eulen's eyes on this page, wherever they are drawn: two letters of a headline, the
 * whole figure, or the hero's face as it draws back. The springs, the blink and the look toward a point
 * are the character's own (src/components/eulen-character/motion.ts), so it is the same Eulen everywhere;
 * what is new is that a scene can direct it: look there, be sleepy, wink, shake its head.
 *
 * It runs on Motion's frame loop, reads in the read step and writes in the render step, and stops as soon
 * as nothing moves or the eyes are off screen.
 */

export interface Point {
  x: number;
  y: number;
}

/**
 * Where the eyes look: after the pointer, at a place on the page, or as posed. A place that moves by itself
 * says so for as long as it does (`moving`), so the eyes keep up with it.
 */
export type Look =
  | { kind: "pointer" }
  | { kind: "at"; point: () => Point | null; moving?: () => boolean }
  | { kind: "posed" };

/** A one-time gesture a scene asks for. */
export type Gesture = "hop" | "no" | "yes" | "poke-left" | "poke-right" | "wink" | "blink";

/** What draws the pose: the letters, the figure or the hero. */
export interface EyeHost {
  element: Element;
  /** The middle of the two eyes in the viewport, for aiming a look; read in the read step. */
  centre: () => Point;
  draw: (pose: Pose) => void;
}

/** The distance, in CSS pixels, at which a look is two thirds of the way to the edge of its travel. */
const REACH_PX = 340;
const MAX_FRAME_S = 0.1;
const BLINK_GAP_MIN_MS = 2_400;
const BLINK_GAP_SPREAD_MS = 1_800;
/**
 * How long the eyes go on blinking by themselves after the visitor last did something, or they came on
 * screen. Nothing on the page moves by itself for longer than five seconds, so there is nothing to pause
 * (WCAG 2.2.2).
 */
const ATTENTION_MS = 4_500;
/** One blink in this many comes as two, as real ones do. */
const DOUBLE_BLINK_ODDS = 5;

const TAU = Math.PI * 2;

const GESTURE_MS: Readonly<Record<Gesture, number>> = {
  hop: HOP_MS,
  no: 900,
  yes: 760,
  "poke-left": 900,
  "poke-right": 900,
  wink: 420,
  blink: BLINK_MS,
};

/** A gesture's offset at `t` ms, added over the springs, and nothing at both of its ends. */
export function gestureOffset(gesture: Gesture, t: number): Pose {
  const offset = zeroPose();
  const length = GESTURE_MS[gesture];
  if (t < 0 || t >= length) return offset;
  const u = t / length;
  const fade = Math.sin(Math.PI * u);
  switch (gesture) {
    case "hop":
      return entranceOffset("completed", t);
    case "no":
      offset.gazeX = 1.3 * fade * Math.sin(TAU * 2.5 * u);
      offset.tilt = 3 * fade * Math.sin(TAU * 2.5 * u);
      break;
    case "yes":
      offset.gazeY = 1.1 * fade * Math.sin(TAU * 2 * u);
      offset.squash = -0.03 * fade * Math.sin(TAU * 2 * u);
      break;
    case "poke-left":
    case "poke-right": {
      // Both eyes shut at the touch; the poked one is the slower to open again.
      const shut = (until: number) => (u < 0.06 ? u / 0.06 : clamp((until - u) / 0.12, 0, 1));
      const left = gesture === "poke-left";
      offset.lidLeft = shut(left ? 0.98 : 0.42);
      offset.lidRight = shut(left ? 0.42 : 0.98);
      offset.gazeX = (left ? 0.9 : -0.9) * fade;
      offset.tilt = (left ? 4 : -4) * fade;
      offset.squash = -0.05 * fade;
      break;
    }
    case "wink":
      offset.lidRight = u < 0.2 ? u / 0.2 : clamp((1 - u) / 0.3, 0, 1);
      break;
    case "blink": {
      const closure = blinkClosure(0, t);
      offset.lidLeft = closure;
      offset.lidRight = closure;
      break;
    }
  }
  return offset;
}

let seeds = 0;

export class EyeRig {
  private host: EyeHost | null = null;
  private base: Pose;
  private readonly springs: Springs;
  private look: Look = { kind: "pointer" };
  private readonly gestures: { gesture: Gesture; at: number | null }[] = [];
  private aim: Point | null = null;
  private visible = false;
  private running = false;
  private reduced = true;
  private lastTime: number | null = null;
  private blinkTimer: ReturnType<typeof setTimeout> | undefined;
  private secondBlink: ReturnType<typeof setTimeout> | undefined;
  /** When the visitor last did something these eyes would notice. */
  private stirred = Number.NEGATIVE_INFINITY;
  private random = (seeds += 1) * 7919;

  constructor(pose: Partial<Pose> = {}) {
    this.base = { ...zeroPose(), ...pose };
    this.springs = springsAt(this.base);
  }

  /** The pose the eyes are drawn in before anything moves: the server's, and the first render's. */
  still(): Pose {
    return { ...this.base };
  }

  /** Gives the rig something to draw on; returns the way to take it away. */
  attach(host: EyeHost): () => void {
    this.host = host;
    const stopPointer = subscribePointer(() => {
      this.stir();
      if (this.look.kind === "pointer") this.wake();
    });
    const onScroll = () => {
      this.stir();
      if (this.look.kind === "at") this.wake();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    const observer = new IntersectionObserver((entries) => {
      if (this.host !== host) return;
      for (const entry of entries) this.setVisible(entry.isIntersecting);
    });
    observer.observe(host.element);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      stopPointer();
      // Another drawing may have taken the eyes over already: letting go is then only of one's own.
      if (this.host !== host) return;
      this.setVisible(false);
      this.host = null;
    };
  }

  /** Whether motion is reduced: the eyes then take each pose at once, and never blink. */
  setMotion(reduced: boolean) {
    this.reduced = reduced;
    this.stir();
    this.wake();
  }

  /** Changes how the eyes are held: their lids, their smile, the figure's lean. */
  pose(change: Partial<Pose>) {
    this.base = { ...this.base, ...change };
    this.wake();
  }

  lookAt(look: Look) {
    this.look = look;
    this.wake();
  }

  play(gesture: Gesture) {
    if (this.reduced) return;
    this.gestures.push({ gesture, at: null });
    this.wake();
  }

  /** Draws again: something outside the pose changed (the hero's scroll, the quiz's turn). */
  wake() {
    if (this.host === null) return;
    if (this.reduced) {
      this.stop();
      this.settle();
      return;
    }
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

  private setVisible(visible: boolean) {
    this.visible = visible;
    if (visible) {
      this.stir();
      this.wake();
    } else {
      this.restBlink();
      this.stop();
    }
  }

  /** Reduced motion: the pose alone, with a look only where a scene points at something. */
  private settle() {
    this.aim = this.look.kind === "at" ? this.toward(this.look.point()) : null;
    const target = this.target();
    Object.assign(this.springs.value, target);
    Object.assign(this.springs.velocity, zeroPose());
    this.host?.draw(target);
  }

  private toward(point: Point | null): Point | null {
    if (point === null || this.host === null) return null;
    const centre = this.host.centre();
    return gazeToward(point.x - centre.x, point.y - centre.y, REACH_PX);
  }

  private target(): Pose {
    const target = { ...this.base };
    if (this.aim !== null) {
      target.gazeX = clamp(this.aim.x, -1, 1);
      target.gazeY = clamp(this.aim.y, -1, 1);
    }
    return target;
  }

  private readonly read = () => {
    if (this.look.kind === "pointer") this.aim = this.toward(pointerPoint());
    else if (this.look.kind === "at") this.aim = this.toward(this.look.point());
    else this.aim = null;
  };

  private readonly render = () => {
    const now = frameData.timestamp;
    const dt = this.lastTime === null ? 0 : Math.min(MAX_FRAME_S, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const target = this.target();
    stepSprings(this.springs, target, dt, 1);

    const pose: Pose = { ...this.springs.value };
    for (let index = this.gestures.length - 1; index >= 0; index -= 1) {
      const playing = this.gestures[index]!;
      playing.at ??= now;
      const elapsed = now - playing.at;
      if (elapsed >= GESTURE_MS[playing.gesture]) {
        this.gestures.splice(index, 1);
        continue;
      }
      const offset = gestureOffset(playing.gesture, elapsed);
      for (const key of POSE_KEYS) {
        // Lids meet, they don't add up: the lower of the two wins.
        if (key === "lidLeft" || key === "lidRight") pose[key] = Math.max(pose[key], offset[key]);
        else pose[key] += offset[key];
      }
    }
    this.host?.draw(pose);
    const following = this.look.kind === "at" && (this.look.moving?.() ?? false);
    if (!following && this.gestures.length === 0 && springsAtRest(this.springs, target))
      this.stop();
  };

  /** The visitor did something: the eyes are awake to it, and blink for a while. */
  private stir() {
    this.stirred = performance.now();
    if (this.reduced || !this.visible) this.restBlink();
    else if (this.blinkTimer === undefined) this.scheduleBlink();
  }

  private restBlink() {
    clearTimeout(this.blinkTimer);
    clearTimeout(this.secondBlink);
    this.blinkTimer = undefined;
  }

  private scheduleBlink() {
    this.random = (Math.imul(this.random, 1_103_515_245) + 12_345) & 0x7fffffff;
    const wait = BLINK_GAP_MIN_MS + (this.random / 0x7fffffff) * BLINK_GAP_SPREAD_MS;
    this.blinkTimer = setTimeout(() => {
      this.blinkTimer = undefined;
      if (performance.now() - this.stirred > ATTENTION_MS) return;
      this.play("blink");
      if (this.random % DOUBLE_BLINK_ODDS === 0)
        this.secondBlink = setTimeout(() => this.play("blink"), BLINK_MS + 60);
      this.scheduleBlink();
    }, wait);
  }
}
