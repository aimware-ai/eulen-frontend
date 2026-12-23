import { cancelFrame, frame, frameData } from "motion";
import { BODY, VIEW_BOX } from "../../../../src/components/eulen-character/geometry";
import { pointerPoint, subscribePointer } from "../../../../src/components/eulen-character/pointer";
import { distanceField, softenFar } from "./distance";
import { durationMs, easeArrival, type Spring, springAtRest, stepSpring } from "./motion";
import { type FieldLook, FieldRenderer, type QuietZone } from "./renderer";

/** What the field is drawn around and behind. */
export interface FieldOptions {
  /** The section's words, which the rings recede behind; null where there are none. */
  quiet: HTMLElement | null;
}

/**
 * Marks an element that floats over the page, such as a group of the header's actions: wherever it lies
 * over a field, the rings recede behind it as they do behind the section's words, and follow it as it
 * moves, as far as it is on the screen.
 */
const QUIET_ATTRIBUTE = "data-field-quiet";

/** What the field does beyond being drawn, which can change while it lives (`configure`). */
export interface FieldBehavior {
  /** The rings spread from Eulen when the field is first shown. */
  arrive: boolean;
  /** The pointer lifts the rings near it. */
  interactive: boolean;
}

/** Device pixels per CSS pixel, at most: past 2, finer lines cost more pixels than anyone can see. */
const MAX_SCALE = 2;
/**
 * The field's cells, in CSS pixels, and the most it holds. Two-pixel cells keep the first rings true to
 * the outline at a quarter of the work of one-pixel cells; a larger section takes coarser cells still,
 * which only its far rings meet.
 */
const CELL = 2;
const MAX_CELLS = 400_000;
/** The arrival's front: a ring fades in over this distance as the front passes it, in CSS pixels. */
const FRONT = 160;
/** The arrival's length where its token cannot be read. */
const ARRIVAL_FALLBACK_MS = 1800;
/** How quickly the pointer's pull comes and goes, and how quickly its place follows the pointer. */
const PULL_OMEGA = 7;
const PLACE_OMEGA = 16;
/** After the last change of size, the field waits this long before measuring again. */
const SETTLE_MS = 90;
/** How far past a quiet box (the words, the header's actions) the rings come back, in CSS pixels. */
const QUIET_FEATHER = 48;
/**
 * Where the rings start to run smooth instead of following the outline's every hollow, where they are
 * wholly smooth, and how widely their creases are rounded, in CSS pixels (distance.ts, `softenFar`).
 */
const SMOOTH_FROM = 32;
const SMOOTH_BY = 340;
const SMOOTH_RADIUS = 64;

interface Layout {
  /** The canvas, in CSS pixels, and device pixels per CSS pixel. */
  width: number;
  height: number;
  scale: number;
  /** The farthest any point of the canvas is from Eulen, in CSS pixels: where the arrival ends. */
  farthest: number;
  /** Everything the field was made from, so an unchanged layout is not made again. */
  key: string;
}

/** The outline, drawn into a grid of `columns` × `rows` cells: 1 where a cell's middle is inside it. */
function outlineMask(
  columns: number,
  rows: number,
  cell: number,
  originX: number,
  originY: number,
  unit: number,
): Uint8Array {
  const mask = new Uint8Array(columns * rows);
  const canvas = document.createElement("canvas");
  canvas.width = columns;
  canvas.height = rows;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) return mask;
  const k = unit / cell;
  context.setTransform(k, 0, 0, k, originX / cell, originY / cell);
  // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- a canvas's fill takes a path; this is no array.
  context.fill(new Path2D(BODY));
  const pixels = context.getImageData(0, 0, columns, rows).data;
  for (let i = 0; i < mask.length; i++) mask[i] = pixels[i * 4 + 3]! >= 128 ? 1 : 0;
  return mask;
}

let probe: CanvasRenderingContext2D | null | undefined;

