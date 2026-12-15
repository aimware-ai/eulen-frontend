import stylelint, { type Rule } from "stylelint";

/**
 * `eulen/logical-shorthand`: the physical sides that built-in rules cannot see, because they hide in
 * a shorthand's order of values or in a keyword (CLAUDE.md §5, docs/design/05-layout.md §9).
 *
 * - A four-value `margin`, `padding`, `inset`, `scroll-margin`, `scroll-padding` or `border-width`,
 *   `-style`, `-color` whose second (right) and fourth (left) values differ.
 * - A `border-radius` whose corners differ between the left and right sides, which does not mirror.
 * - `left` or `right` in a position or origin (`transform-origin`, `background-position`, …).
 *
 * Values are split at the top level only, so `max(a, b)` or `calc(a + b)` count as one value.
 */
const { createPlugin, utils } = stylelint;

export const ruleName = "eulen/logical-shorthand";

const messages = utils.ruleMessages(ruleName, {
  rejected: (property: string, value: string) =>
    `"${property}: ${value}" names or sets a physical side: use logical longhands or keywords (CLAUDE.md §5).`,
});

const FOUR_SIDES = new Set([
  "margin",
  "padding",
  "inset",
  "scroll-margin",
  "scroll-padding",
  "border-width",
  "border-style",
  "border-color",
]);

const POSITIONS = new Set([
  "transform-origin",
  "perspective-origin",
  "background-position",
  "background-position-x",
  "object-position",
  "mask-position",
  "offset-anchor",
  "offset-position",
]);

/** The value's top-level parts, split at spaces (and at `/` as its own part) outside parentheses. */
export function topLevelParts(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const character of value.trim()) {
    if (character === "(") depth += 1;
    if (character === ")") depth -= 1;
    if (depth === 0 && (/\s/.test(character) || character === "/")) {
      if (current !== "") parts.push(current);
      if (character === "/") parts.push("/");
      current = "";
    } else {
      current += character;
    }
  }
  if (current !== "") parts.push(current);
  return parts;
}

/** Whether a `border-radius` value draws the same corners in both directions. */
export function radiusMirrors(value: readonly string[]): boolean {
  return value
    .join(" ")
    .split("/")
    .map((half) => half.trim().split(/\s+/).filter(Boolean))
    .every(([a, b = a, c = a, d = b]) => a === b && c === d);
}

const rule: Rule<true> = (enabled) => (root, result) => {
  if (!utils.validateOptions(result, ruleName, { actual: enabled, possible: [true] })) return;
  root.walkDecls((declaration) => {
    const property = declaration.prop.toLowerCase();
    if (property.startsWith("--")) return;
    const parts = topLevelParts(declaration.value);
    const physical =
      (FOUR_SIDES.has(property) && parts.length === 4 && parts[1] !== parts[3]) ||
      (property === "border-radius" && !radiusMirrors(parts)) ||
      (POSITIONS.has(property) && parts.some((part) => /^(left|right)$/i.test(part)));
    if (physical) {
      utils.report({
        message: messages.rejected(property, declaration.value),
        node: declaration,
        result,
        ruleName,
        word: declaration.value,
      });
    }
  });
};

rule.ruleName = ruleName;
rule.messages = messages;

export default createPlugin(ruleName, rule);
