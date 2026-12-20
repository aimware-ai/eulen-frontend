/**
 * Draws the contour field on the GPU (WebGL 2): rings at an even spacing around Eulen's outline, read
 * from a distance field, each a line of a set width in CSS pixels whatever the screen's density, their
 * strength falling away with distance from Eulen. The pointer, where it is over the field, lifts the
 * rings near it, as a finger lifts silk. One triangle covers the canvas; every pixel finds its own
 * distance, so a frame costs the same at any number of rings.
 */

/** How the field looks, read from its CSS (contour-field.css): colors and lengths in CSS pixels. */
export interface FieldLook {
  /** The rings' color, as sRGB channels from 0 to 1. */
  ink: readonly [number, number, number];
  /** Between two rings. */
  spacing: number;
  /** From the outline to the first ring. */
  gap: number;
  /** A ring's width. */
  line: number;
  /** The rings' strength (alpha) beside Eulen and far away, and the distance over which it falls. */
  near: number;
  far: number;
  falloff: number;
  /**
   * The pointer's reach; how far it lifts the rings, in spacings; and how much stronger the rings under
   * it are drawn (1 doubles them at its middle).
   */
  reach: number;
  lift: number;
  glow: number;
  /** How far the rings recede behind the quiet zones (the section's words, the header's actions), from 0 (not) to 1 (gone). */
  hush: number;
}

/**
 * A box the rings recede behind, in CSS pixels from the canvas's top left, feathered at its edges;
 * `weight` is how far it hushes them, from 0 (not at all) to 1 (as far as the look's `hush`).
 */
export interface QuietZone {
  x: number;
  y: number;
  width: number;
  height: number;
  weight: number;
}

/** The most quiet zones one frame takes: the section's words and the header's groups of actions. */
export const MAX_QUIET = 4;

/** What changes from frame to frame, in CSS pixels from the canvas's top left. */
export interface FieldFrame {
  /** How far from Eulen the rings have spread (the arrival), and the softness of their front. */
  reveal: number;
  front: number;
  pointerX: number;
  pointerY: number;
  /** The pointer's pull, from 0 (none) to 1. */
  pull: number;
}

const VERTEX = `#version 300 es
void main() {
  // One triangle over the whole canvas, from the vertex's index alone: nothing to upload.
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

uniform sampler2D u_distance;   // distance from the outline, in cells
uniform ivec2 u_cells;          // the field's size, in cells
uniform float u_cell;           // CSS pixels per cell
uniform float u_scale;          // device pixels per CSS pixel
uniform float u_height;         // the canvas's height, in device pixels
uniform vec3 u_ink;
uniform float u_spacing;
uniform float u_gap;
uniform float u_line;
uniform vec3 u_strength;        // near, far, falloff
uniform vec2 u_reveal;          // spread, front
uniform vec3 u_pointer;         // x, y, pull
uniform vec3 u_reach;           // reach, lift, glow
uniform vec4 u_quiet[${MAX_QUIET}];  // each quiet zone's centre and half size
uniform vec4 u_quietWeight;     // how far each hushes the rings
uniform int u_quietCount;
uniform vec2 u_hush;            // their feather, and how far the rings recede in them
out vec4 color;

// The distance at a point between cells, interpolated from the four around it. Read cell by cell: a
// float texture cannot be filtered everywhere WebGL 2 runs.
float distanceAt(vec2 p) {
  vec2 t = p / u_cell - 0.5;
  vec2 cell = floor(t);
  vec2 f = t - cell;
  ivec2 last = u_cells - 1;
  ivec2 a = clamp(ivec2(cell), ivec2(0), last);
  ivec2 b = clamp(ivec2(cell) + 1, ivec2(0), last);
  float d00 = texelFetch(u_distance, a, 0).r;
  float d10 = texelFetch(u_distance, ivec2(b.x, a.y), 0).r;
  float d01 = texelFetch(u_distance, ivec2(a.x, b.y), 0).r;
  float d11 = texelFetch(u_distance, b, 0).r;
  return mix(mix(d00, d10, f.x), mix(d01, d11, f.x), f.y) * u_cell;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, u_height - gl_FragCoord.y) / u_scale;
  float d = distanceAt(p);

  vec2 toPointer = p - u_pointer.xy;
  float near = u_pointer.z * exp(-dot(toPointer, toPointer) / (u_reach.x * u_reach.x));
  float lift = near * u_reach.y * u_spacing;

  // Which ring a point is on, counting from the first; the nearest whole number is its ring.
  float ring = (d - u_gap - lift) / u_spacing;
  float apart = abs(fract(ring + 0.5) - 0.5) / max(fwidth(ring), 1e-5);
  float halfWidth = 0.5 * u_line * u_scale;
  float line = clamp(halfWidth + 0.5 - apart, 0.0, 1.0) * step(-0.5, ring);

  float strength = (u_strength.y + (u_strength.x - u_strength.y) * exp(-d / u_strength.z))
    * (1.0 + u_reach.z * near);
  float shown = 1.0 - smoothstep(u_reveal.x - u_reveal.y, u_reveal.x, d);

  // Behind the words, and the header's actions over them, the rings recede: each stands on an almost
  // plain ground.
  float quiet = 0.0;
  for (int i = 0; i < ${MAX_QUIET}; i++) {
    if (i >= u_quietCount) break;
    vec2 outside = abs(p - u_quiet[i].xy) - u_quiet[i].zw;
    float fromQuiet = length(max(outside, 0.0)) + min(max(outside.x, outside.y), 0.0);
    quiet = max(quiet, u_quietWeight[i] * (1.0 - smoothstep(0.0, u_hush.x, fromQuiet)));
  }
  strength *= 1.0 - u_hush.y * quiet;

  // Never past 1: premultiplied channels clamp one by one, so a stronger alpha would change the hue.
  float alpha = min(line * strength * shown, 1.0);
  color = vec4(u_ink * alpha, alpha);
}`;

