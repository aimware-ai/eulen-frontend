import { describe, expect, it } from "vitest";
import { oneDelimiter } from "./delimiters";

const r = String.raw;

describe("the ways a formula is marked", () => {
  it.each([
    [r`Take \(x^2\) now.`, "Take $$x^2$$ now."],
    [r`\[E = mc^2\]`, "$$E = mc^2$$"],
    ["\\[\nx = 1\n\\]", "$$\nx = 1\n$$"],
    ["\\[x = 1\n+ 2\\]\n\nAfter.", "$$x = 1 + 2$$\n\nAfter."],
    ["$$x = 1\n+ 2$$\n\nAfter.", "$$x = 1 + 2$$\n\nAfter."],
    ["So \\[\nx = 1\n\\] holds.", "So $$ x = 1 $$ holds."],
    [r`the variable \(n\)`, "the variable $$n$$"],
    [r`f\(x is not closed, and \(y^2\) is.`, r`f\(x is not closed, and $$y^2$$ is.`],
    [r`\[a \\[2pt] b^2\]`, r`$$a \\[2pt] b^2$$`],
  ])("writes %j as the one the renderer reads", (written, read) => {
    expect(oneDelimiter(written)).toBe(read);
    expect(read).toHaveLength(written.length);
  });

  it.each([
    r`\[see note\] and \(2\)`,
    "It costs $5 and $10.",
    r`In code, ${"`"}\(x^2\)${"`"} stays.`,
    "```tex\n\\(x^2\\)\n```",
    "```tex\n\\(x^2\\) in a fence still being written",
    r`A line break \\(x^2)`,
    "\\(x^2 and a paragraph\n\nthat ends before \\)",
    r`Still being written: \(x^2`,
  ])("leaves %j as it is", (text) => {
    expect(oneDelimiter(text)).toBe(text);
  });
});
