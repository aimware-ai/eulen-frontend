import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import type { MathPlugin } from "streamdown";
import "katex/dist/katex.min.css";

/**
 * Formulas, loaded only when an answer holds one (FRONTEND_TECH_STACK.md §8.1 D). `$$…$$` only:
 * single dollars stay text, so prices are never read as math. KaTeX's `trust` stays off, so a formula
 * cannot link or load anything, and every size a formula writes itself (`\rule`, `\kern`, a space) is
 * held to `MAX_SIZE` ems, so it cannot paint a block over the page or pull text over its neighbours;
 * the stylesheet also keeps each formula inside its own box (`answer.css`). A formula KaTeX cannot read
 * is shown as the TeX it was written as, in the code face: it is the answer's own text, not a failure
 * of the student's.
 *
 * In the browser, `rehype-katex` would parse KaTeX's markup through an HTML sink, which the page's
 * Trusted Types refuse; the build gives it the parse5 parser it uses everywhere else, which never
 * touches the DOM (`vite.config.ts`, `withoutHtmlSinks`).
 */

/** The largest size, in ems, a formula may write itself: a tall bracket, never a wall. */
const MAX_SIZE = 10;

export const math: MathPlugin = {
  name: "katex",
  type: "math",
  remarkPlugin: [remarkMath, { singleDollarTextMath: false }],
  rehypePlugin: [
    rehypeKatex,
    {
      errorColor: "var(--color-code-text)",
      maxSize: MAX_SIZE,
      maxExpand: 1000,
      trust: false,
      strict: "ignore",
    },
  ],
};