const UNIFORMS = [
  "u_distance",
  "u_cells",
  "u_cell",
  "u_scale",
  "u_height",
  "u_ink",
  "u_spacing",
  "u_gap",
  "u_line",
  "u_strength",
  "u_reveal",
  "u_pointer",
  "u_reach",
  "u_quiet",
  "u_quietWeight",
  "u_quietCount",
  "u_hush",
] as const;

type UniformName = (typeof UNIFORMS)[number];

function compile(gl: WebGL2RenderingContext, type: GLenum, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (shader === null) throw new Error("No shader could be made");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    const log = gl.getShaderInfoLog(shader) ?? "";
    gl.deleteShader(shader);
    throw new Error(`The field's shader did not compile: ${log}`);
  }
  return shader;
}

/** The field's program on one canvas. Throws where WebGL 2 cannot draw it; `create` turns that into null. */
export class FieldRenderer {
  private readonly program: WebGLProgram;
  private readonly texture: WebGLTexture;
  private readonly uniforms: ReadonlyMap<UniformName, WebGLUniformLocation | null>;
  private cells: readonly [number, number] = [1, 1];
  private cell = 1;

  /** The renderer for `canvas`, or null where the browser has no WebGL 2 or cannot build the program. */
  static create(canvas: HTMLCanvasElement): FieldRenderer | null {
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });
    if (gl === null) return null;
    try {
      return new FieldRenderer(gl);
    } catch {
      return null;
    }
  }

  private constructor(private readonly gl: WebGL2RenderingContext) {
    const program = gl.createProgram();
    if (program === null) throw new Error("No program could be made");
    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      const log = gl.getProgramInfoLog(program) ?? "";
      gl.deleteProgram(program);
      throw new Error(`The field's program did not link: ${log}`);
    }
    this.program = program;
    this.uniforms = new Map(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]));

    const texture = gl.createTexture();
    if (texture === null) throw new Error("No texture could be made");
    this.texture = texture;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
  }

  /** Sizes the drawing buffer, in device pixels. */
  resize(width: number, height: number): void {
    const canvas = this.gl.canvas;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    this.gl.viewport(0, 0, width, height);
  }

  /** The distance field, `columns` × `rows` cells of `cell` CSS pixels each, row by row from the top. */
  setDistances(distances: Float32Array, columns: number, rows: number, cell: number): void {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, columns, rows, 0, gl.RED, gl.FLOAT, distances);
    this.cells = [columns, rows];
    this.cell = cell;
  }

  /**
   * One frame: the field as `look` sets it, at `scale` device pixels per CSS pixel, receding behind
   * each of `quiet` (the first `MAX_QUIET` of them), feathered over `feather` CSS pixels.
   */
  draw(
    look: FieldLook,
    frame: FieldFrame,
    scale: number,
    quiet: readonly QuietZone[],
    feather: number,
  ): void {
    const gl = this.gl;
    const u = (name: UniformName) => this.uniforms.get(name) ?? null;
    gl.useProgram(this.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.uniform1i(u("u_distance"), 0);
    gl.uniform2i(u("u_cells"), this.cells[0], this.cells[1]);
    gl.uniform1f(u("u_cell"), this.cell);
    gl.uniform1f(u("u_scale"), scale);
    gl.uniform1f(u("u_height"), gl.drawingBufferHeight);
    gl.uniform3f(u("u_ink"), look.ink[0], look.ink[1], look.ink[2]);
    gl.uniform1f(u("u_spacing"), look.spacing);
    gl.uniform1f(u("u_gap"), look.gap);
    gl.uniform1f(u("u_line"), look.line);
    gl.uniform3f(u("u_strength"), look.near, look.far, Math.max(look.falloff, 1));
    gl.uniform2f(u("u_reveal"), frame.reveal, Math.max(frame.front, 1));
    gl.uniform3f(u("u_pointer"), frame.pointerX, frame.pointerY, frame.pull);
    gl.uniform3f(u("u_reach"), Math.max(look.reach, 1), look.lift, look.glow);
    const zones = quiet.slice(0, MAX_QUIET);
    const boxes = new Float32Array(MAX_QUIET * 4);
    const weights = new Float32Array(MAX_QUIET);
    zones.forEach((zone, i) => {
      boxes.set(
        [zone.x + zone.width / 2, zone.y + zone.height / 2, zone.width / 2, zone.height / 2],
        i * 4,
      );
      weights[i] = zone.weight;
    });
    gl.uniform4fv(u("u_quiet"), boxes);
    gl.uniform4fv(u("u_quietWeight"), weights);
    gl.uniform1i(u("u_quietCount"), zones.length);
    gl.uniform2f(u("u_hush"), Math.max(feather, 1), look.hush);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Frees what the GPU holds for this field. */
  dispose(): void {
    const gl = this.gl;
    gl.deleteTexture(this.texture);
    gl.deleteProgram(this.program);
  }
}
