import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import type { MathPlugin } from "streamdown";
import { FORMULA_OPTIONS } from "./typeset";
import "katex/dist/katex.min.css";

/**
 * Formulas, loaded only when an answer holds one (FRONTEND_TECH_STACK.md §8.1 D). `$$…$$` only:
 * single dollars stay text, so prices are never read as math (`delimiters.ts` writes the other ways of
 * marking a formula as this one). What a formula may do is held by `typeset.ts`, and
 * the stylesheet also keeps each formula inside its own box (`answer.css`). A formula KaTeX cannot read
 * is shown as the TeX it was written as, in the code face: it is the answer's own text, not a failure
 * of the student's.
 *
 * In the browser, `rehype-katex` would parse KaTeX's markup through an HTML sink, which the page's
 * Trusted Types refuse; the build gives it the parse5 parser it uses everywhere else, which never
 * touches the DOM (`vite.config.ts`, `withoutHtmlSinks`).
 */

export const math: MathPlugin = {
  name: "katex",
  type: "math",
  remarkPlugin: [remarkMath, { singleDollarTextMath: false }],
  rehypePlugin: [rehypeKatex, FORMULA_OPTIONS],
};
