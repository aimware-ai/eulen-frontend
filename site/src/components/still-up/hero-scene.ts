import { cancelFrame, frame, frameData } from "motion";
import { drawingOf } from "../../../../src/components/eulen-character/drawing";
import { GROUND } from "../../../../src/components/eulen-character/geometry";
import type { Pose } from "../../../../src/components/eulen-character/states";
import { type EyeParts, type EyePlace, eyeDrawing, paintEye } from "./eye";
import { FACE, FIGURE_TRAVEL } from "./Owl";
import { between, clamp01, fallAt, type PullBack, pullBackAt } from "./pull-back";
import type { EyeRig } from "./rig";
import type { WordShape } from "./word-shapes";

/** The hero's moving parts. */
export interface HeroParts {
  section: HTMLElement;
  /** The part that holds still while the hero scrolls. */
  stage: HTMLElement;
  /** The blue, with the headline and what stands under it: at least as tall as the screen. */
  face: HTMLElement;
  /** The figure's place on the stage, its lean, and its two eyes. */
  place: SVGGElement;
  lean: SVGGElement;
  body: SVGPathElement;
  eyes: readonly [EyeParts, EyeParts];
  /** The headline's eye letters, which hold the eyes' place while the page is at its top. */
  word: SVGSVGElement;
  /** What lets go of the headline, letter by letter. */
  letters: readonly HTMLElement[];
  /** What stands under the headline. */
  foot: HTMLElement;
  /** An empty box where the figure ends up, so the layout decides it. */
  stand: HTMLElement;
  /** The two buttons over the eyes. */
  pokes: readonly HTMLElement[];
}

/** How far down the lids are by day once there is a whole owl to be sleepy; the letters stay open. */
const DAY_LIDS = 0.2;

/** How quickly the scene follows the scroll, per second: quick, with the wheel's steps smoothed out. */
const FOLLOW = 13;
const STILL = 0.0004;
/** Where in the scroll the eyes, alone on the blue, blink at the visitor. */
const BLINK_AT = 0.4;
const FOOT_GONE = 0.1;
/** The least a control may be across, in CSS pixels, however narrow the letter it lies on. */
const TARGET = 44;
/** The figure's height, from its ears to its ground. */
const FIGURE_HEIGHT = GROUND.y;

/** The hero's scroll: reads in the frame's read step, draws in its render step (pull-back.ts). */
export class HeroScene {
  private move: PullBack | null = null;
  /** Pixels in one unit of the headline's eye letters. */
  private unit = 1;
  private size = { width: 1, height: 1 };
  /** How much taller than the screen the face is: scrolled through before the stage holds. */
  private over = 0;
  private target = 0;
  private shown = 0;
  private last: number | null = null;
  private running = false;
  private pose: Pose;
  private readonly parts: HeroParts;
  private readonly shape: WordShape;
  private readonly rig: EyeRig;
  /** Whether it is an owl's night-time: its lids are light then. */
  private readonly awake: boolean;

  constructor(parts: HeroParts, shape: WordShape, rig: EyeRig, awake: boolean) {
    this.parts = parts;
    this.shape = shape;
    this.rig = rig;
    this.awake = awake;
    this.pose = rig.still();
  }

  start(): () => void {
    this.measure();
    const onScroll = () => this.follow();
    window.addEventListener("scroll", onScroll, { passive: true });
    const observer = new ResizeObserver(() => this.measure());
    observer.observe(this.parts.stage);
    observer.observe(this.parts.face);
    observer.observe(this.parts.word);
    // The headline's face arrives after the first layout; the letters' places are its.
    void document.fonts.ready.then(() => this.measure());
    const detach = this.rig.attach({
      element: this.parts.stage,
      centre: () => this.centre(),
      draw: (pose) => {
        this.pose = pose;
        this.draw();
      },
    });
    return () => {
      detach();
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelFrame(this.read);
      cancelFrame(this.render);
      for (const letter of this.parts.letters) letter.style.transform = "";
      this.parts.foot.style.cssText = "";
      this.parts.section.style.removeProperty("--up-hero-over");
    };
  }

