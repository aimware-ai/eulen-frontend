import { type EyeDrawing, type EyeParts } from "./eye";

/** One eye as drawn: the bar, shown through what the lid leaves open, and the line it closes to. */
export function EyeInk({ id, drawing }: { id: string; drawing: EyeDrawing }) {
  return (
    <g data-eye="">
      <clipPath id={id} clipPathUnits="userSpaceOnUse">
        <path data-part="open" d={drawing.open} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect data-part="bar" className="up-eye-bar" {...drawing.bar} />
      </g>
      <path
        data-part="line"
        className="up-eye-line"
        d={drawing.line}
        opacity={drawing.lineOpacity}
        strokeWidth={drawing.lineWidth}
      />
    </g>
  );
}

function partsOf(eye: SVGGElement): EyeParts {
  return {
    bar: eye.querySelector<SVGRectElement>("[data-part=bar]")!,
    open: eye.querySelector<SVGPathElement>("[data-part=open]")!,
    line: eye.querySelector<SVGPathElement>("[data-part=line]")!,
  };
}

/** The two eyes' parts, physical left then right, in a drawing made with `EyeInk`. */
export function findEyes(root: SVGElement): readonly [EyeParts, EyeParts] {
  const [left, right] = root.querySelectorAll<SVGGElement>("[data-eye]");
  return [partsOf(left!), partsOf(right!)];
}
