// @vitest-environment node
// Runs the repository's own Stylelint configuration over small stylesheets.
import stylelint from "stylelint";
import { describe, expect, it } from "vitest";
import { radiusMirrors, topLevelParts } from "./stylelint-logical.ts";

async function problems(code: string, codeFilename = "src/components/probe/probe.css") {
  const { results } = await stylelint.lint({
    code,
    codeFilename,
    configFile: "stylelint.config.mjs",
  });
  return (results[0]?.warnings ?? []).map((warning) => warning.rule);
}

describe("the stylesheet rules", () => {
  it.each([
    [".a { margin-left: 4px; }", "property-disallowed-list"],
    [".a { left: 0; }", "property-disallowed-list"],
    [".a { border-top-left-radius: 2px; }", "property-disallowed-list"],
    [".a { text-align: right; }", "declaration-property-value-disallowed-list"],
    [".a { transition: left var(--motion-resize); }", "declaration-property-value-disallowed-list"],
    [".a { margin: 0 4px 0 8px; }", "eulen/logical-shorthand"],
    [".a { padding: 0 max(1px, 2px) 0 calc(1px + 1px); }", "eulen/logical-shorthand"],
    [".a { inset: 0 auto 0 0; }", "eulen/logical-shorthand"],
    [".a { border-radius: 4px 0 0 4px; }", "eulen/logical-shorthand"],
    [".a { transform-origin: left center; }", "eulen/logical-shorthand"],
    [
      ".a { padding-inline: max(1px, env(safe-area-inset-left)); }",
      "declaration-property-value-disallowed-list",
    ],
    [
      ".a { --g: max(1px, env(safe-area-inset-left, 0px)); }",
      "declaration-property-value-disallowed-list",
    ],
    [
      ".a { inset-inline-end: env(safe-area-inset-right); }",
      "declaration-property-value-disallowed-list",
    ],
    [".a { color: #fff; }", "color-no-hex"],
    [".a { color: red; }", "color-named"],
    [".a { background: oklch(0.5 0.1 200); }", "function-disallowed-list"],
    [".a { transition-timing-function: cubic-bezier(0.2, 0, 0, 1); }", "function-disallowed-list"],
    [".a { transition: opacity 200ms; }", "declaration-property-value-disallowed-list"],
    [".a { --t: 0.2s; }", "declaration-property-value-disallowed-list"],
  ])("refuses %s", async (code, rule) => {
    expect(await problems(code)).toContain(rule);
  });

  it.each([
    ".a { margin: 0 4px 0 4px; padding: 1px 2px; inset: 0; }",
    ".a { border-radius: 4px; border-radius: 4px 4px 0 0; border-radius: 2px / 4px; }",
    ".a { padding-inline: max(1px, env(safe-area-inset-left), env(safe-area-inset-right)); }",
    ".a { --g: max(1px, env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px)); }",
    ".a { padding-block-end: env(safe-area-inset-bottom); }",
    ".a { transition: opacity var(--motion-exit) var(--ease-in); transition-delay: 0s; --t: 0s; }",
    ".a { background: color-mix(in oklch, var(--color-brand), black 15%); color: transparent; }",
    ".a { transform-origin: center; }",
  ])("allows %s", async (code) => {
    expect(await problems(code)).toEqual([]);
  });

  it("lets the token files write raw values", async () => {
    expect(await problems(":root { --x: #fff; --y: 200ms; }", "src/styles/tokens.css")).toEqual([]);
  });

  it("splits values at the top level only, and reads which radii mirror", () => {
    expect(topLevelParts("0 max(1px, 2px) calc(1px + 1px)/ 3px")).toEqual([
      "0",
      "max(1px, 2px)",
      "calc(1px + 1px)",
      "/",
      "3px",
    ]);
    expect(radiusMirrors(["4px", "4px", "0", "0"])).toBe(true);
    expect(radiusMirrors(["4px", "0"])).toBe(false);
    expect(radiusMirrors(["2px", "2px", "/", "4px", "0"])).toBe(false);
  });
});