  /** Where everything is, with the headline whole; then the scene as it stands at this scroll. */
  private measure() {
    const { section, stage, face, word, letters, stand, body, pokes } = this.parts;
    for (const letter of letters) letter.style.transform = "";
    this.over = Math.max(
      0,
      face.offsetHeight - Number.parseFloat(getComputedStyle(face).minHeight),
    );
    section.style.setProperty("--up-hero-over", `${this.over}px`);
    const box = stage.getBoundingClientRect();
    const drawn = word.getBoundingClientRect();
    if (box.width === 0 || drawn.width === 0) return;
    this.size = { width: box.width, height: box.height };
    this.unit = drawn.width / this.shape.width;
    const left = drawn.left - box.left;
    const base = drawn.top - box.top + this.shape.rise * this.unit;
    const letter = (eye: EyePlace): EyePlace => ({
      cx: left + eye.cx * this.unit,
      cy: base + eye.cy * this.unit,
      hw: eye.hw * this.unit,
      hh: eye.hh * this.unit,
      ...(eye.floor === undefined ? {} : { floor: base + eye.floor * this.unit }),
      ...(eye.shut === undefined ? {} : { shut: eye.shut * this.unit }),
    });
    const eyes = [letter(this.shape.eyes[0]), letter(this.shape.eyes[1])] as const;
    const screen = Math.min(box.height - this.over, window.innerHeight);
    const meet = { x: box.width / 2, y: this.over + screen * 0.47 };
    const place = stand.getBoundingClientRect();
    const from = { x: (eyes[0].cx + eyes[1].cx) / 2, y: (eyes[0].cy + eyes[1].cy) / 2 };
    this.move = {
      width: box.width,
      letters: eyes,
      meet,
      stand: {
        x: place.left - box.left + place.width / 2,
        y: place.bottom - box.top,
        scale: place.height / FIGURE_HEIGHT,
      },
      cover: Math.max(this.covering(body, from), this.covering(body, meet)) * 1.06,
    };
    // Each eye's button grows outward, never past the middle between the two.
    const { x: middle } = from;
    eyes.forEach((eye, index) => {
      const button = pokes[index];
      if (button === undefined) return;
      const half = eye.hw * 1.2;
      const width = Math.max(TARGET, half * 2);
      const edge =
        index === 0 ? Math.min(middle, eye.cx + half) - width : Math.max(middle, eye.cx - half);
      button.style.left = `${edge}px`;
      button.style.top = `${eye.cy - eye.hh}px`;
      button.style.width = `${width}px`;
      button.style.height = `${eye.hh * 2}px`;
    });
    this.target = this.progress();
    this.shown = this.target;
    this.draw();
  }

  /** The smallest scale at which the silhouette, held by its face at `face`, covers the whole stage. */
  private covering(body: SVGPathElement, face: { x: number; y: number }): number {
    const { width, height } = this.size;
    const edge: { x: number; y: number }[] = [];
    const steps = 12;
    for (let index = 0; index <= steps; index += 1) {
      const t = index / steps;
      edge.push({ x: t * width, y: 0 }, { x: t * width, y: height });
      edge.push({ x: 0, y: t * height }, { x: width, y: t * height });
    }
    const covers = (scale: number) =>
      edge.every((point) =>
        body.isPointInFill(
          new DOMPoint(FACE.x + (point.x - face.x) / scale, FACE.y + (point.y - face.y) / scale),
        ),
      );
    let low = 0.1;
    let high = 60;
    for (let round = 0; round < 22; round += 1) {
      const middle = (low + high) / 2;
      if (covers(middle)) high = middle;
      else low = middle;
    }
    return high;
  }

  private progress(): number {
    const { section, stage } = this.parts;
    const box = section.getBoundingClientRect();
    const travel = box.height - stage.offsetHeight;
    return travel <= 0 ? 0 : clamp01((-box.top - this.over) / travel);
  }

