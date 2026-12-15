import { describe, expect, it } from "vitest";
import type { SheetContent } from "../sheet";
import { FormulaEngine, type Result } from "./engine";

/**
 * Excel's meaning where the corpus does not reach (31-writer-architecture.md §17.11): the cases an
 * independent review found, each with the result Excel gives, so none comes back.
 */

type Cells = SheetContent["sheets"][number]["cells"];

function one(formula: string, cells: Cells = {}): Result | null {
  return new FormulaEngine({
    sheets: [{ name: "S", cells: { ...cells, Z1: { formula } } }],
  }).result(0, "Z1");
}

const number = (value: number) => ({ kind: "number", value });
const failure = (code: string) => ({ kind: "error", code });

describe("cycles are only cycles", () => {
  it("totals a running-total column, whatever order its cells are reached in", () => {
    const engine = new FormulaEngine({
      sheets: [
        {
          name: "S",
          cells: {
            A1: { value: 1 },
            A2: { value: 2 },
            B1: { formula: "A1" },
            B2: { formula: "B1+A2" },
            C1: { formula: "SUM(B1:B2)" },
            D1: { formula: "MAX(B1:B2)" },
            E1: { formula: "SUM(F1:G1)" },
            F1: { formula: "1" },
            G1: { formula: "F1" },
          },
        },
      ],
    });
    expect(engine.result(0, "C1")).toEqual(number(4));
    expect(engine.result(0, "D1")).toEqual(number(3));
    expect(engine.result(0, "E1")).toEqual(number(2));
  });
});

describe("nothing a formula does escapes the engine", () => {
  it("refuses text past a cell's limit before building it", () => {
    expect(one('SUBSTITUTE(REPT("a",32767),"a",REPT("b",32767))')).toEqual(failure("#VALUE!"));
    expect(one('LEN(SUBSTITUTE(REPT("a",100),"a","bb"))')).toEqual(number(200));
    const cells: Cells = {};
    for (let row = 1; row <= 40; row += 1) cells[`A${row}`] = { value: "x".repeat(1_000) };
    expect(one('TEXTJOIN(",",TRUE,A1:A40)', cells)).toEqual(failure("#VALUE!"));
  });

  it("takes the statistics of long lists without spreading them into one call", () => {
    const cells: Cells = {};
    for (let row = 1; row <= 25_000; row += 1) cells[`A${row}`] = { value: row };
    const wide = Array.from({ length: 8 }, () => "A:A").join(",");
    expect(one(`MAX(${wide})`, cells)).toEqual(number(25_000));
    expect(one(`MIN(${wide})`, cells)).toEqual(number(1));
    expect(one(`MEDIAN(${wide})`, cells)).toEqual(number(12_500.5));
    expect(one(`GCD(${wide})`, cells)).toEqual(number(1));
    expect(one(`MODE(${wide})`, cells)).toEqual(number(1));
  });

  it("matches wildcards in time proportional to the text and the pattern", () => {
    const cells: Cells = {};
    for (let row = 1; row <= 200; row += 1) cells[`A${row}`] = { value: "a".repeat(300) };
    const start = performance.now();
    expect(one(`COUNTIF(A1:A200,"${"*a".repeat(40)}*b")`, cells)).toEqual(number(0));
    expect(performance.now() - start).toBeLessThan(2_000);
    expect(one('COUNTIF(A1:A2,"a*a")', { A1: { value: "aXa" }, A2: { value: "ab" } })).toEqual(
      number(1),
    );
    expect(one('COUNTIF(A1:A2,"~*?")', { A1: { value: "*x" }, A2: { value: "ax" } })).toEqual(
      number(1),
    );
  });
});

/** The alphabet is `ab*?~`: an escaped `*` or `?` is matched as itself, a letter as itself. */
function literal(value: string): string {
  return value === "*" || value === "?" ? `\\${value}` : value;
}

/**
 * A regular expression built here, in the test only, is the reference: random patterns of `*`, `?`,
 * `~` and two letters over random texts must give the same COUNTIF and SEARCH as it.
 */
function reference(pattern: string, anchored: boolean): RegExp {
  let source = "";
  for (let index = 0; index < pattern.length; index += 1) {
    const character = pattern.charAt(index);
    if (character === "~" && index + 1 < pattern.length) {
      index += 1;
      source += literal(pattern.charAt(index));
    } else if (character === "*") source += "[\\s\\S]*";
    else if (character === "?") source += "[\\s\\S]";
    else source += character;
  }
  return new RegExp(anchored ? `^(?:${source})$` : source, "i");
}

