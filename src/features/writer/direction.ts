import type { TNode } from "platejs";
import type { PlateElementProps } from "platejs/react";

/** A node's own text, its leaves' in order. */
function textOf(node: TNode): string {
  if (typeof node["text"] === "string") return node["text"];
  const children = node["children"];
  return Array.isArray(children) ? children.map((child: TNode) => textOf(child)).join("") : "";
}

/**
 * The element's attributes with `dir="auto"` once it holds text. Plate types `dir` as `"rtl"` only (the
 * editor-wide direction it sets itself); `auto` is the HTML value that lets each block resolve its own.
 * An empty block has nothing to resolve from, and every engine lays it out left to right, so in an
 * Arabic document the caret started at the left: until its first letter, it follows the editor's
 * direction (`src/styles/text-direction.css` does the same for fields).
 */
export function withDirection(props: PlateElementProps): PlateElementProps["attributes"] {
  if (textOf(props.element).trim() === "") return props.attributes;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Plate types `dir` as "rtl" only; "auto" is valid HTML and what each block needs.
  return { ...props.attributes, dir: "auto" } as unknown as PlateElementProps["attributes"];
}
