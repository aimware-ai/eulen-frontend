import type { Element, ElementContent } from "hast";
import { describe, expect, it } from "vitest";
import { directionOf } from "./direction";

const text = (value: string): ElementContent => ({ type: "text", value });
const element = (
  tagName: string,
  children: ElementContent[],
  properties: Element["properties"] = {},
): Element => ({ type: "element", tagName, properties, children });

describe("directionOf", () => {
  it("takes the direction of the first strong letter, past punctuation and digits", () => {
    expect(directionOf(element("ul", [element("li", [text('"١٢ — العناصر"')])]))).toBe("rtl");
    expect(directionOf(element("ul", [element("li", [text("« 12 — The elements")])]))).toBe("ltr");
  });

  it("reads nested blocks in order, as a table's first header cell", () => {
    const table = element("table", [
      element("thead", [
        element("tr", [element("th", [text("المحور")]), element("th", [text("Axis")])]),
      ]),
    ]);
    expect(directionOf(table)).toBe("rtl");
  });

  it("leaves out code and formulas, which are always left to right", () => {
    const list = element("ul", [
      element("li", [element("code", [text("print()")]), text(" يطبع النص")]),
    ]);
    expect(directionOf(list)).toBe("rtl");
    const quote = element("blockquote", [
      element("span", [text("x + y")], { className: ["katex"] }),
      text(" مجموع"),
    ]);
    expect(directionOf(quote)).toBe("rtl");
  });

  it("gives no direction to a block with no letter, so it keeps its parent's", () => {
    expect(directionOf(element("ul", [element("li", [text("1. — 2.")])]))).toBeUndefined();
    expect(directionOf(undefined)).toBeUndefined();
  });
});
