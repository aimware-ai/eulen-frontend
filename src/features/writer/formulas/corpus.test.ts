import { describe, expect, it } from "vitest";
import type { SheetContent } from "../sheet";
import { FormulaEngine, type Result } from "./engine";
import { normalize } from "./normalize";

/**
 * The acceptance corpus (docs/design/research/2026-12-11-formula-engines.md, the founder's decision on
 * E1): 78 formulas with the results Excel gives, the same data and formulas every candidate engine was
 * scored on, unchanged; then circular references, Arabic input and an incremental update. Every case
 * must pass (31-writer-architecture.md §17.11).
 */

type Want =
  { t: "n"; v: number } | { t: "s"; v: string } | { t: "b"; v: boolean } | { t: "e"; v: string };

const FIXED_DAY = new Date(2026, 11, 11, 9, 30);
const SERIAL_TODAY = 46_367;

const DATA_TABS: SheetContent["sheets"] = [
  {
    name: "Sheet1",
    cells: {
      A1: { value: 1 },
      A2: { value: 2 },
      A3: { value: 3 },
      B1: { value: 10 },
      B2: { value: "abc" },
      B3: { value: true },
      B4: { value: 20 },
      C1: { value: "Hello" },
      C2: { value: "World" },
      D1: { value: 2 },
      D2: { value: 4 },
      D3: { value: 4 },
      D4: { value: 4 },
      D5: { value: 5 },
      D6: { value: 5 },
      D7: { value: 7 },
      D8: { value: 9 },
      E1: { value: "apple" },
      F1: { value: 1.5 },
      E2: { value: "banana" },
      F2: { value: 0.25 },
      E3: { value: "cherry" },
      F3: { value: 3 },
      G1: { value: "5" },
    },
  },
  { name: "Sheet 2", cells: { A1: { value: 100 }, B2: { value: 7 } } },
  {
    name: "Data",
    cells: Object.fromEntries([2, 3, 4, 5, 6, 7, 8, 9].map((r) => [`B${r}`, { value: r - 1 }])),
  },
  { name: "ورقة ١", cells: { A1: { value: 42 } } },
];

const n = (v: number): Want => ({ t: "n", v });
const s = (v: string): Want => ({ t: "s", v });
const b = (v: boolean): Want => ({ t: "b", v });
const e = (v: string): Want => ({ t: "e", v });

