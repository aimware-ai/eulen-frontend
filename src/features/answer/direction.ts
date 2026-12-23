import type { ElementContent, Element as HastElement, RootContent } from "hast";

/**
 * The direction of a block that holds other blocks: a list, a table, a quotation. `dir="auto"` is not
 * enough there, because it skips every descendant with a `dir` of its own, so a container whose
 * children each resolve their own direction would find no text and fall back to left to right: an
 * Arabic table would lay its columns out the wrong way, and an Arabic list put its markers outside
 * the column. The container takes the direction of its first strong letter instead, as `dir="auto"`
 * would over its text (FRONTEND_TECH_STACK.md §5.2), leaving out code and formulas, which are always
 * left to right.
 */

/** Letters of the right-to-left scripts: Hebrew, Arabic, Syriac, Thaana, N'Ko and their forms. */
const RIGHT_TO_LEFT = /[֐-ࣿיִ-﷿ﹰ-﻿]/u;
const LETTER = /\p{L}/u;

/** Elements whose text never decides a direction: it is code or a formula, always left to right. */
const SKIPPED = new Set(["code", "pre", "math", "annotation"]);

/** The direction the first strong letter of `text` gives it, or nothing where it has none. */
export function directionOfText(text: string): "ltr" | "rtl" | undefined {
  for (const character of text) {
    if (RIGHT_TO_LEFT.test(character)) return "rtl";
    if (LETTER.test(character)) return "ltr";
  }
  return undefined;
}

function first(nodes: readonly (ElementContent | RootContent)[]): "ltr" | "rtl" | undefined {
  for (const node of nodes) {
    if (node.type === "text") {
      const found = directionOfText(node.value);
      if (found !== undefined) return found;
    } else if (node.type === "element") {
      const classes = node.properties["className"];
      const katex = Array.isArray(classes) && classes.includes("katex");
      if (!SKIPPED.has(node.tagName) && !katex) {
        const found = first(node.children);
        if (found !== undefined) return found;
      }
    }
  }
  return undefined;
}

/** The direction `node`'s first strong letter gives it, or nothing where it has none. */
export function directionOf(node: HastElement | undefined): "ltr" | "rtl" | undefined {
  return node === undefined ? undefined : first(node.children);
}
