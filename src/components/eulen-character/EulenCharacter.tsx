import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { applyDrawing, CharacterAnimator, type CharacterParts } from "./animator";
import { drawingOf } from "./drawing";
import { BODY, CLOSED_EYE, CONTENT_EYE, EYES, GROUND, UPPER_LID, VIEW_BOX } from "./geometry";
import { subscribePointer } from "./pointer";
import { type CharacterState, STATES } from "./states";
import "./eulen-character.css";

/**
 * The character's sizes (docs/design/17-character.md §8), in rem so they follow the interface's scale:
 * - `inline`: beside a line of text (the chat's status line), 1.5 rem, drawn with the mark's small
 *   eyes (16-brand.md §2) and without its sheen and shadow, which do not read at that size;
 * - `small`: 3 rem; `medium`: 6 rem; `large`: 9 rem, the empty and failed views' size.
 */
export type CharacterSize = "inline" | "small" | "medium" | "large";

export interface EulenCharacterProps {
  /** What the character shows: one of the states the product's data drives (§4). */
  state: CharacterState;
  /** Default `medium`. */
  size?: CharacterSize | undefined;
  /**
   * An accessible name, for the rare place where the character itself carries meaning. Without it
   * (the default) the character is decorative and hidden from assistive technology: the words beside
   * it say the state (WCAG 1.1.1).
   */
  label?: string | undefined;
  /**
   * Whether the eyes may follow the pointer, where the state allows it. Default true; the inline size
   * never follows.
   */
  trackPointer?: boolean | undefined;
  /**
   * How long the state's own motion runs (§5.2): `brief` (default) settles still within 5 s, as any
   * motion that starts on its own must (WCAG 2.2.2); `loop` runs while the state holds, only for work
   * the student started themselves, as the pending shimmer's `loop` does (09-motion.md §4.5).
   */
  ambient?: "brief" | "loop" | undefined;
  /**
   * Paces the character by an outside rhythm (§5.5): given (even as `null`), it holds still on arrival,
   * and plays its state's motion, briefly, only when its state changes here or `beat` moves on to a new
   * value. A run's card passes its working light's lap, so the character and the light are one moment
   * of real progress (09-motion.md §4.6). Not given: the state's motion plays on arrival (`ambient`).
   */
  beat?: number | null | undefined;
  className?: string | undefined;
}

/** The eyes, physical left then right. */
const EYE_INDEXES = [0, 1] as const;

/**
 * The eyes' scale about their own centres: a little larger than the mark's, so a look reads at every
 * size; at the inline size the mark's small version (16-brand.md §2), 1.3 times larger and 6 units
 * further apart. The silhouette itself never changes.
 */
function eyeTransform(index: 0 | 1, small: boolean): string {
  const { cx, cy } = EYES[index];
  const apart = small ? (index === 0 ? -3 : 3) : 0;
  const scale = small ? 1.3 : 1.12;
  return `translate(${cx + apart} ${cy}) scale(${scale}) translate(${-cx} ${-cy})`;
}

/**
 * Eulen's character (docs/design/17-character.md): the founders' mascot with soft volume, open eyes
 * that look, blink and close, and a small, calm motion for each state. Inline SVG drawn in the color
 * tokens, so it follows the appearance, contrast and forced colors. Still under reduced motion: each
 * state is then its pose alone.
 */