// [id, group, formula (no leading =), expected]
const TESTS: [string, string, string, Want][] = [
  // --- references
  ["ref-range", "references", "SUM(A1:B3)", n(16)],
  ["ref-sheet-space", "references", "'Sheet 2'!A1", n(100)],
  ["ref-sheet-range", "references", "SUM(Data!B2:B9)", n(36)],
  ["ref-sheet-arabic", "references", "'ورقة ١'!A1", n(42)],
  ["ref-absolute", "references", "$A$1+A$2+$A3", n(6)],
  ["ref-mixed-sheets", "references", "'Sheet 2'!A1+Sheet1!A1", n(101)],
  ["ref-sheet-space-range", "references", "SUM('Sheet 2'!A1:B2)", n(107)],
  ["ref-sheet-abs", "references", "Data!$B$9*2", n(16)],
  // --- study functions
  ["fn-sum", "functions", "SUM(1,2,3)", n(6)],
  ["fn-average", "functions", "AVERAGE(A1:A3)", n(2)],
  ["fn-min", "functions", "MIN(D1:D8)", n(2)],
  ["fn-max", "functions", "MAX(D1:D8)", n(9)],
  ["fn-count", "functions", "COUNT(A1:B4)", n(5)],
  ["fn-counta", "functions", "COUNTA(A1:B4)", n(7)],
  ["fn-if", "functions", 'IF(A1>0,"yes","no")', s("yes")],
  ["fn-and", "functions", "AND(TRUE,A1=1)", b(true)],
  ["fn-or", "functions", "OR(FALSE,A2=3)", b(false)],
  ["fn-round", "functions", "ROUND(2.345,2)", n(2.35)],
  ["fn-round-half", "functions", "ROUND(-2.5,0)", n(-3)],
  ["fn-abs", "functions", "ABS(-5)", n(5)],
  ["fn-sqrt", "functions", "SQRT(16)", n(4)],
  ["fn-sqrt-neg", "functions", "SQRT(-1)", e("#NUM!")],
  ["fn-power", "functions", "POWER(2,10)", n(1024)],
  ["fn-vlookup", "functions", 'VLOOKUP("banana",E1:F3,2,FALSE)', n(0.25)],
  ["fn-vlookup-na", "functions", 'VLOOKUP("kiwi",E1:F3,2,FALSE)', e("#N/A")],
  ["fn-index", "functions", "INDEX(E1:F3,3,2)", n(3)],
  ["fn-match", "functions", 'MATCH("cherry",E1:E3,0)', n(3)],
  ["fn-sumif", "functions", 'SUMIF(D1:D8,">4")', n(26)],
  ["fn-countif", "functions", "COUNTIF(D1:D8,4)", n(3)],
  ["fn-stdev", "functions", "STDEV(D1:D8)", n(2.138089935299395)],
  ["fn-median", "functions", "MEDIAN(D1:D8)", n(4.5)],
  ["fn-concat", "functions", 'CONCAT(C1," ",C2)', s("Hello World")],
  ["fn-len", "functions", "LEN(C1)", n(5)],
  ["fn-today", "functions", "TODAY()", n(SERIAL_TODAY)],
  ["fn-iferror", "functions", 'IFERROR(1/0,"x")', s("x")],
  // --- Excel semantics
  ["sem-unary-pow", "precedence", "-2^2", n(4)],
  ["sem-unary-pow-ref", "precedence", "-A2^2", n(4)],
  ["sem-binary-minus-pow", "precedence", "2-3^2", n(-7)],
  ["sem-mul-add", "precedence", "1+2*3", n(7)],
  ["sem-pow-left-assoc", "precedence", "2^3^2", n(64)],
  ["sem-percent", "percent", "50%", n(0.5)],
  ["sem-percent-ref", "percent", "A2*10%", n(0.2)],
  ["sem-percent-mul", "percent", "200%*3", n(6)],
  ["sem-empty-add", "empty cells", "C5+1", n(1)],
  ["sem-empty-mul", "empty cells", "C5*2", n(0)],
  ["sem-empty-far", "empty cells", "A1+Z99", n(1)],
  ["sem-empty-eq-zero", "empty cells", "C5=0", b(true)],
  ["sem-empty-eq-text", "empty cells", 'C5=""', b(true)],
  ["sem-empty-if", "empty cells", 'IF(C5,"t","f")', s("f")],
  ["sem-sum-text-cell", "text in SUM", "SUM(A1,B2)", n(1)],
  ["sem-sum-range-text-bool", "text in SUM", "SUM(B1:B4)", n(30)],
  ["sem-sum-literal-text", "text in SUM", 'SUM(1,"2")', n(3)],
  ["sem-div0", "errors", "1/0", e("#DIV/0!")],
  ["sem-average-empty", "errors", "AVERAGE(C5:C6)", e("#DIV/0!")],
  ["sem-ref-index", "errors", "INDEX(A1:A3,5)", e("#REF!")],
  ["sem-name-func", "errors", "NOSUCHFUNC(1)", e("#NAME?")],
  ["sem-name-undefined", "errors", "undefinedname+1", e("#NAME?")],
  ["sem-value-literal", "errors", '"abc"+1', e("#VALUE!")],
  ["sem-value-cell", "errors", "B2*2", e("#VALUE!")],
  ["sem-numeric-text-cell", "errors", "G1*2", n(10)],
  ["sem-error-propagation", "errors", "(1/0)+1", e("#DIV/0!")],
  ["sem-iserror", "errors", "ISERROR(B2*1)", b(true)],
  ["sem-bool-add", "booleans", "TRUE+1", n(2)],
  ["sem-bool-mul", "booleans", "TRUE*5", n(5)],
  ["sem-bool-cell", "booleans", "B3+1", n(2)],
  ["sem-sum-bool-literal", "booleans", "SUM(TRUE,1)", n(2)],
  ["sem-sum-bool-cell", "booleans", "SUM(B3,1)", n(1)],
  ["sem-concat-text", "concatenation", '"a"&"b"', s("ab")],
  ["sem-concat-num", "concatenation", 'A1&"x"', s("1x")],
  ["sem-concat-nums", "concatenation", "1&2", s("12")],
  ["sem-concat-bool", "concatenation", 'TRUE&""', s("TRUE")],
  ["sem-concat-float", "concatenation", '0.1+0.2&""', s("0.3")],
  ["sem-cmp-text", "comparison", '"a"<"b"', b(true)],
  ["sem-cmp-case", "comparison", '"A"="a"', b(true)],
  ["sem-cmp-num-text", "comparison", '1<"a"', b(true)],
  ["sem-cmp-text-num-eq", "comparison", '"1"=1', b(false)],
  ["sem-cmp-bool-num", "comparison", "TRUE>1", b(true)],
  ["sem-cmp-float", "comparison", "0.1+0.2=0.3", b(true)],
];