describe("wildcards against a reference", () => {
  it("agrees with it on 2,000 random patterns", () => {
    let seed = 7;
    const random = (size: number) => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return Math.floor((seed / 2_147_483_648) * size);
    };
    const pick = (alphabet: string, length: number) =>
      Array.from({ length }, () => alphabet.charAt(random(alphabet.length))).join("");
    for (let attempt = 0; attempt < 2_000; attempt += 1) {
      const subject = pick("abAB", random(9));
      const pattern = pick("ab*?~", 1 + random(6)).replace(/~$/, "");
      const counted = one(`COUNTIF(A1,"${pattern}")`, { A1: { value: subject } });
      // The cell holds text, the empty text included: `*` counts any text, as in Excel.
      const expected = reference(pattern, true).test(subject) ? 1 : 0;
      expect(counted, `COUNTIF("${subject}","${pattern}")`).toEqual(number(expected));
      if (subject === "") continue;
      const searched = one(`SEARCH("${pattern}","${subject}")`);
      const found = reference(pattern, false).exec(subject);
      expect(searched, `SEARCH("${pattern}","${subject}")`).toEqual(
        found === null ? failure("#VALUE!") : number(found.index + 1),
      );
    }
  });
});

describe("ranges side by side", () => {
  const values: Cells = { A1: { value: 1 }, A2: { value: 2 }, A3: { value: 3 } };

  it("lines ranges up by position, read past what the sheet uses", () => {
    expect(one('COUNTIFS(A1:A3,">0",A4:A6,"")', values)).toEqual(number(3));
    expect(one("SUMPRODUCT(A1:A3,A4:A6)", values)).toEqual(number(0));
    expect(one('SUMIFS(A1:A3,A1:A3,">0",A4:A6,"")', values)).toEqual(number(6));
    expect(one("SUMPRODUCT(A1:A3,{1;1;1})", values)).toEqual(number(6));
  });

  it("refuses …IFS ranges of different shapes, and gives SUMIF's sum range the criteria's shape", () => {
    expect(one('SUMIFS(A1:A2,A1:A3,">0")', values)).toEqual(failure("#VALUE!"));
    const cells: Cells = { ...values, C1: { value: 10 }, C2: { value: 20 }, C3: { value: 30 } };
    expect(one('SUMIF(A1:A3,">1",C1)', cells)).toEqual(number(50));
    expect(one("CORREL(A1:A3,A1:A2)", values)).toEqual(failure("#N/A"));
  });
});

