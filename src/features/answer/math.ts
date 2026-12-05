import { createMathPlugin } from "@streamdown/math";
import "katex/dist/katex.min.css";

/**
 * Formulas, loaded only when an answer holds one (FRONTEND_TECH_STACK.md §8.1 D). `$$…$$` only:
 * single dollars stay text, so prices are never read as math. KaTeX's `trust` stays off, so a formula
 * cannot link or load anything. A formula KaTeX cannot read is shown as the TeX it was written as, in
 * the code face (`answer.css`): it is the answer's own text, not a failure of the student's.
 *
 * In the browser, `rehype-katex` would parse KaTeX's markup through an HTML sink, which the page's
 * Trusted Types refuse; the build gives it the parse5 parser it uses everywhere else, which never
 * touches the DOM (`vite.config.ts`, `withoutHtmlSinks`).
 */
export const math = createMathPlugin({ errorColor: "var(--color-code-text)" });
