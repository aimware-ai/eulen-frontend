import { animate } from "motion";
import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";
import { BUTTON_MOTION } from "./motion";
import { Spinner } from "../spinner/Spinner";

/** The parts of a button's content that change on their own: the label (or icon) and the two icons. */
type SlotName = "leading" | "text" | "icon" | "trailing";

interface Drawn {
  x: number;
  y: number;
  scale: number;
  opacity: number;
  blur: number;
}

const AT_REST: Drawn = { x: 0, y: 0, scale: 1, opacity: 1, blur: 0 };
const SLOT = "data-morph-slot";
const HIDDEN = "data-morph-hidden";
const LAYER = "eulen-button-morph";
// Attributes that change what a slot shows (an SVG's geometry, an image). Style writes are ignored.
const CONTENT_ATTRIBUTES = [
  "d",
  "points",
  "viewBox",
  "href",
  "src",
  "srcset",
  "width",
  "height",
  "cx",
  "cy",
  "r",
  "x",
  "y",
  "rx",
  "ry",
  "transform",
  SLOT,
  HIDDEN,
];
// The width animation clips the content, leaving room for the blur.
const RESIZE_CLIP = "inset(-12px -6px)";
const STYLED = [
  "transform",
  "translate",
  "scale",
  "opacity",
  "filter",
  "visibility",
  "width",
  "clip-path",
  "padding-inline-start",
  "padding-inline-end",
] as const;

type Controls = ReturnType<typeof animate>;

const SLOT_NAMES: readonly SlotName[] = ["leading", "text", "icon", "trailing"];

function slotNameOf(element: Element): SlotName | undefined {
  const value = element.getAttribute(SLOT);
  return SLOT_NAMES.find((name) => name === value);
}

function slotsOf(scope: HTMLElement): Map<SlotName, HTMLElement> {
  const found = new Map<SlotName, HTMLElement>();
  for (const element of scope.querySelectorAll<HTMLElement>(`[${SLOT}]`)) {
    const name = slotNameOf(element);
    if (!name || element.closest(`.${LAYER}`) || element.hasAttribute(HIDDEN)) continue;
    found.set(name, element);
  }
  return found;
}

function markupOf(slots: Map<SlotName, HTMLElement>): Map<SlotName, string> {
  return new Map([...slots].map(([name, element]) => [name, element.innerHTML]));
}

/** An inert copy of the content, without ids or the attributes that steer the button's padding. */
function copyOf(scope: HTMLElement): HTMLElement {
  const copy = document.createElement("span");
  for (const child of scope.childNodes) copy.append(child.cloneNode(true));
  for (const layer of copy.querySelectorAll(`.${LAYER}`)) layer.remove();
  for (const node of [copy, ...copy.querySelectorAll<HTMLElement>("*")]) {
    node.removeAttribute("id");
    node.removeAttribute("data-icon");
  }
  copy.style.display = "contents";
  return copy;
}

/** Where a slot is drawn right now, including a transition still under way. */
function drawnOf(element: HTMLElement, moving: boolean): Drawn {
  if (!moving) return AT_REST;
  const style = getComputedStyle(element);
  const matrix = new DOMMatrixReadOnly(style.transform === "none" ? undefined : style.transform);
  const blur = /blur\(([\d.]+)px\)/.exec(style.filter);
  return {
    x: matrix.m41,
    y: matrix.m42,
    scale: matrix.a || 1,
    opacity: Number.parseFloat(style.opacity) || 0,
    blur: blur ? Number.parseFloat(blur[1] ?? "0") : 0,
  };
}

/** Layout width with its fraction, unaffected by the press scale. */
function widthOf(element: HTMLElement): number {
  return Number.parseFloat(getComputedStyle(element).width) || element.offsetWidth;
}

function paddingOf(element: HTMLElement | null): { start: number; end: number } {
  if (!element) return { start: 0, end: 0 };
  const style = getComputedStyle(element);
  return {
    start: Number.parseFloat(style.paddingInlineStart) || 0,
    end: Number.parseFloat(style.paddingInlineEnd) || 0,
  };
}

/** Layout offset from the start of `scope`, unaffected by the press scale. */
function offsetIn(element: HTMLElement, scope: HTMLElement): number {
  let offset = 0;
  for (
    let node: HTMLElement | null = element;
    node && node !== scope;
    node = node.offsetParent instanceof HTMLElement ? node.offsetParent : null
  ) {
    offset += node.offsetLeft;
  }
  return offset;
}

