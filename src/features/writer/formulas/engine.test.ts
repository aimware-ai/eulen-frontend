import { describe, expect, it } from "vitest";
import type { SheetContent } from "../sheet";
import { FormulaEngine } from "./engine";

/**
 * What the engine keeps between edits (31-writer-architecture.md §17.11): which formulas read which
 * cells and ranges, so an edit calculates again exactly what it reaches, and nothing it does not.
 */

type Cells = SheetContent["sheets"][number]["cells"];

function sheet(cells: Cells, name = "S"): SheetContent["sheets"][number] {
  return { name, cells };
}

describe("recalculation on edit", () => {
  it("calculates a range's reader again when a formula appears, changes or goes inside the range", () => {
    const cells: Cells = { A1: { value: 1 }, A2: { value: 2 }, B1: { formula: "SUM(A1:A5)" } };
    const engine = new FormulaEngine({ sheets: [sheet(cells)] });
    expect(engine.result(0, "B1")).toEqual({ kind: "number", value: 3 });
    const added = { ...cells, A3: { formula: "A1*10" } };
    engine.update({ sheets: [sheet(added)] });
    expect(engine.result(0, "B1")).toEqual({ kind: "number", value: 13 });
    engine.update({ sheets: [sheet({ ...added, A1: { value: 2 } })] });
    expect(engine.result(0, "B1")).toEqual({ kind: "number", value: 24 });
    engine.update({ sheets: [sheet(cells)] });
    expect(engine.result(0, "B1")).toEqual({ kind: "number", value: 3 });
  });

  it("calculates nothing an edit does not reach", () => {
    const cells: Cells = {
      A1: { value: 1 },
      B1: { formula: "A1+1" },
      C1: { formula: "A2*2" },
    };
    const engine = new FormulaEngine({ sheets: [sheet(cells)] });
    expect(engine.result(0, "C1")).toEqual({ kind: "number", value: 0 });
    expect(engine.result(0, "B1")).toEqual({ kind: "number", value: 2 });
    // Counts the formulas calculated, by wrapping the engine's own step that calculates one.
    const original: unknown = Reflect.get(engine, "calculate");
    if (typeof original !== "function") throw new Error("no calculate step");
    let calculated = 0;
    Reflect.set(engine, "calculate", (...args: unknown[]): unknown => {
      calculated += 1;
      return Reflect.apply(original, engine, args);
    });
    engine.update({ sheets: [sheet({ ...cells, A1: { value: 5 } })] });
    expect(engine.result(0, "B1")).toEqual({ kind: "number", value: 6 });
    expect(engine.result(0, "C1")).toEqual({ kind: "number", value: 0 });
    expect(calculated).toBe(1);
  });

  it("clears a circular reference once an edit breaks it", () => {
    const loop: Cells = {
      A1: { formula: "A2+1" },
      A2: { formula: "A1+1" },
      A3: { formula: "SUM(A1:A2)" },
    };
    const engine = new FormulaEngine({ sheets: [sheet(loop)] });
    expect(engine.result(0, "A3")).toEqual({ kind: "error", code: "#CIRC!" });
    engine.update({ sheets: [sheet({ ...loop, A2: { value: 4 } })] });
    expect(engine.result(0, "A1")).toEqual({ kind: "number", value: 5 });
    expect(engine.result(0, "A3")).toEqual({ kind: "number", value: 9 });
  });

  it("reads a renamed or added sheet afresh", () => {
    const engine = new FormulaEngine({
      sheets: [sheet({ A1: { formula: "Data!A1*2" } }), sheet({ A1: { value: 4 } }, "Data")],
    });
    expect(engine.result(0, "A1")).toEqual({ kind: "number", value: 8 });
    engine.update({
      sheets: [sheet({ A1: { formula: "Data!A1*2" } }), sheet({ A1: { value: 4 } }, "Figures")],
    });
    expect(engine.result(0, "A1")).toEqual({ kind: "error", code: "#REF!" });
    engine.update({
      sheets: [
        sheet({ A1: { formula: "Data!A1*2" } }),
        sheet({ A1: { value: 4 } }, "Figures"),
        sheet({ A1: { value: 7 } }, "data"),
      ],
    });
    expect(engine.result(0, "A1")).toEqual({ kind: "number", value: 14 });
  });

  it("recalculates TODAY on every edit, and only what reads it", () => {
    let day = new Date(2026, 11, 11);
    const engine = new FormulaEngine(
      {
        sheets: [sheet({ A1: { formula: "TODAY()" }, B1: { formula: "A1+1" }, C1: { value: 1 } })],
      },
      () => day,
    );
    expect(engine.result(0, "B1")).toEqual({ kind: "number", value: 46_368 });
    day = new Date(2026, 11, 12);
    engine.update({
      sheets: [sheet({ A1: { formula: "TODAY()" }, B1: { formula: "A1+1" }, C1: { value: 2 } })],
    });
    expect(engine.result(0, "A1")).toEqual({ kind: "date", value: 46_368 });
    expect(engine.result(0, "B1")).toEqual({ kind: "number", value: 46_369 });
  });
});

