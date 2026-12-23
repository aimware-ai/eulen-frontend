/**
 * How every formula in the app is typeset, in an answer and in a document. KaTeX's `trust` stays off, so
 * a formula cannot link or load anything, and every size a formula writes itself (`\rule`, `\kern`, a
 * space) is held to `maxSize` ems: a tall bracket, never a wall painted over the page.
 */
export const FORMULA_OPTIONS = {
  errorColor: "var(--color-code-text)",
  maxSize: 10,
  maxExpand: 1000,
  trust: false,
  strict: "ignore",
} as const;