type Frames = Record<string, readonly [number | string, number | string]>;

/**
 * Starts an animation with its first frame already drawn. Motion applies keyframes from the next
 * animation frame, which would show the new layout for one frame before the transition begins.
 */
function play(
  element: HTMLElement,
  frames: Frames,
  options: Parameters<typeof animate>[2],
): Controls {
  const transform: string[] = [];
  for (const [property, [from]] of Object.entries(frames)) {
    if (property === "x") transform.push(`translateX(${from}px)`);
    else if (property === "y") transform.push(`translateY(${from}px)`);
    else if (property === "scale") transform.push(`scale(${from})`);
    else
      element.style.setProperty(
        property.replaceAll(/[A-Z]/g, (c) => `-${c.toLowerCase()}`),
        String(from),
      );
  }
  if (transform.length > 0) element.style.transform = transform.join(" ");
  return animate(element, frames, options);
}

function filterOf(blur: number): string {
  return `blur(${blur}px)`;
}

/**
 * Animates a change of label or icon in place (09-motion.md §4.9). The previous content stays on top as
 * an inert copy and fades out while the new content fades in: text slides 4 px and cross-blurs, icons
 * scale from a quarter and cross-blur. The button eases to its new width, and an icon that did not change
 * travels with the edge. A change during a change continues from what is on screen.
 */
function useContentMorph(ref: RefObject<HTMLSpanElement | null>, reduced: boolean) {
  useLayoutEffect(() => {
    const scope = ref.current;
    if (!scope || reduced || typeof MutationObserver === "undefined") return undefined;
    const content: HTMLElement = scope;
    const button = content.parentElement;

    let width = widthOf(scope);
    let padding = paddingOf(button);
    let previous = { copy: copyOf(scope), slots: slotsOf(scope) };
    let markup = markupOf(previous.slots);
    let running: Controls[] = [];
    let touched = new Set<HTMLElement>();
    let layer: HTMLElement | undefined;
    let resizing = false;

    const run = (element: HTMLElement, controls: Controls) => {
      touched.add(element);
      running.push(controls);
    };

    const settle = () => {
      for (const controls of running) controls.stop();
      running = [];
      for (const element of touched) {
        for (const property of STYLED) element.style.removeProperty(property);
      }
      touched = new Set();
      layer?.remove();
      layer = undefined;
      resizing = false;
    };

    const observer = new MutationObserver(onChange);
    const observe = () =>
      observer.observe(content, {
        childList: true,
        characterData: true,
        subtree: true,
        attributes: true,
        attributeFilter: CONTENT_ATTRIBUTES,
      });

    function onChange() {
      const slots = slotsOf(content);
      const nextMarkup = markupOf(slots);
      const changed = new Set<SlotName>(
        [...markup.keys(), ...nextMarkup.keys()].filter(
          (name) => markup.get(name) !== nextMarkup.get(name),
        ),
      );
      if (changed.size === 0) return;

      // Read what is on screen before anything is reset, so an interrupted change continues from there.
      const moving = running.length > 0;
      const old = previous;
      const starts = new Map(
        [...old.slots].map(([name, element]) => [name, drawnOf(element, moving)]),
      );
      const fromWidth = resizing ? widthOf(content) : width;
      const fromPadding = resizing ? paddingOf(button) : padding;

      observer.disconnect();
      settle();
      width = widthOf(content);
      padding = paddingOf(button);
      previous = { copy: copyOf(content), slots };
      markup = nextMarkup;

      layer = document.createElement("span");
      layer.className = LAYER;
      layer.setAttribute("aria-hidden", "true");
      layer.inert = true;
      layer.append(old.copy);
      content.append(layer);

      const { text, textResize, icon, resize } = BUTTON_MOTION;
      const resizeTiming = { duration: resize.duration, ease: resize.ease };
      const padded =
        Math.abs(padding.start - fromPadding.start) > 0.5 ||
        Math.abs(padding.end - fromPadding.end) > 0.5;
      const resizes = Math.abs(width - fromWidth) > 0.5 || padded;
      if (resizes) {
        resizing = true;
        run(
          content,
          play(
            content,
            { width: [`${fromWidth}px`, `${width}px`], clipPath: [RESIZE_CLIP, RESIZE_CLIP] },
            resizeTiming,
          ),
        );
        // An icon coming or going also moves the button's padding; it eases with the width.
        if (padded && button) {
          run(
            button,
            play(
              button,
              {
                paddingInlineStart: [`${fromPadding.start}px`, `${padding.start}px`],
                paddingInlineEnd: [`${fromPadding.end}px`, `${padding.end}px`],
              },
              resizeTiming,
            ),
          );
        }
      }

      const copies = new Map<SlotName, HTMLElement>();
      for (const element of old.copy.querySelectorAll<HTMLElement>(`[${SLOT}]`)) {
        const name = slotNameOf(element);
        if (name) copies.set(name, element);
      }

      for (const name of new Set<SlotName>([...copies.keys(), ...slots.keys()])) {
        const copy = copies.get(name);
        const slot = slots.get(name);
        const start = starts.get(name);
        const swaps = changed.has(name);
        const isText = name === "text";
        const token = isText ? text : icon;
        const fade =
          isText && resizes
            ? { duration: textResize.duration, ease: textResize.ease }
            : { duration: token.duration, ease: token.ease };
        const away = (direction: 1 | -1) =>
          isText ? { y: direction * text.travel } : { scale: icon.scale };
        const visible = copy !== undefined && !copy.hasAttribute(HIDDEN);

        // Offsets and Motion's x are both physical, so the distance holds in either direction.
        const travel =
          visible && slot && start
            ? offsetIn(copy, content) + start.x - offsetIn(slot, content)
            : 0;

        if (copy && (!visible || !swaps || !start)) {
          copy.style.visibility = "hidden";
        } else if (copy && start) {
          const to = away(-1);
          run(
            copy,
            play(
              copy,
              {
                x: [start.x, start.x],
                y: [start.y, "y" in to ? to.y : start.y],
                scale: [start.scale, "scale" in to ? to.scale : start.scale],
                opacity: [start.opacity, 0],
                filter: [filterOf(start.blur), filterOf(token.blur)],
              },
              fade,
            ),
          );
        }

        if (slot && swaps) {
          const from = away(1);
          run(
            slot,
            play(
              slot,
              {
                y: ["y" in from ? from.y : 0, 0],
                scale: ["scale" in from ? from.scale : 1, 1],
                opacity: [0, 1],
                filter: [filterOf(token.blur), filterOf(0)],
              },
              fade,
            ),
          );
        }

        if (slot && Math.abs(travel) > 0.5) {
          run(slot, play(slot, { x: [travel, 0] }, resizeTiming));
        }
      }

      const batch = running;
      void Promise.all(batch.map((controls) => controls.finished)).then(() => {
        // A newer change has taken over; it settles its own animations.
        if (running === batch) settle();
      });
      observe();
    }

    observe();
    const sizes =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(() => {
            if (resizing) return;
            width = widthOf(scope);
            padding = paddingOf(button);
          });
    sizes?.observe(scope);
    if (button) sizes?.observe(button);
    return () => {
      observer.disconnect();
      sizes?.disconnect();
      settle();
    };
  }, [ref, reduced]);
}

