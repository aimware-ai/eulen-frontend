import { useEffect, useId, useRef, useState } from "react";
import type { Pose } from "../../../../src/components/eulen-character/states";
import type { SiteLocale } from "../../locales";
import { type EyeDrawing, eyeDrawing, type EyePlace, paintEye } from "./eye";
import { EyeInk, findEyes } from "./EyeInk";
import type { EyeRig } from "./rig";
import { WORD_SHAPES, type WordShape } from "./word-shapes";

/** Looking down lowers a real eye's lid; here it says "down" where the letters can't travel far. */
const LID_WITH_LOOK = 0.2;

/** The two eyes of a word in a pose: where a look has carried them, and how far each lid is down. */
export function wordEyes(shape: WordShape, pose: Pose): readonly [EyeDrawing, EyeDrawing] {
  const dx = pose.gazeX * shape.travel.x;
  const dy = pose.gazeY * shape.travel.y;
  const lowered = Math.max(0, pose.gazeY) * LID_WITH_LOOK;
  const eye = (place: EyePlace, lid: number) =>
    eyeDrawing(
      { ...place, cx: place.cx + dx, cy: place.cy + dy },
      Math.min(1, Math.max(lid, lid * (1 - lowered) + lowered)),
      pose.smile,
    );
  return [eye(shape.eyes[0], pose.lidLeft), eye(shape.eyes[1], pose.lidRight)];
}

/**
 * The letters that are Eulen's eyes, set in a line of display type. It takes the line's place and height
 * from the type around it and is hidden from assistive technology: the headline says its words in full.
 */
export function EyeWord({ locale, eyes }: { locale: SiteLocale; eyes: EyeRig | null }) {
  const shape = WORD_SHAPES[locale];
  const id = useId();
  const root = useRef<SVGSVGElement>(null);
  const [still] = useState(() =>
    wordEyes(
      shape,
      eyes?.still() ?? {
        gazeX: 0,
        gazeY: 0,
        lidLeft: 0,
        lidRight: 0,
        smile: 0,
        tilt: 0,
        lift: 0,
        squash: 0,
      },
    ),
  );

  useEffect(() => {
    const svg = root.current;
    if (svg === null || eyes === null) return undefined;
    const parts = findEyes(svg);
    return eyes.attach({
      element: svg,
      centre: () => {
        const box = svg.getBoundingClientRect();
        return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      },
      draw: (pose) => {
        const drawn = wordEyes(shape, pose);
        paintEye(parts[0], drawn[0]);
        paintEye(parts[1], drawn[1]);
      },
    });
  }, [eyes, shape]);

  const height = shape.rise + shape.drop;
  return (
    <span className="up-eyeword" style={{ inlineSize: `${shape.width / shape.em}em` }}>
      <svg
        ref={root}
        viewBox={`0 ${-shape.rise} ${shape.width} ${height}`}
        style={{
          inlineSize: `${shape.width / shape.em}em`,
          blockSize: `${height / shape.em}em`,
          insetBlockEnd: `${-shape.drop / shape.em}em`,
        }}
        aria-hidden="true"
        focusable="false"
      >
        {shape.ink.map((ink) => (
          <path key={ink.d} className="up-eye-bar" d={ink.d} transform={ink.transform} />
        ))}
        <EyeInk id={`${id}-l`} drawing={still[0]} />
        <EyeInk id={`${id}-r`} drawing={still[1]} />
      </svg>
    </span>
  );
}