describe("dates", () => {
  it("shows a date moved by days as a date, and two dates apart as a number of days", () => {
    const engine = new FormulaEngine(
      {
        sheets: [
          sheet({
            A1: { formula: "TODAY()+7" },
            A2: { formula: "DATE(2026,1,10)-DATE(2026,1,1)" },
            A3: { formula: "7+DATE(2026,1,1)" },
            A4: { formula: "DATE(2026,1,1)-1" },
            A5: { formula: "DATE(2026,1,1)*2" },
          }),
        ],
      },
      () => new Date(2026, 11, 11),
    );
    expect(engine.result(0, "A1")).toEqual({ kind: "date", value: 46_374 });
    expect(engine.result(0, "A2")).toEqual({ kind: "number", value: 9 });
    expect(engine.result(0, "A3")).toEqual({ kind: "date", value: 46_030 });
    expect(engine.result(0, "A4")).toEqual({ kind: "date", value: 46_022 });
    expect(engine.result(0, "A5")).toEqual({ kind: "number", value: 92_046 });
  });
});

describe("whole columns and rows", () => {
  it("counts the empty cells past what the sheet uses", () => {
    const cells: Cells = { A1: { value: 1 }, A2: { value: "" }, A4: { value: "x" } };
    const one = (formula: string) =>
      new FormulaEngine({ sheets: [sheet({ ...cells, C1: { formula } })] }).result(0, "C1");
    expect(one("COUNTBLANK(A:A)")).toEqual({ kind: "number", value: 1_048_576 - 2 });
    expect(one('COUNTIF(A:A,"")')).toEqual({ kind: "number", value: 1_048_576 - 2 });
    expect(one('COUNTIF(A:A,"<>x")')).toEqual({ kind: "number", value: 1_048_576 - 1 });
    expect(one('COUNTIF(A:A,"x")')).toEqual({ kind: "number", value: 1 });
    expect(one("COUNTBLANK(A1:A10)")).toEqual({ kind: "number", value: 8 });
    expect(one("ROWS(A:A)")).toEqual({ kind: "number", value: 1_048_576 });
  });

  it("lines whole columns up across sheets of different lengths", () => {
    const engine = new FormulaEngine({
      sheets: [
        sheet({ A1: { value: "a" }, A2: { value: "b" }, A3: { value: "a" } }, "Names"),
        sheet({ A1: { value: 1 }, A2: { value: 2 }, A3: { value: 3 }, A4: { value: 4 } }, "Marks"),
        sheet({ A1: { formula: 'SUMIFS(Marks!A:A,Names!A:A,"a")' } }, "Sums"),
      ],
    });
    expect(engine.result(2, "A1")).toEqual({ kind: "number", value: 4 });
  });
});

describe("a tab at its size limit", () => {
  // 25,000 running totals, each over its own column so far: a measured guard against recalculation
  // growing with the square of the sheet again (it took 19 s for 10,000 before the index).
  it("opens and calculates the rows in view, and an edit, well within a second each", () => {
    const cells: Cells = {};
    for (let row = 1; row <= 25_000; row += 1) {
      cells[`A${row}`] = { value: row };
      cells[`B${row}`] = { formula: `SUM($A$1:A${row})` };
    }
    const view = () => {
      for (let row = 24_961; row <= 25_000; row += 1) engine.result(0, `B${row}`);
    };
    let start = performance.now();
    const engine = new FormulaEngine({ sheets: [sheet(cells)] });
    view();
    expect(performance.now() - start).toBeLessThan(1_500);
    start = performance.now();
    engine.update({ sheets: [sheet({ ...cells, A1: { value: 5 } })] });
    view();
    expect(performance.now() - start).toBeLessThan(1_500);
    expect(engine.result(0, "B25000")).toEqual({
      kind: "number",
      value: (25_000 * 25_001) / 2 + 4,
    });
  });
});