export interface ButtonContentProps {
  children?: ReactNode;
  iconOnly?: boolean | undefined;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  loading?: boolean | undefined;
  loadingLabel?: string | undefined;
  reduced: boolean;
}

/** A button's inside: the leading icon (or the spinner while loading), the label, the trailing icon. */
export function ButtonContent({
  children,
  iconOnly,
  leadingIcon,
  trailingIcon,
  loading,
  loadingLabel,
  reduced,
}: ButtonContentProps) {
  const ref = useRef<HTMLSpanElement>(null);
  useContentMorph(ref, reduced);
  const hideLabel = Boolean(iconOnly && loading);
  return (
    <span ref={ref} className="eulen-button-content">
      {loading || leadingIcon ? (
        <span
          className="eulen-button-icon"
          data-icon="start"
          data-morph-slot="leading"
          aria-hidden="true"
        >
          {loading ? <Spinner /> : leadingIcon}
        </span>
      ) : null}
      <span
        className={hideLabel ? "eulen-visually-hidden-label" : "eulen-button-label"}
        data-morph-slot={iconOnly ? "icon" : "text"}
        data-morph-hidden={hideLabel || undefined}
      >
        {loading && loadingLabel ? loadingLabel : children}
      </span>
      {!loading && trailingIcon ? (
        <span
          className="eulen-button-icon"
          data-icon="end"
          data-morph-slot="trailing"
          aria-hidden="true"
        >
          {trailingIcon}
        </span>
      ) : null}
    </span>
  );
}
