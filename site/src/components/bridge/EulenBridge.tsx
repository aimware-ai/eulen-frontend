import { type RefObject, useEffect, useRef, useState } from "react";
import { cancelFrame, frame } from "motion";
import { EulenCharacter } from "../../../../src/components/eulen-character";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import { bridgeFrame } from "./pose";
import "./eulen-bridge.css";

/**
 * The attribute that marks the character the bridge starts from: Eulen in the last Moment's window
 * (moments/showcases.tsx). While the bridge carries it, that one is hidden (`data-away`), so there is
 * only ever one Eulen on screen.
 */
export const BRIDGE_SOURCE = "data-eulen-bridge";

/** Past this point the character closes its eyes, content; below the second it opens them again. */
const CONTENT_FROM = 0.3;
const CONTENT_UNTIL = 0.2;

export interface EulenBridgeProps {
  /** The section the bridge leads into, whose ground is the character's own color. */
  next: RefObject<HTMLElement | null>;
}

/**
 * The bridge out of the night (docs/design/41-site-bridge-and-page.md §1): as the visitor scrolls on
 * from the last Moment, Eulen, there in its window, is lifted out of it and the camera closes in on
 * it. It grows, closes its eyes contentedly, and its body becomes the whole screen just as the next
 * section, in the same color, rises from the screen's foot. Tied to the scroll's position, never to
 * time: scrolling back plays it backward.
 *
 * The growing character is the app's own, drawn at its true size each frame (never a scaled picture),
 * on a fixed layer between the night and the next section, which rises over it. That layer is fixed to
 * the screen, so no ancestor of the bridge may contain it (`contain`, `container-type`, a transform).
 * With motion reduced, chosen in eulen-bridge.css so the pre-rendered page already has its height, the
 * night meets the next section directly and nothing here runs.
 */
export function EulenBridge({ next }: EulenBridgeProps) {
  const track = useRef<HTMLDivElement>(null);
  const figure = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [content, setContent] = useState(false);

  useEffect(() => {
    const node = track.current;
    const box = figure.current;
    const section = next.current;
    const source = document.querySelector<HTMLElement>(`[${BRIDGE_SOURCE}]`);
    const drawing = source?.querySelector<SVGSVGElement>(".eulen-character");
    if (reduced || node === null || box === null || section === null || !source || !drawing) {
      return undefined;
    }
    const viewport = { width: 0, height: 0 };
    let from = { left: 0, top: 0, width: 0 };
    let nextTop = 0;

    const read = () => {
      // The fixed layer's own size: the screen less any scroll bar.
      viewport.width = document.documentElement.clientWidth;
      viewport.height = document.documentElement.clientHeight;
      const rect = drawing.getBoundingClientRect();
      from = { left: rect.left, top: rect.top, width: rect.width };
      nextTop = section.getBoundingClientRect().top;
    };
    const render = () => {
      const pose = bridgeFrame(viewport, from, nextTop);
      // On screen from the moment it leaves its window until the next section covers the screen.
      const active = pose.progress > 0 && nextTop > 0;
      node.toggleAttribute("data-active", active);
      source.toggleAttribute("data-away", active);
      box.style.setProperty(
        "transform",
        `translate(${pose.left.toFixed(2)}px, ${pose.top.toFixed(2)}px)`,
      );
      box.style.setProperty("inline-size", `${pose.width.toFixed(2)}px`);
      setContent((was) =>
        pose.progress >= CONTENT_FROM ? true : pose.progress < CONTENT_UNTIL ? false : was,
      );
    };
    const update = () => {
      frame.read(read);
      frame.render(render);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      cancelFrame(read);
      cancelFrame(render);
      node.removeAttribute("data-active");
      source.removeAttribute("data-away");
    };
  }, [reduced, next]);

  return (
    <div className="eulen-bridge" ref={track} aria-hidden="true">
      {/* The character is a logo and is never mirrored, and the layer's offsets are physical. */}
      <div className="eulen-bridge-layer" dir="ltr">
        <div className="eulen-bridge-figure" ref={figure}>
          <EulenCharacter state={content ? "completed" : "idle"} size="large" />
        </div>
      </div>
    </div>
  );
}