const CIRCULAR: SheetContent["sheets"][number] = {
  name: "Circ",
  cells: {
    A1: { formula: "A2+1" },
    A2: { formula: "A1+1" },
    B1: { formula: "B1" },
    C1: { formula: "A1+5" },
  },
};

const ARABIC: [string, string, Want][] = [
  ["ar-digits", "٣+٢", n(5)],
  ["ar-digits-range", "SUM(A1:A3)*٢", n(12)],
  ["ar-decimal", "١٫٥*٢", n(3)],
  ["ar-comma-sep", "SUM(1،2)", n(3)],
  ["ar-persian-digits", "۳+۲", n(5)],
  ["ar-sheet-name-kept", "'ورقة ١'!A1+١", n(43)],
  ["ar-string-kept", 'LEN("١٢٣")&"|"&"٣"', s("3|٣")],
];

/** The data tabs, with one formula a row in Sheet1's column Z. */
function content(formulas: string[], extra: SheetContent["sheets"] = []): SheetContent {
  const [first, ...rest] = structuredClone(DATA_TABS);
  if (first === undefined) throw new Error("no data");
  formulas.forEach((formula, index) => {
    first.cells[`Z${index + 1}`] = { formula };
  });
  return { sheets: [first, ...rest, ...extra] };
}

function same(got: Result | null, want: Want): boolean {
  if (got === null) return false;
  if (want.t === "n") {
    if (got.kind !== "number" && got.kind !== "date") return false;
    if (want.v === 0) return Math.abs(got.value) < 1e-12;
    return Math.abs(got.value - want.v) <= 1e-9 * Math.max(1, Math.abs(want.v));
  }
  if (want.t === "s") return got.kind === "text" && got.value === want.v;
  if (want.t === "b") return got.kind === "boolean" && got.value === want.v;
  return got.kind === "error" && got.code === want.v;
}

describe("the formula engine against the acceptance corpus", () => {
  it("has the corpus's 78 cases", () => {
    expect(TESTS).toHaveLength(78);
  });

  const engine = new FormulaEngine(content(TESTS.map(([, , formula]) => formula)), () => FIXED_DAY);
  it.each(TESTS.map((test, index) => [test[0], test[2], test[3], index] as const))(
    "%s: =%s",
    (_id, _formula, want, index) => {
      expect(engine.result(0, `Z${index + 1}`)).toSatisfy((got: Result | null) => same(got, want));
    },
  );

  it("shows TODAY() as a date", () => {
    const index = TESTS.findIndex(([id]) => id === "fn-today");
    expect(engine.result(0, `Z${index + 1}`)).toEqual({ kind: "date", value: SERIAL_TODAY });
  });

  it("finds circular references, and a formula that reads one says so, without looping", () => {
    const circular = new FormulaEngine(content([], [CIRCULAR]));
    const sheet = 4;
    for (const address of ["A1", "A2", "B1", "C1"]) {
      expect(circular.result(sheet, address)).toEqual({ kind: "error", code: "#CIRC!" });
    }
  });

  it.each(ARABIC.map((test, index) => [...test, index] as const))(
    "reads Arabic input: %s =%s",
    (_id, _formula, want, index) => {
      // As typed: the formula is read as spreadsheets write it on the way in (`understand`, W31).
      const arabic = new FormulaEngine(content(ARABIC.map(([, formula]) => normalize(formula))));
      expect(arabic.result(0, `Z${index + 1}`)).toSatisfy((got: Result | null) => same(got, want));
    },
  );

  it("calculates again what an edit reaches", () => {
    const start = content(TESTS.map(([, , formula]) => formula));
    const live = new FormulaEngine(start, () => FIXED_DAY);
    expect(live.result(0, "Z1")).toEqual({ kind: "number", value: 16 });
    const [first, ...rest] = start.sheets;
    if (first === undefined) throw new Error("no sheet");
    live.update({ sheets: [{ ...first, cells: { ...first.cells, A1: { value: 101 } } }, ...rest] });
    expect(live.result(0, "Z1")).toEqual({ kind: "number", value: 116 });
  });
});
