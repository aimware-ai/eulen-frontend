import { type RefObject, useEffect, useRef } from "react";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import { ContourFieldController } from "./field";
import "./contour-field.css";

export interface ContourFieldProps {
  /** The element that holds Eulen's character: the rings echo its outline outward. */
  anchor: RefObject<HTMLElement | null>;
  /** Whether the rings spread from Eulen when the field is first shown. Never with motion reduced. */
  arrive?: boolean | undefined;
  /** Whether the pointer lifts the rings near it. Never with motion reduced. */
  interactive?: boolean | undefined;
  /** The section's words: the rings recede behind them, so they stand on an almost plain ground. */
  quiet?: RefObject<HTMLElement | null> | undefined;
  className?: string | undefined;
}

/**
 * Eulen's contour field (docs/design/39-site-hero-and-footer.md): rings at an even spacing around the
 * character's outline, filling the section behind its content, strongest beside Eulen and fading with
 * distance. A drawing only: hidden from assistive technology, never in the way of the pointer, and
 * absent where WebGL 2 is not available or the system's forced colors are in use. It is drawn after
 * the page is shown, so the section reads complete without it.
 */
export function ContourField({
  anchor,
  arrive = true,
  interactive = false,
  quiet,
  className,
}: ContourFieldProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const field = useRef<ContourFieldController | null>(null);
  const reduced = useReducedMotion();

  // Made once for the section, so nothing is measured twice when hydration first reports motion as
  // reduced and then as it is.
  useEffect(() => {
    const element = canvas.current;
    const holder = anchor.current;
    if (element === null || holder === null) return undefined;
    const controller = new ContourFieldController(element, holder, {
      quiet: quiet?.current ?? null,
    });
    field.current = controller;
    return () => {
      controller.dispose();
      field.current = null;
    };
  }, [anchor, quiet]);

  // What it does follows the motion setting live, without making it again or replaying the arrival.
  useEffect(() => {
    field.current?.configure({
      arrive: arrive && !reduced,
      interactive: interactive && !reduced,
    });
  }, [arrive, interactive, reduced]);

  return (
    <canvas
      ref={canvas}
      className={className === undefined ? "contour-field" : `contour-field ${className}`}
      aria-hidden="true"
    />
  );
}