  private follow() {
    if (this.running) return;
    this.running = true;
    this.last = null;
    frame.read(this.read, true);
    frame.render(this.render, true);
  }

  private readonly read = () => {
    this.target = this.progress();
  };

  private readonly render = () => {
    const now = frameData.timestamp;
    const dt = this.last === null ? 1 / 60 : Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const before = this.shown;
    this.shown += (this.target - this.shown) * (1 - Math.exp(-FOLLOW * dt));
    if (Math.abs(this.target - this.shown) < STILL) {
      this.shown = this.target;
      this.running = false;
      cancelFrame(this.read);
      cancelFrame(this.render);
    }
    if (before < BLINK_AT && this.shown >= BLINK_AT) this.rig.play("blink");
    this.draw();
  };

  /** The middle of the eyes in the viewport, wherever the scene has them. */
  private centre() {
    const box = this.parts.stage.getBoundingClientRect();
    if (this.move === null) return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const drawn = pullBackAt(this.shown, this.move);
    return {
      x: box.left + drawn.x + FACE.x * drawn.scale,
      y: box.top + drawn.y + FACE.y * drawn.scale,
    };
  }

  private draw() {
    if (this.move === null) return;
    const { place, lean, eyes, letters, foot, pokes } = this.parts;
    const p = this.shown;
    const { pose } = this;
    const drawn = pullBackAt(p, this.move);
    place.setAttribute(
      "transform",
      `translate(${drawn.x.toFixed(2)} ${drawn.y.toFixed(2)}) scale(${drawn.scale.toFixed(4)})`,
    );
    // The figure leans and breathes only once there is a figure to see; it gives a little as it lands.
    const whole = between([0.6, 0.88], p);
    const landing = Math.sin(Math.PI * between([0.84, 0.97], p));
    lean.setAttribute(
      "transform",
      drawingOf({
        ...pose,
        gazeX: pose.gazeX * whole,
        tilt: pose.tilt * whole,
        lift: pose.lift * whole,
        squash: pose.squash * whole - 0.045 * landing,
      }).figure,
    );

    const reach = (letter: number, figure: number) =>
      (letter * this.unit * (1 - drawn.figure)) / drawn.scale + figure * drawn.figure;
    const dx = pose.gazeX * reach(this.shape.travel.x, FIGURE_TRAVEL.x);
    const dy = pose.gazeY * reach(this.shape.travel.y, FIGURE_TRAVEL.y);
    const heavy = this.awake ? 0 : DAY_LIDS * whole;
    const lids = [Math.max(pose.lidLeft, heavy), Math.max(pose.lidRight, heavy)] as const;
    for (const index of [0, 1] as const) {
      const eye = drawn.eyes[index];
      const letter = this.move.letters[index];
      // Only while it is still a letter does an eye keep to its word: its joining stroke, its neighbors.
      const still = p <= 0.01;
      const word = {
        ...(still && letter.floor !== undefined
          ? { floor: (letter.floor - drawn.y) / drawn.scale }
          : {}),
        ...(still && letter.shut !== undefined ? { shut: letter.shut / drawn.scale } : {}),
      };
      paintEye(
        eyes[index],
        eyeDrawing({ ...eye, cx: eye.cx + dx, cy: eye.cy + dy, ...word }, lids[index], pose.smile),
      );
    }

    letters.forEach((letter, index) => {
      const fall = fallAt(p, index);
      letter.style.transform =
        fall.y === 0
          ? ""
          : `translate3d(${(fall.x * this.size.width).toFixed(1)}px, ${(fall.y * this.size.height).toFixed(1)}px, 0) rotate(${fall.turn.toFixed(2)}deg)`;
    });
    const gone = clamp01(p / FOOT_GONE);
    foot.style.opacity = String(1 - gone);
    foot.style.visibility = gone === 1 ? "hidden" : "visible";
    for (const button of pokes) button.style.visibility = p > 0.01 ? "hidden" : "visible";
  }
}
