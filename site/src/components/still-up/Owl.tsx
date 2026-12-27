import { useEffect, useId, useRef, useState } from "react";
import { drawingOf } from "../../../../src/components/eulen-character/drawing";
import { BODY, EYE_BAR, EYES, GROUND } from "../../../../src/components/eulen-character/geometry";
import type { Pose } from "../../../../src/components/eulen-character/states";
import { type EyeDrawing, eyeDrawing, paintEye } from "./eye";
import { EyeInk, findEyes } from "./EyeInk";
import type { EyeRig } from "./rig";

/** The character's eyes, as large as the app draws them (EulenCharacter.tsx, `eyeTransform`). */
export const FIGURE_EYE = { hw: EYE_BAR.halfWidth * 1.12, hh: EYE_BAR.halfHeight * 1.12 } as const;
/** How far a look carries the eyes over the face: the app's face and pupil together (drawing.ts). */
export const FIGURE_TRAVEL = { x: 21, y: 21 } as const;
/** The middle of the two eyes. */
export const FACE = { x: (EYES[0].cx + EYES[1].cx) / 2, y: EYES[0].cy } as const;

/**
 * Turning the head: the eyes ride a cylinder of this radius, as wide as the figure at their height, so at
 * a quarter turn they pass its edge and at a half turn its back is to the page.
 */
const HEAD_RADIUS = 196;
const EYE_ANGLE = Math.asin((EYES[1].cx - FACE.x) / HEAD_RADIUS);
/** An eye narrower than this share of itself would be a scratch on the figure: it is gone by then. */
const EDGE = 0.14;

const RADIANS = Math.PI / 180;

/** The figure's two eyes in a pose, with the head turned by `turn` degrees. */
export function figureEyes(pose: Pose, turn = 0): readonly [EyeDrawing, EyeDrawing] {
  const eye = (side: -1 | 1, lid: number) => {
    const angle = turn * RADIANS + side * EYE_ANGLE;
    // Toward the edge an eye narrows; at it, and on the far side, there is none to draw.
    const facing = Math.max(0, (Math.cos(angle) / Math.cos(EYE_ANGLE) - EDGE) / (1 - EDGE));
    return eyeDrawing(
      {
        cx: FACE.x + HEAD_RADIUS * Math.sin(angle) + pose.gazeX * FIGURE_TRAVEL.x,
        cy: FACE.y + pose.gazeY * FIGURE_TRAVEL.y,
        hw: FIGURE_EYE.hw * Math.min(1, facing),
        hh: FIGURE_EYE.hh,
      },
      lid,
      pose.smile,
    );
  };
  return [eye(-1, pose.lidLeft), eye(1, pose.lidRight)];
}

/**
 * Eulen, whole: the founders' silhouette with the page's own eyes on it, standing on its box's foot so it
 * can be stood on any edge. Decorative: the words beside it say what it does.
 */
export function Owl({
  eyes,
  turn = 0,
  className,
}: {
  eyes: EyeRig;
  /** How far the head is turned, in degrees. */
  turn?: number;
  className?: string;
}) {
  const id = useId();
  const root = useRef<SVGSVGElement>(null);
  const turned = useRef(turn);
  const [still] = useState(() => {
    const pose = eyes.still();
    return { figure: drawingOf(pose).figure, eyes: figureEyes(pose, turn) };
  });

  useEffect(() => {
    const svg = root.current;
    if (svg === null) return undefined;
    const parts = findEyes(svg);
    const figure = svg.querySelector<SVGGElement>("[data-part=figure]")!;
    return eyes.attach({
      element: svg,
      centre: () => {
        const box = svg.getBoundingClientRect();
        return { x: box.left + box.width * 0.56, y: box.top + box.height * 0.42 };
      },
      draw: (pose) => {
        figure.setAttribute("transform", drawingOf(pose).figure);
        const drawn = figureEyes(pose, turned.current);
        paintEye(parts[0], drawn[0]);
        paintEye(parts[1], drawn[1]);
      },
    });
  }, [eyes]);

  useEffect(() => {
    turned.current = turn;
    eyes.wake();
  }, [eyes, turn]);

  return (
    <svg
      ref={root}
      className={className === undefined ? "up-owl" : `up-owl ${className}`}
      viewBox={`0 -40 522 ${GROUND.y + 40}`}
      aria-hidden="true"
      focusable="false"
    >
      <clipPath id={`${id}-body`}>
        <path d={BODY} />
      </clipPath>
      <g data-part="figure" transform={still.figure}>
        <path className="up-owl-body" d={BODY} />
        <g className="up-owl-eyes" clipPath={`url(#${id}-body)`}>
          <EyeInk id={`${id}-l`} drawing={still.eyes[0]} />
          <EyeInk id={`${id}-r`} drawing={still.eyes[1]} />
        </g>
      </g>
    </svg>
  );
}