describe("functions as Excel defines them", () => {
  it("rounds numbers written in exponent form", () => {
    expect(one("ROUND(0.0000001,2)")).toEqual(number(0));
    expect(one("TRUNC(1E-7,3)")).toEqual(number(0));
    expect(one("ROUND(1E+21,2)")).toEqual(number(1e21));
    expect(one("ROUND(0.000000123456,9)")).toEqual(number(1.23e-7));
    expect(one("ROUNDUP(1E-7,3)")).toEqual(number(0.001));
  });

  it("gives Excel's errors where a statistic has no answer", () => {
    expect(one("MODE(1,2,3)")).toEqual(failure("#N/A"));
    expect(one("MODE(1,2,2,3,3)")).toEqual(number(2));
    expect(one("RANK(7,{1,2})")).toEqual(failure("#N/A"));
    expect(one("RANK(2,{1,2,2,3})")).toEqual(number(2));
    expect(one("RANK(2,{1,2,2,3},1)")).toEqual(number(2));
    expect(one("LARGE({1,2},5)")).toEqual(failure("#NUM!"));
    expect(one("SMALL({1,2},0)")).toEqual(failure("#NUM!"));
    expect(one("LARGE({3,1,2},1)")).toEqual(number(3));
    expect(one("MEDIAN(B1:B3)")).toEqual(failure("#NUM!"));
    expect(one("GCD(-1,2)")).toEqual(failure("#NUM!"));
    expect(one("GCD(12,18)")).toEqual(number(6));
    expect(one("LCM(4,6)")).toEqual(number(12));
    expect(one("STDEVP(2,4,4,4,5,5,7,9)")).toEqual(number(2));
    expect(one("VAR(1)")).toEqual(failure("#DIV/0!"));
  });

  it("reads wildcards in SEARCH, and not in FIND", () => {
    expect(one('SEARCH("b?","abc")')).toEqual(number(2));
    expect(one('SEARCH("*c","abc")')).toEqual(number(1));
    expect(one('SEARCH("C","abc")')).toEqual(number(3));
    expect(one('SEARCH("~?","a?b")')).toEqual(number(2));
    expect(one('SEARCH("a","banana",3)')).toEqual(number(4));
    expect(one('FIND("b?","abc")')).toEqual(failure("#VALUE!"));
  });

  it("counts the weekday for every return type Excel has", () => {
    // Serial 1, 1 January 1900, is a Sunday.
    expect(one("WEEKDAY(1,11)")).toEqual(number(7));
    expect(one("WEEKDAY(1,17)")).toEqual(number(1));
    expect(one("WEEKDAY(2,12)")).toEqual(number(7));
    expect(one("WEEKDAY(1,4)")).toEqual(failure("#NUM!"));
  });

  it("keeps dates within Excel's, and its 29 February 1900", () => {
    expect(one("DATE(9999,12,32)")).toEqual(failure("#NUM!"));
    expect(one("DATE(9999,12,31)")).toEqual({ kind: "date", value: 2_958_465 });
    expect(one("DATE(1900,2,29)")).toEqual({ kind: "date", value: 60 });
    expect(one("DATE(1900,3,0)")).toEqual({ kind: "date", value: 60 });
    expect(one("DATE(1900,3,1)")).toEqual({ kind: "date", value: 61 });
  });

  it("reads a number criterion as its text, and a space before a call's parenthesis as nothing", () => {
    const cells: Cells = { A1: { value: "5" }, A2: { value: 5 } };
    expect(one("COUNTIF(A1:A2,5)", cells)).toEqual(one('COUNTIF(A1:A2,"5")', cells));
    expect(one("SUM (1,2)")).toEqual(number(3));
  });

  it("keeps an intersection after a reference, and Excel's bounds on GCD and ROUND", () => {
    const cells: Cells = { A1: { value: 1 }, A2: { value: 2 } };
    expect(one("SUM(A1:A2 (A2))", cells)).toEqual(number(2));
    expect(one("GCD(2^60,6)")).toEqual(failure("#NUM!"));
    expect(one("ROUND(1.5,400)")).toEqual(number(1.5));
  });

  it("trims spaces only", () => {
    // "a b" and the tab: the tab is kept, the spaces around it go.
    expect(one('LEN(TRIM("  a  b\t "))')).toEqual(number(4));
    expect(one('TRIM("  a  b ")')).toEqual({ kind: "text", value: "a b" });
  });
});

describe("a sheet of shares of a total", () => {
  // Each row reads the whole column: the column is read once for every row, not once a row.
  it("calculates 8,000 rows and their total, and an edit, well within a second each", () => {
    const cells: Cells = {};
    for (let row = 1; row <= 8_000; row += 1) {
      cells[`A${row}`] = { value: 1 };
      cells[`B${row}`] = { formula: `A${row}/SUM(A:A)` };
    }
    cells["C1"] = { formula: "SUM(B:B)" };
    let start = performance.now();
    const engine = new FormulaEngine({ sheets: [{ name: "S", cells }] });
    // A sum of 8,000 shares is 1 to Excel's 15 digits, as floating point makes it there too.
    const total = () => {
      const result = engine.result(0, "C1");
      return result?.kind === "number" ? result.value : Number.NaN;
    };
    expect(total()).toBeCloseTo(1, 10);
    expect(performance.now() - start).toBeLessThan(1_500);
    start = performance.now();
    engine.update({ sheets: [{ name: "S", cells: { ...cells, A1: { value: 8_001 } } }] });
    expect(engine.result(0, "B1")).toEqual(number(8_001 / 16_000));
    expect(total()).toBeCloseTo(1, 10);
    expect(performance.now() - start).toBeLessThan(1_500);
  });
});

describe("a sheet whose work grows with the square of its rows", () => {
  // Each row counts its own value in the whole column: the rows in view are calculated; a total of
  // every row is past one request's budget, and is shown as written, quickly (W37).
  it("calculates the rows in view, and shows a total past the budget as written, within a second", () => {
    const cells: Cells = {};
    for (let row = 1; row <= 8_000; row += 1) {
      cells[`A${row}`] = { value: row % 10 };
      cells[`B${row}`] = { formula: `COUNTIF(A:A,A${row})` };
    }
    cells["C1"] = { formula: "SUM(B:B)" };
    const engine = new FormulaEngine({ sheets: [{ name: "S", cells }] });
    let start = performance.now();
    for (let row = 1; row <= 40; row += 1) expect(engine.result(0, `B${row}`)).toEqual(number(800));
    expect(performance.now() - start).toBeLessThan(1_500);
    start = performance.now();
    expect(engine.result(0, "C1")).toEqual({ kind: "unsupported" });
    expect(performance.now() - start).toBeLessThan(3_000);
  });
});