export function EulenCharacter({
  state,
  size = "medium",
  label,
  trackPointer = true,
  ambient = "brief",
  beat,
  className,
}: EulenCharacterProps) {
  const reduced = useReducedMotion();
  const id = useId();
  const root = useRef<SVGSVGElement>(null);
  const animator = useRef<CharacterAnimator | null>(null);
  const small = size === "inline";
  const track = trackPointer && !small;
  const loop = ambient === "loop";
  const paced = beat !== undefined;
  const pace = beat ?? null;
  // The drawing's first pose. After it the parts are written from here, never re-rendered by React, so
  // a new state never flashes its end pose before the springs carry the figure there.
  const [still] = useState(() => drawingOf(STATES[state].pose));
  const options = useEffectEvent(() => ({ state, track, loop, paced, beat: pace }));

  // The animator lives while motion is allowed: made when it is, gone when it is reduced.
  useEffect(() => {
    const svg = root.current;
    if (svg === null || reduced) return undefined;
    const parts = findParts(svg);
    const instance = new CharacterAnimator(parts, options());
    animator.current = instance;
    const stopPointer = subscribePointer(() => instance.pointerChanged());
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver((entries) => {
            for (const entry of entries) instance.setVisible(entry.isIntersecting);
          });
    if (observer === null) instance.setVisible(true);
    else observer.observe(svg);
    return () => {
      observer?.disconnect();
      stopPointer();
      instance.dispose();
      animator.current = null;
    };
  }, [reduced]);

  // A new state: carried there by the animator, or, with motion reduced, shown at once in its pose.
  useEffect(() => {
    const svg = root.current;
    if (svg === null) return;
    if (reduced) applyDrawing(findParts(svg), drawingOf(STATES[state].pose));
    else animator.current?.update({ state, track, loop, paced, beat: pace });
  }, [reduced, state, track, loop, paced, pace]);

  const name = label === undefined || label === "" ? undefined : label;
  const gradient = (part: string) => `${id}-${part}`;
  const url = (part: string) => `url(#${gradient(part)})`;

  return (
    <svg
      ref={root}
      className={className === undefined ? "eulen-character" : `eulen-character ${className}`}
      data-state={state}
      data-size={size}
      viewBox={`${VIEW_BOX.x} ${VIEW_BOX.y} ${VIEW_BOX.width} ${VIEW_BOX.height}`}
      focusable="false"
      {...(name === undefined ? { "aria-hidden": true } : { role: "img", "aria-label": name })}
    >
      <defs>
        {/* The body's volume: lit from the upper start, deepening toward its far edge (§3). */}
        <radialGradient
          id={gradient("body")}
          gradientUnits="userSpaceOnUse"
          cx="190"
          cy="170"
          r="470"
          fx="170"
          fy="140"
        >
          <stop offset="0" className="eulen-character-tone-light" />
          <stop offset="0.48" className="eulen-character-tone-body" />
          <stop offset="1" className="eulen-character-tone-shade" />
        </radialGradient>
        {/* The underside, turned from the light: a soft occlusion toward the ground. */}
        <linearGradient
          id={gradient("under")}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="300"
          x2="0"
          y2="600"
        >
          <stop offset="0" className="eulen-character-tone-under" stopOpacity="0" />
          <stop offset="1" className="eulen-character-tone-under" stopOpacity="0.38" />
        </linearGradient>
        <radialGradient id={gradient("sheen")}>
          <stop offset="0" className="eulen-character-tone-sheen" stopOpacity="0.5" />
          <stop offset="0.55" className="eulen-character-tone-sheen" stopOpacity="0.16" />
          <stop offset="1" className="eulen-character-tone-sheen" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={gradient("shadow")}>
          <stop offset="0" className="eulen-character-tone-shadow" stopOpacity="1" />
          <stop offset="1" className="eulen-character-tone-shadow" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={gradient("eye")} cx="0.4" cy="0.32" r="0.75">
          <stop offset="0" className="eulen-character-tone-eye" />
          <stop offset="1" className="eulen-character-tone-eye-edge" />
        </radialGradient>
        <clipPath id={gradient("body-clip")}>
          <path d={BODY} />
        </clipPath>
        {/*
          Each eye shows through a mask: its opening, less its lids. Where a lid comes down, the eye is
          simply not drawn and the body beneath shows, so a lid is always the body's own color.
        */}
        {EYE_INDEXES.map((which) => {
          const eye = EYES[which];
          return (
            <mask
              key={which}
              id={gradient(`eye-${which}`)}
              maskUnits="userSpaceOnUse"
              x={eye.cx - 60}
              y={eye.cy - 70}
              width="120"
              height="140"
            >
              {/* A luminance mask's white shows and its black hides: mask values, not colors. */}
              <path d={eye.path} fill="white" />
              <path
                className="eulen-character-lid"
                fill="black"
                d={UPPER_LID}
                transform={still.lids[which]}
              />
            </mask>
          );
        })}
      </defs>
      <g
        className="eulen-character-shadow"
        transform={still.shadow}
        style={{ opacity: still.shadowOpacity }}
      >
        <ellipse cx={GROUND.x + 22} cy={GROUND.y + 16} rx="196" ry="17" fill={url("shadow")} />
      </g>
      <g className="eulen-character-figure" transform={still.figure}>
        <path className="eulen-character-body" d={BODY} fill={url("body")} />
        <path className="eulen-character-under" d={BODY} fill={url("under")} />
        <g clipPath={url("body-clip")}>
          <g className="eulen-character-sheen" transform={still.sheen}>
            <ellipse
              cx="178"
              cy="128"
              rx="118"
              ry="70"
              transform="rotate(-24 178 128)"
              fill={url("sheen")}
            />
          </g>
        </g>
        <g className="eulen-character-face" transform={still.face}>
          {EYE_INDEXES.map((which) => {
            const eye = EYES[which];
            return (
              <g key={which} transform={eyeTransform(which, small)}>
                <g mask={url(`eye-${which}`)}>
                  <path className="eulen-character-eye" d={eye.path} fill={url("eye")} />
                  <g className="eulen-character-pupil" transform={still.pupils[which]}>
                    {/* At the inline size a smaller pupil leaves the eye's Ivory to read, as the mark's does. */}
                    <g transform={small ? "scale(0.6)" : undefined}>
                      <ellipse className="eulen-character-iris" rx="27" ry="39" />
                      <circle className="eulen-character-glint" cx="-9" cy="-15" r="8.5" />
                      <circle className="eulen-character-glint" cx="10" cy="15" r="3.5" />
                    </g>
                  </g>
                </g>
                <path
                  className="eulen-character-closed"
                  d={CLOSED_EYE}
                  transform={`translate(${eye.cx} ${eye.cy})`}
                  style={{ opacity: still.closedOpacity[which] }}
                />
                <path
                  className="eulen-character-closed eulen-character-content"
                  d={CONTENT_EYE}
                  transform={`translate(${eye.cx} ${eye.cy})`}
                  style={{ opacity: still.contentOpacity[which] }}
                />
              </g>
            );
          })}
        </g>
      </g>
    </svg>
  );
}

function findParts(svg: SVGSVGElement): CharacterParts {
  const group = (selector: string) => svg.querySelector<SVGGElement>(selector)!;
  const groups = (selector: string) => {
    const found = svg.querySelectorAll<SVGGElement>(selector);
    return [found[0]!, found[1]!] as const;
  };
  const paths = (selector: string) => {
    const found = svg.querySelectorAll<SVGPathElement>(selector);
    return [found[0]!, found[1]!] as const;
  };
  return {
    root: svg,
    figure: group(".eulen-character-figure"),
    shadow: group(".eulen-character-shadow"),
    sheen: group(".eulen-character-sheen"),
    face: group(".eulen-character-face"),
    pupils: groups(".eulen-character-pupil"),
    lids: paths(".eulen-character-lid"),
    closed: paths(".eulen-character-closed:not(.eulen-character-content)"),
    content: paths(".eulen-character-content"),
  };
}