/** A CSS color as sRGB channels from 0 to 1, whatever form the browser computed it in. */
function channelsOf(color: string): readonly [number, number, number] {
  if (probe === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    probe = canvas.getContext("2d", { willReadFrequently: true });
  }
  if (probe === null) return [0, 0, 0];
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = color;
  probe.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = probe.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

/**
 * One contour field on one canvas: it measures where Eulen is drawn, makes the distance field around
 * its outline, and draws the rings, on Motion's frame loop (the one animation engine) and only while
 * something changes: the arrival, the pointer's pull, a new size, a new contrast or a quiet box that
 * moved. Still, it costs nothing.
 */
export class ContourFieldController {
  private renderer: FieldRenderer | null;
  private layout: Layout | null = null;
  private look: FieldLook | null = null;
  private visible = false;
  private running = false;
  private lastTime: number | null = null;
  private arrival: "pending" | "running" | "done" = "done";
  private arrivalStart = 0;
  private arrivalMs = ARRIVAL_FALLBACK_MS;
  private pointer: { x: number; y: number } | null = null;
  /** The boxes the rings recede behind, as the last frame read them, and those boxes in one string. */
  private quiet: QuietZone[] = [];
  private quietKey = "";
  /** What floats over the page and asks the rings to recede behind it (`QUIET_ATTRIBUTE`). */
  private readonly floating: HTMLElement[];
  private readonly pull: Spring = { value: 0, velocity: 0 };
  private readonly placeX: Spring = { value: 0, velocity: 0 };
  private readonly placeY: Spring = { value: 0, velocity: 0 };
  private settleTimer: ReturnType<typeof setTimeout> | undefined;
  /** Something the last frame did not show: a new layout, a new look, or the first frame. */
  private dirty = true;
  /** Whether a frame has been drawn: after that the arrival is never played again. */
  private drawn = false;
  private interactive = false;
  private stopPointer: (() => void) | null = null;
  private stopDensity: (() => void) | null = null;
  private disposed = false;
  private readonly cleanups: (() => void)[] = [];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly anchor: HTMLElement,
    private readonly options: FieldOptions,
  ) {
    this.floating = [...document.querySelectorAll<HTMLElement>(`[${QUIET_ATTRIBUTE}]`)];
    this.renderer = FieldRenderer.create(canvas);
    if (this.renderer === null) {
      canvas.dataset.field = "unavailable";
      return;
    }
    delete canvas.dataset.field;

    const resize = new ResizeObserver(() => this.scheduleMeasure());
    resize.observe(canvas);
    resize.observe(anchor);
    this.cleanups.push(() => resize.disconnect());

    // The quiet boxes are read again on every frame drawn; a box that moves or changes size on its own
    // (the header as it scrolls away or back, a line that wraps) asks for a frame.
    const quietly = () => this.wake();
    const boxes = new ResizeObserver(quietly);
    if (options.quiet !== null) boxes.observe(options.quiet);
    for (const element of this.floating) boxes.observe(element);
    this.cleanups.push(() => boxes.disconnect());
    if (this.floating.length > 0) {
      window.addEventListener("scroll", quietly, { passive: true });
      document.addEventListener("transitionrun", quietly);
      document.addEventListener("transitionend", quietly);
      this.cleanups.push(() => {
        window.removeEventListener("scroll", quietly);
        document.removeEventListener("transitionrun", quietly);
        document.removeEventListener("transitionend", quietly);
      });
    }

    const seen = new IntersectionObserver((entries) => {
      for (const entry of entries) this.visible = entry.isIntersecting;
      if (this.visible) this.wake();
      else this.stop();
    });
    seen.observe(canvas);
    this.cleanups.push(() => seen.disconnect());

    // The contrast: chosen on <html> (the review page, later a setting) or by the device.
    const restyle = () => this.restyle();
    const attributes = new MutationObserver(restyle);
    attributes.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-contrast"],
    });
    this.cleanups.push(() => attributes.disconnect());
    const contrast = window.matchMedia("(prefers-contrast: more)");
    contrast.addEventListener("change", restyle);
    this.cleanups.push(() => contrast.removeEventListener("change", restyle));

    // A screen of another density (the window moved to another display) changes no size: the canvas
    // is sized again for it all the same.
    const watchDensity = () => {
      const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      const changed = () => {
        query.removeEventListener("change", changed);
        this.scheduleMeasure();
        if (!this.disposed) watchDensity();
      };
      query.addEventListener("change", changed);
      this.stopDensity = () => query.removeEventListener("change", changed);
    };
    watchDensity();

    const lost = (event: Event) => {
      event.preventDefault();
      this.stop();
      this.renderer = null;
    };
    const restored = () => {
      this.renderer = FieldRenderer.create(canvas);
      this.layout = null;
      this.measure();
    };
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    this.cleanups.push(() => {
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
    });

    // Text that arrives in its own typeface can move Eulen: measure again once the fonts are in.
    void document.fonts.ready.then(() => this.scheduleMeasure());

    // The first measurement waits for the size observer's first report, which comes once the page is
    // laid out: a field made and dropped again at once (as hydration can do) costs nothing.
    this.restyle();
  }

  /**
   * What the field does beyond being drawn: set as soon as it is made, and again whenever motion
   * becomes reduced or full. The arrival plays once, if it is allowed before the field is first drawn;
   * reduced while it plays, it ends at once. The pointer is listened to only while it may lift the rings.
   */
  configure(behavior: FieldBehavior): void {
    if (this.disposed) return;
    if (!this.drawn) this.arrival = behavior.arrive ? "pending" : "done";
    else if (!behavior.arrive && this.arrival !== "done") {
      this.arrival = "done";
      this.dirty = true;
    }
    if (behavior.interactive !== this.interactive) {
      this.interactive = behavior.interactive;
      if (behavior.interactive) this.stopPointer = subscribePointer(() => this.wake());
      else {
        this.stopPointer?.();
        this.stopPointer = null;
        this.pointer = null;
      }
    }
    this.wake();
  }

  /** Stops for good: the field left the page. */
  dispose(): void {
    this.disposed = true;
    this.stop();
    clearTimeout(this.settleTimer);
    this.stopPointer?.();
    this.stopPointer = null;
    this.stopDensity?.();
    this.stopDensity = null;
    for (const cleanup of this.cleanups.splice(0)) cleanup();
    this.renderer?.dispose();
    this.renderer = null;
  }

  private scheduleMeasure() {
    if (this.disposed) return;
    if (this.layout === null) {
      this.measure();
      return;
    }
    clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(() => this.measure(), SETTLE_MS);
  }

  /** Where Eulen is drawn, and the field around its outline, made again only when either changed. */
  private measure() {
    const renderer = this.renderer;
    if (renderer === null) return;
    const box = this.canvas.getBoundingClientRect();
    const figure = this.anchor.querySelector("svg") ?? this.anchor;
    const art = figure.getBoundingClientRect();
    if (box.width < 1 || box.height < 1 || art.width < 1) return;
    const scale = Math.min(window.devicePixelRatio || 1, MAX_SCALE);
    // The drawing's units in CSS pixels, and where its origin falls on the canvas.
    const unit = art.width / VIEW_BOX.width;
    const originX = art.left - box.left - VIEW_BOX.x * unit;
    const originY = art.top - box.top - VIEW_BOX.y * unit;
    const key = [box.width, box.height, scale, originX, originY, unit]
      .map((value) => value.toFixed(2))
      .join(" ");
    if (this.layout?.key === key) return;

    const cell = Math.max(CELL, Math.sqrt((box.width * box.height) / MAX_CELLS));
    const columns = Math.ceil(box.width / cell);
    const rows = Math.ceil(box.height / cell);
    const distances = softenFar(
      distanceField(outlineMask(columns, rows, cell, originX, originY, unit), columns, rows),
      columns,
      rows,
      SMOOTH_RADIUS / cell,
      SMOOTH_FROM / cell,
      SMOOTH_BY / cell,
    );
    let farthest = 0;
    for (const distance of distances) if (distance > farthest) farthest = distance;
    renderer.setDistances(distances, columns, rows, cell);
    renderer.resize(Math.round(box.width * scale), Math.round(box.height * scale));
    this.layout = {
      width: box.width,
      height: box.height,
      scale,
      farthest: farthest * cell,
      key,
    };
    this.dirty = true;
    this.wake();
  }

  /** The rings' color and lengths, from the canvas's own CSS (contour-field.css). */
  private restyle() {
    const style = getComputedStyle(this.canvas);
    const number = (name: string, fallback: number) => {
      const value = Number.parseFloat(style.getPropertyValue(name));
      return Number.isFinite(value) ? value : fallback;
    };
    this.look = {
      ink: channelsOf(style.color),
      spacing: number("--field-spacing", 18),
      gap: number("--field-gap", 16),
      line: number("--field-line", 1),
      near: number("--field-near", 0.5),
      far: number("--field-far", 0.06),
      falloff: number("--field-falloff", 480),
      reach: number("--field-reach", 100),
      lift: number("--field-lift", 2.4),
      glow: number("--field-glow", 1.2),
      hush: number("--field-hush", 0.75),
    };
    this.arrivalMs = durationMs(
      style.getPropertyValue("--site-motion-field-reveal"),
      ARRIVAL_FALLBACK_MS,
    );
    this.dirty = true;
    this.wake();
  }

  private wake() {
    if (this.running || !this.visible || this.renderer === null || this.layout === null) return;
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

  /**
   * The boxes the rings recede behind, on the canvas: the section's words, wholly, and each floating
   * box as far as it is on the screen, so the header's actions hush the rings while they are shown and
   * let them back as the header slides away. Boxes not drawn (hidden, or narrow) and boxes that reach
   * nowhere near the canvas are left out.
   */
  private readQuiet(box: DOMRect): QuietZone[] {
    const zones: QuietZone[] = [];
    const add = (rect: DOMRect, weight: number) => {
      if (rect.width < 1 || rect.height < 1 || weight <= 0) return;
      const x = rect.left - box.left;
      const y = rect.top - box.top;
      if (
        x + rect.width + QUIET_FEATHER < 0 ||
        y + rect.height + QUIET_FEATHER < 0 ||
        x - QUIET_FEATHER > box.width ||
        y - QUIET_FEATHER > box.height
      )
        return;
      zones.push({ x, y, width: rect.width, height: rect.height, weight });
    };
    if (this.options.quiet !== null) add(this.options.quiet.getBoundingClientRect(), 1);
    const screen = window.innerHeight;
    for (const element of this.floating) {
      const rect = element.getBoundingClientRect();
      const shown = Math.min(rect.bottom, screen) - Math.max(rect.top, 0);
      add(rect, rect.height < 1 ? 0 : Math.min(Math.max(shown / rect.height, 0), 1));
    }
    return zones;
  }

  /** Read step: the quiet boxes, and where the pointer is over the canvas, if it is. */
  private readonly read = () => {
    const box = this.canvas.getBoundingClientRect();
    const quiet = this.readQuiet(box);
    const quietKey = quiet
      .map(
        (zone) =>
          `${zone.x.toFixed(1)} ${zone.y.toFixed(1)} ${zone.width.toFixed(1)} ${zone.height.toFixed(1)} ${zone.weight.toFixed(3)}`,
      )
      .join(",");
    if (quietKey !== this.quietKey) {
      this.quiet = quiet;
      this.quietKey = quietKey;
      this.dirty = true;
    }

    const point = this.interactive ? pointerPoint() : null;
    if (point === null) {
      this.pointer = null;
      return;
    }
    const x = point.x - box.left;
    const y = point.y - box.top;
    this.pointer = x >= 0 && y >= 0 && x <= box.width && y <= box.height ? { x, y } : null;
  };

  /** Render step: the arrival and the pointer's springs, then one frame of the field. */
  private readonly render = () => {
    const renderer = this.renderer;
    const layout = this.layout;
    const look = this.look;
    if (renderer === null || layout === null || look === null) {
      this.stop();
      return;
    }
    const now = frameData.timestamp;
    const seconds = this.lastTime === null ? 0 : Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;

    const end = layout.farthest + FRONT;
    let reveal = end;
    if (this.arrival === "pending") {
      this.arrival = "running";
      this.arrivalStart = now;
    }
    if (this.arrival === "running") {
      const t = (now - this.arrivalStart) / this.arrivalMs;
      if (t >= 1) {
        // Drawn whole, even when the arrival ended unseen (the section scrolled away, or the tab hid).
        this.arrival = "done";
        this.dirty = true;
      } else reveal = easeArrival(t) * end;
    }

    const target = this.pointer;
    if (target !== null && this.pull.value < 0.01) {
      // The pointer came in: its pull starts where it is, not where it last left.
      this.placeX.value = target.x;
      this.placeY.value = target.y;
      this.placeX.velocity = 0;
      this.placeY.velocity = 0;
    }
    if (target !== null) {
      stepSpring(this.placeX, target.x, PLACE_OMEGA, seconds);
      stepSpring(this.placeY, target.y, PLACE_OMEGA, seconds);
    }
    const pullTarget = target === null ? 0 : 1;
    const pulled = this.pull.value !== 0 || this.pull.velocity !== 0;
    stepSpring(this.pull, pullTarget, PULL_OMEGA, seconds);
    if (springAtRest(this.pull, 0) && pullTarget === 0) {
      this.pull.value = 0;
      this.pull.velocity = 0;
    }

    // A pointer moving elsewhere on the page wakes the field for nothing: no frame is drawn then.
    if (!this.dirty && this.arrival === "done" && !pulled && target === null) {
      this.stop();
      return;
    }
    this.dirty = false;

    renderer.draw(
      look,
      {
        reveal,
        front: FRONT,
        pointerX: this.placeX.value,
        pointerY: this.placeY.value,
        pull: Math.max(this.pull.value, 0),
      },
      layout.scale,
      this.quiet,
      QUIET_FEATHER,
    );
    this.drawn = true;
    if (this.canvas.dataset.drawn === undefined) this.canvas.dataset.drawn = "";

    const settled =
      springAtRest(this.pull, pullTarget) &&
      (target === null ||
        (springAtRest(this.placeX, target.x, layout.width) &&
          springAtRest(this.placeY, target.y, layout.height)));
    if (this.arrival === "done" && settled) this.stop();
  };
}
