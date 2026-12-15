import { describe, expect, it } from "vitest";
import type { SheetContent } from "../sheet";
import { FormulaEngine, type Result } from "./engine";
import { parseFormula } from "./parse";

/**
 * Formulas are the student's (or a suggestion's) text, so the engine is held to hostile input
 * (31-writer-architecture.md §17.11): nothing hangs, throws, overflows the stack, allocates without
 * bound or reaches an object's prototype; anything it cannot read is shown as written.
 */

function one(formula: string, cells: SheetContent["sheets"][number]["cells"] = {}): Result | null {
  const engine = new FormulaEngine({
    sheets: [{ name: "S", cells: { ...cells, Z1: { formula } } }],
  });
  return engine.result(0, "Z1");
}

function timed<T>(work: () => T): { value: T; ms: number } {
  const start = performance.now();
  const value = work();
  return { value, ms: performance.now() - start };
}

describe("hostile formulas", () => {
  it("evaluates the 996-character nesting the backend accepts", () => {
    const formula = `${"ABS(".repeat(199)}-1${")".repeat(199)}`;
    expect(formula.length).toBeGreaterThan(990);
    expect(one(formula)).toEqual({ kind: "number", value: 1 });
  });

  it("does not read nesting past its bound, and does not overflow the stack", () => {
    const deep = `${"(".repeat(10_000)}1${")".repeat(10_000)}`;
    const { value, ms } = timed(() => one(deep));
    expect(value).toEqual({ kind: "unsupported" });
    expect(ms).toBeLessThan(2_000);
    expect(one(`${"-".repeat(5_000)}1`)).toEqual({ kind: "unsupported" });
  });

  it("refuses unbounded text before building it", () => {
    const { value, ms } = timed(() => one('REPT("x",100000000)'));
    expect(value).toEqual({ kind: "error", code: "#VALUE!" });
    expect(ms).toBeLessThan(100);
    // A cell holds 32,767 characters: one more is an error, one fewer is text.
    expect(one('LEN(REPT("ab",16384))')).toEqual({ kind: "error", code: "#VALUE!" });
    expect(one('LEN(REPT("ab",16383))')).toEqual({ kind: "number", value: 32_766 });
  });

  it("bounds a wildcard's work: Excel's 255-character criteria, and lengths compared first", () => {
    const long = { A1: { formula: 'REPT("a",30000)' } };
    let start = performance.now();
    expect(one('COUNTIF(A1,REPT("?",30000))', long)).toEqual({ kind: "error", code: "#VALUE!" });
    expect(one('SEARCH(REPT("*a",5000)&"b",A1)', long)).toEqual({ kind: "error", code: "#VALUE!" });
    expect(one('VLOOKUP(REPT("a",300),A1:B1,2,FALSE)', long)).toEqual({
      kind: "error",
      code: "#VALUE!",
    });
    expect(performance.now() - start).toBeLessThan(500);
    // The longest criterion Excel takes, over 20 cells of 30,000 characters: well within a second.
    const cells: Record<string, { formula: string }> = {};
    for (let row = 1; row <= 20; row += 1) cells[`A${row}`] = { formula: 'REPT("a",30000)' };
    start = performance.now();
    expect(one(`COUNTIF(A1:A20,"${"*a".repeat(127)}b")`, cells)).toEqual({
      kind: "number",
      value: 0,
    });
    expect(one(`COUNTIF(A1:A20,"${"?".repeat(255)}")`, cells)).toEqual({
      kind: "number",
      value: 0,
    });
    expect(performance.now() - start).toBeLessThan(5_000);
  });

  it("reads a range the size of the whole grid only as far as the sheet is used", () => {
    // On another sheet: a formula inside the range it sums is a circular reference, as in Excel.
    const engine = new FormulaEngine({
      sheets: [
        { name: "S", cells: { A1: { value: 1 }, C3: { value: 2 } } },
        { name: "T", cells: { A1: { formula: "SUM(S!A1:XFD1048576)" } } },
      ],
    });
    const { value, ms } = timed(() => engine.result(1, "A1"));
    expect(value).toEqual({ kind: "number", value: 3 });
    expect(ms).toBeLessThan(500);
    expect(one("SUM(A1:XFD1048576)", { A1: { value: 1 } })).toEqual({
      kind: "error",
      code: "#CIRC!",
    });
    expect(one("SUM(A:A)", { A1: { value: 4 }, A9: { value: 5 } })).toEqual({
      kind: "number",
      value: 9,
    });
  });

  it("never reaches an object's prototype through a name", () => {
    for (const formula of [
      "__proto__",
      "constructor(1)",
      "toString()",
      "__PROTO__(1)",
      "hasOwnProperty(1)",
      "valueOf()",
    ]) {
      expect(one(formula)).toEqual({ kind: "error", code: "#NAME?" });
    }
    expect(one('"__proto__"&""')).toEqual({ kind: "text", value: "__proto__" });
    // Nothing was added to, or replaced on, every object's prototype.
    expect(Object.getOwnPropertyNames(Object.prototype).toSorted()).toEqual(
      Object.getOwnPropertyNames(Object.getPrototypeOf({})).toSorted(),
    );
    expect(typeof Object.prototype.hasOwnProperty).toBe("function");
  });

  it("calculates a chain of 50,000 cells without recursion", () => {
    const cells: Record<string, { value?: number; formula?: string }> = { A1: { value: 1 } };
    for (let row = 2; row <= 50_000; row += 1) cells[`A${row}`] = { formula: `A${row - 1}+1` };
    const engine = new FormulaEngine({ sheets: [{ name: "S", cells }] });
    const { value, ms } = timed(() => engine.result(0, "A50000"));
    expect(value).toEqual({ kind: "number", value: 50_000 });
    expect(ms).toBeLessThan(10_000);
  });

  it("says a reference to a sheet that does not exist is #REF!, and an unread construct is shown as written", () => {
    expect(one("Nowhere!A1+1")).toEqual({ kind: "error", code: "#REF!" });
    expect(one('INDIRECT("A1")')).toEqual({ kind: "unsupported" });
    expect(one("SUM((A1,B1))")).toEqual({ kind: "unsupported" });
    expect(one("A1:A3")).toEqual({ kind: "unsupported" });
    expect(one("@A1")).toEqual({ kind: "unsupported" });
    expect(one('"unterminated')).toEqual({ kind: "unsupported" });
    expect(one("1+")).toEqual({ kind: "unsupported" });
    // A stored formula is read as the exported file carries it: Arabic digits there are not a number.
    expect(one("٣+٢")).toEqual({ kind: "error", code: "#NAME?" });
  });

  it("survives a fuzz of formula fragments without throwing or hanging", () => {
    const pieces = [
      "(",
      ")",
      "{",
      "}",
      ",",
      ";",
      ":",
      "!",
      '"',
      "'",
      " ",
      "+",
      "-",
      "*",
      "/",
      "^",
      "&",
      "%",
      "=",
      "<",
      ">",
      "A1",
      "B2:C3",
      "$A$1",
      "SUM(",
      "IF(",
      "VLOOKUP(",
      "INDEX(",
      "#REF!",
      "#N/A",
      "1",
      "0",
      "1e308",
      "TRUE",
      "S!",
      "'S'!",
      "__proto__",
      "constructor",
      "٣",
      "،",
      "٫",
      "REPT(",
      "MID(",
      "-1",
      "1E+309",
    ];
    // A deterministic generator, so a failure is reproducible.
    let seed = 20_261_211;
    const random = () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed / 2_147_483_648;
    };
    const kinds = new Set(["number", "date", "text", "boolean", "error", "unsupported"]);
    const start = performance.now();
    for (let attempt = 0; attempt < 3_000; attempt += 1) {
      const length = 1 + Math.floor(random() * 12);
      let formula = "";
      for (let index = 0; index < length; index += 1) {
        formula += pieces[Math.floor(random() * pieces.length)] ?? "";
      }
      expect(() => parseFormula(formula)).not.toThrow();
      const result = one(formula, { A1: { value: 1 }, B2: { value: "x" } });
      expect(result === null ? null : kinds.has(result.kind)).toBe(true);
    }
    expect(performance.now() - start).toBeLessThan(20_000);
  });
});
