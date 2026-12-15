import { describe, expect, it } from "vitest";
import { type Highlighted, highlight, languageOf } from "./highlight";

function highlighted(code: string, language: string, incomplete = false): Promise<Highlighted> {
  return new Promise((resolve) => {
    const now = highlight(code, language, incomplete, resolve);
    if (now !== null) resolve(now);
  });
}

const text = (lines: Highlighted) =>
  lines.map((line) => line.map((token) => token.content).join(""));

describe("highlight", () => {
  it("draws each kind of token in its color role, never a theme's own color", async () => {
    // The grammar's first pass compiles its patterns; on a starved test machine that can pass Shiki's
    // per-line time limit, which leaves the rest of a line in one color. Warm it first.
    await highlighted("let warm = 0;", "ts");
    const lines = await highlighted(
      'const total = 42; // the sum\nreturn "done";\nfunction f() {}',
      "ts",
    );
    const colors = lines
      .flat()
      .flatMap((token) => (token.color === undefined ? [] : [token.color]));
    expect(colors.filter((color) => !/^var\(--color-code-[a-z]+\)$/.test(color))).toEqual([]);
    const tokenOf = (part: string) => lines.flat().find((token) => token.content.includes(part));
    expect(tokenOf("const")?.color).toBe("var(--color-code-keyword)");
    expect(tokenOf("const")?.strong).toBe(true);
    expect(tokenOf("42")?.strong).toBe(false);
    expect(lines[0]?.find((token) => token.content.includes("="))?.strong).toBe(false);
    expect(tokenOf("42")?.color).toBe("var(--color-code-constant)");
    expect(tokenOf("the sum")?.color).toBe("var(--color-code-comment)");
    expect(tokenOf("done")?.color).toBe("var(--color-code-string)");
    expect(text(lines)).toEqual([
      "const total = 42; // the sum",
      'return "done";',
      "function f() {}",
    ]);
  });

  it("knows a language by its alias and in any case", async () => {
    expect(languageOf("PY")).toBe("python");
    expect(languageOf("c++")).toBe("cpp");
    expect(languageOf("emacs-lisp")).toBeNull();
    const lines = await highlighted("def f():\n    return 1", "PY");
    expect(lines.flat().find((token) => token.content.includes("def"))?.strong).toBe(true);
  });

  it("reads a block that grows line by line exactly as it reads the whole block at once", async () => {
    const whole = 'x = """a\nmultiline\nstring"""\ny = 2  # after\n';
    const parts: Highlighted[] = [];
    for (let end = 1; end <= whole.length; end += 3) {
      parts.push(await highlighted(whole.slice(0, end), "python", true));
    }
    const grown = await highlighted(whole, "python", true);
    const once = await highlighted(whole, "python");
    expect(grown).toEqual(once);
    // Inside the multiline string, a later line is still read as a string.
    expect(once[1]?.[0]?.color).toBe("var(--color-code-string)");
    expect(parts.length).toBeGreaterThan(10);
  });

  it("leaves a language it does not highlight as plain text, and never calls back", () => {
    let called = false;
    expect(
      highlight("<<< not a language >>>", "no-such-language", false, () => {
        called = true;
      }),
    ).toBeNull();
    expect(called).toBe(false);
  });
});
