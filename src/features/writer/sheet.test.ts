import { describe, expect, it } from "vitest";
import { compareContent, compareUnits, compose, hunks } from "./diff";
import {
  foldName,
  MOST_SHEET_CHANGES,
  SHEET_KIND as SHEET,
  sheetProblem as problemOf,
} from "./sheet";
import {
  addressOf,
  addTab,
  alignmentOf,
  clearing,
  columnLetters,
  columnNumber,
  deleteTab,
  editingText,
  emptySheet,
  extent,
  freshTabName,
  fromTsv,
  insertTab,
  pasteAt,
  pointOf,
  rangeAddress,
  rangeSize,
  rangeTsv,
  renameTab,
  SHEET_KIND,
  SHEET_LIMITS,
  type SheetCell,
  type SheetContent,
  sheetProblem,
  shownText,
  tabNameProblem,
  toTsv,
  understand,
  writeCells,
} from "./sheet";

const marks: SheetContent = {
  sheets: [
    {
      name: "Marks",
      cells: {
        A1: { value: "Name" },
        B1: { value: "Score" },
        A2: { value: "سارة" },
        B2: { value: 91.5 },
        B3: { formula: "SUM(B2:B2)" },
        C1: { value: true },
      },
    },
    { name: "Notes", cells: { A1: { value: "Check B3" } } },
  ],
};

describe("addresses", () => {
  it("spell columns in letters and back", () => {
    for (const [number, letters] of [
      [1, "A"],
      [26, "Z"],
      [27, "AA"],
      [52, "AZ"],
      [703, "AAA"],
      [SHEET_LIMITS.columns, "XFD"],
    ] as const) {
      expect(columnLetters(number)).toBe(letters);
      expect(columnNumber(letters)).toBe(number);
    }
  });

  it("read an A1 address, and refuse what names no cell", () => {
    expect(pointOf("B4")).toEqual({ column: 2, row: 4 });
    expect(addressOf({ column: 28, row: 10 })).toBe("AB10");
    expect(pointOf("XFD1048576")).toEqual({ column: 16_384, row: 1_048_576 });
    for (const bad of ["XFE1", "A1048577", "A0", "a1", "1A", "", "B04"])
      expect(pointOf(bad)).toBeNull();
  });

  it("name a range by its corners, in any order", () => {
    const range = { anchor: { column: 4, row: 9 }, focus: { column: 2, row: 2 } };
    expect(rangeAddress(range)).toBe("B2:D9");
    expect(rangeSize(range)).toBe(24);
    expect(rangeAddress({ anchor: { column: 1, row: 1 }, focus: { column: 1, row: 1 } })).toBe(
      "A1",
    );
  });

  it("find a tab's used extent", () => {
    expect(extent(marks.sheets[0] ?? { name: "", cells: {} })).toEqual({ rows: 3, columns: 3 });
    expect(extent({ name: "Empty", cells: {} })).toEqual({ rows: 0, columns: 0 });
  });
});

describe("understanding what was typed", () => {
  it("reads formulas, numbers in either digit system, booleans and text", () => {
    expect(understand("=SUM(A1:A3)")).toEqual({ formula: "SUM(A1:A3)" });
    expect(understand("42")).toEqual({ value: 42 });
    expect(understand(" -3.5 ")).toEqual({ value: -3.5 });
    expect(understand("1,234.5")).toEqual({ value: 1234.5 });
    expect(understand("2e3")).toEqual({ value: 2000 });
    expect(understand("٤٢")).toEqual({ value: 42 });
    expect(understand("٣٫٥")).toEqual({ value: 3.5 });
    expect(understand("١٬٢٣٤٫٥")).toEqual({ value: 1234.5 });
    expect(understand("۱۲")).toEqual({ value: 12 });
    expect(understand("true")).toEqual({ value: true });
    expect(understand("FALSE")).toEqual({ value: false });
    expect(understand("مرحبا")).toEqual({ value: "مرحبا" });
    expect(understand("1,2")).toEqual({ value: "1,2" });
    expect(understand("=")).toEqual({ value: "=" });
  });

  it("keeps the rest as text after a leading apostrophe, and clears on nothing", () => {
    expect(understand("'42")).toEqual({ value: "42" });
    expect(understand("'=A1")).toEqual({ value: "=A1" });
    expect(understand("'")).toBeNull();
    expect(understand("")).toBeNull();
  });

  it("writes each cell so that typing it again gives the same cell", () => {
    const cells: SheetCell[] = [
      { value: "Name" },
      { value: "42" },
      { value: "TRUE" },
      { value: "=not a formula" },
      { value: "'quoted" },
      { value: " 5" },
      { value: 42 },
      { value: -0.25 },
      { value: true },
      { value: false },
      { formula: "A1*2" },
      { value: "سارة" },
    ];
    for (const cell of cells) expect(understand(editingText(cell))).toEqual(cell);
    expect(editingText(undefined)).toBe("");
    expect(editingText({ value: "42" })).toBe("'42");
  });

  it("shows a formula as written and aligns numbers and booleans to the end", () => {
    expect(shownText({ formula: "A1*2" })).toBe("=A1*2");
    expect(shownText({ value: 3.5 })).toBe("3.5");
    expect(shownText({ value: false })).toBe("FALSE");
    expect(alignmentOf({ value: 1 })).toBe("end");
    expect(alignmentOf({ value: true })).toBe("end");
    expect(alignmentOf({ value: "1" })).toBe("start");
    expect(alignmentOf({ formula: "A1" })).toBe("start");
    expect(alignmentOf(undefined)).toBe("start");
  });
});

describe("tab-separated text", () => {
  it("quotes a field holding a tab, a line break or a quote, and reads it back", () => {
    const rows = [
      ["plain", "with\ttab", 'say "hi"'],
      ["two\nlines", "", "سطر"],
    ];
    const text = toTsv(rows);
    expect(text).toBe('plain\t"with\ttab"\t"say ""hi"""\n"two\nlines"\t\tسطر');
    expect(fromTsv(text)).toEqual(rows);
  });

  it("reads what other spreadsheets copy: Windows line breaks and a final one", () => {
    expect(fromTsv("a\tb\r\nc\td\r\n")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
    expect(fromTsv("")).toEqual([]);
  });

  it("copies a range as each cell is written", () => {
    const tab = marks.sheets[0] ?? { name: "", cells: {} };
    const range = { anchor: { column: 1, row: 1 }, focus: { column: 2, row: 3 } };
    expect(rangeTsv(tab, range)).toBe("Name\tScore\nسارة\t91.5\n\t=SUM(B2:B2)");
  });

  it("pastes from a cell, each field understood as typed, and refuses past the grid", () => {
    const pasted = pasteAt({ column: 2, row: 2 }, "1\t'2\n=A1\t\n");
    expect(pasted?.range).toEqual({ anchor: { column: 2, row: 2 }, focus: { column: 3, row: 3 } });
    expect([...(pasted?.changes ?? [])]).toEqual([
      ["B2", { value: 1 }],
      ["C2", { value: "2" }],
      ["B3", { formula: "A1" }],
      ["C3", null],
    ]);
    expect(pasteAt({ column: SHEET_LIMITS.columns, row: 1 }, "a\tb")).toBeNull();
    expect(pasteAt({ column: 1, row: SHEET_LIMITS.rows }, "a\nb")).toBeNull();
    expect(pasteAt({ column: 1, row: 1 }, "")).toBeNull();
  });
});

describe("edits", () => {
  it("writes and clears cells of one tab only", () => {
    const next = writeCells(
      marks,
      0,
      new Map<string, SheetCell | null>([
        ["A1", null],
        ["D4", { value: 7 }],
      ]),
    );
    expect(next.sheets[0]?.cells["A1"]).toBeUndefined();
    expect(next.sheets[0]?.cells["D4"]).toEqual({ value: 7 });
    expect(next.sheets[1]).toBe(marks.sheets[1]);
    expect(marks.sheets[0]?.cells["A1"]).toEqual({ value: "Name" });
    expect(writeCells(marks, 0, new Map())).toBe(marks);
  });

  it("clears the filled cells inside a range", () => {
    const tab = marks.sheets[0] ?? { name: "", cells: {} };
    const range = { anchor: { column: 2, row: 1 }, focus: { column: 3, row: 2 } };
    expect([...clearing(tab, range).keys()].toSorted()).toEqual(["B1", "B2", "C1"]);
  });

  it("adds, renames, deletes and puts back tabs, keeping at least one", () => {
    const added = addTab(marks, "Sheet 3");
    expect(added.sheets.map((tab) => tab.name)).toEqual(["Marks", "Notes", "Sheet 3"]);
    expect(renameTab(added, 1, "Ideas").sheets[1]?.name).toBe("Ideas");
    const deleted = deleteTab(added, 0);
    expect(deleted.sheets.map((tab) => tab.name)).toEqual(["Notes", "Sheet 3"]);
    const back = insertTab(deleted, 0, marks.sheets[0] ?? { name: "", cells: {} });
    expect(back.sheets.map((tab) => tab.name)).toEqual(["Marks", "Notes", "Sheet 3"]);
    expect(insertTab(deleted, 9, { name: "End", cells: {} }).sheets.at(-1)?.name).toBe("End");
    const one = emptySheet("Sheet 1");
    expect(deleteTab(one, 0)).toBe(one);
  });

  it("names a new tab with the first free number, ignoring case", () => {
    const content = {
      sheets: [
        { name: "sheet 2", cells: {} },
        { name: "Other", cells: {} },
      ],
    };
    expect(freshTabName(content, (n) => `Sheet ${n}`)).toBe("Sheet 3");
    expect(freshTabName(emptySheet("Sheet 1"), (n) => `ورقة ${n}`)).toBe("ورقة 2");
  });
});

describe("tab names", () => {
  it("accepts what the backend accepts", () => {
    for (const name of ["Marks", "ورقة ١", "A".repeat(31), "Q&A (2026)", "😀".repeat(31), "a\tb"]) {
      expect({ name, problem: tabNameProblem(name) }).toEqual({ name, problem: null });
    }
  });

  it("refuses blank, padded, long, forbidden and reserved names", () => {
    for (const name of [
      "",
      "  ",
      " Marks",
      "Marks ",
      "A".repeat(32),
      "a[b",
      "a]b",
      "a:b",
      "a*b",
      "a?b",
      "a/b",
      "a\\b",
      "'Marks",
      "Marks'",
      "History",
      "HISTORY",
    ]) {
      expect({ name, problem: tabNameProblem(name) }).toEqual({ name, problem: "invalid" });
    }
  });

  it("refuses the characters XML cannot carry, as the backend's xml_safe does", () => {
    for (const code of [0x00, 0x01, 0x08, 0x0b, 0x0c, 0x0e, 0x1f, 0xfffe, 0xffff]) {
      expect(tabNameProblem(`a${String.fromCodePoint(code)}b`)).toBe("invalid");
    }
    // A lone surrogate, high or low; a pair (an emoji) is one character and is carried.
    expect(tabNameProblem("a\uD83Db")).toBe("invalid");
    expect(tabNameProblem("a\uDE00b")).toBe("invalid");
    expect(tabNameProblem("a😀b")).toBeNull();
    for (const code of [0x09, 0x0a, 0x0d, 0x20, 0xd7ff, 0xe000, 0xfffd, 0x10ffff]) {
      expect(tabNameProblem(`a${String.fromCodePoint(code)}b`)).toBeNull();
    }
  });
});

describe("what the backend would refuse", () => {
  it("finds nothing in a spreadsheet it stores", () => {
    expect(sheetProblem(marks)).toBeNull();
  });

  it("names the tab and the cell of each problem", () => {
    const tabs = {
      sheets: Array.from({ length: 51 }, (_, index) => ({ name: `T${index}`, cells: {} })),
    };
    expect(sheetProblem(tabs)).toEqual({ kind: "tooManyTabs", count: 51 });
    expect(sheetProblem({ sheets: [{ name: "a/b", cells: {} }] })).toEqual({
      kind: "tabNameInvalid",
      position: 1,
      name: "a/b",
    });
    expect(
      sheetProblem({
        sheets: [
          { name: "One", cells: {} },
          { name: "one", cells: {} },
        ],
      }),
    ).toEqual({ kind: "tabNameTaken", position: 2, name: "one" });
    expect(
      sheetProblem({ sheets: [{ name: "One", cells: { C2: { value: "x".repeat(32_768) } } }] }),
    ).toEqual({ kind: "cellTooLong", name: "One", where: "C2" });
    expect(
      sheetProblem({ sheets: [{ name: "One", cells: { A1: { formula: "1+".repeat(501) } } }] }),
    ).toEqual({ kind: "formulaTooLong", name: "One", where: "A1" });
    const many = Object.fromEntries(
      Array.from({ length: 50_001 }, (_, index) => [`A${index + 1}`, { value: index }]),
    );
    expect(sheetProblem({ sheets: [{ name: "Big", cells: many }] })).toEqual({
      kind: "tooManyCells",
      position: 1,
      name: "Big",
    });
    expect(
      sheetProblem({
        sheets: [
          {
            name: "Wide",
            cells: Object.fromEntries(
              Array.from({ length: 100 }, (_, index) => [`XFD${index + 1}`, { value: 1 }]),
            ),
          },
        ],
      }),
    ).toEqual({ kind: "sheetTooWide", name: "Wide" });
  });
});

describe("comparing and composing", () => {
  it("lists each tab's name, then its cells in reading order", () => {
    expect(
      SHEET_KIND.units(marks).map((unit) => (unit.type === "tab" ? unit.name : unit.address)),
    ).toEqual(["Marks", "A1", "B1", "C1", "A2", "B2", "B3", "Notes", "A1"]);
  });

  it("compares by value: key order and 5 against 5.0 are the same", () => {
    const reordered: SheetContent = {
      sheets: [{ name: "T", cells: { B1: { formula: null, value: 5 }, A1: { value: "x" } } }],
    };
    expect(
      SHEET_KIND.same(reordered, {
        sheets: [{ name: "T", cells: { A1: { value: "x" }, B1: { value: 5.0 } } }],
      }),
    ).toBe(true);
    expect(
      SHEET_KIND.same(reordered, { sheets: [{ name: "T", cells: { A1: { value: "x" } } }] }),
    ).toBe(false);
    expect(SHEET_KIND.same(marks, SHEET_KIND.fromUnits(SHEET_KIND.units(marks)))).toBe(true);
  });

  it("composes a partial acceptance into content the backend stores", () => {
    const suggestion: SheetContent = {
      sheets: [
        {
          name: "Marks",
          cells: {
            A1: { value: "Student" },
            B1: { value: "Score" },
            A2: { value: "سارة" },
            B2: { value: 93 },
            B3: { formula: "SUM(B2:B2)" },
            C1: { value: true },
          },
        },
        {
          name: "Summary",
          cells: { A1: { value: "Mean" }, B1: { formula: "AVERAGE(Marks!B2:B2)" } },
        },
      ],
    };
    const stretches = compareUnits(
      SHEET_KIND.units(marks),
      SHEET_KIND.units(suggestion),
      SHEET_KIND.key,
    );
    const count = hunks(stretches).length;
    expect(count).toBeGreaterThan(1);
    for (let taken = 0; taken < 2 ** count; taken += 1) {
      const chosen = new Set(
        Array.from({ length: count }, (_, index) => index).filter((index) => (taken >> index) & 1),
      );
      const content = SHEET_KIND.fromUnits(compose(stretches, chosen));
      expect(sheetProblem(content)).toBeNull();
      expect(SHEET_KIND.parse(content)).not.toBeNull();
      // Every unit is one of the two versions'.
      const allowed = new Set(
        [...SHEET_KIND.units(marks), ...SHEET_KIND.units(suggestion)].map(SHEET_KIND.key),
      );
      for (const unit of SHEET_KIND.units(content))
        expect(allowed.has(SHEET_KIND.key(unit))).toBe(true);
    }
    expect(SHEET_KIND.same(SHEET_KIND.fromUnits(compose(stretches, new Set())), marks)).toBe(true);
    const all = new Set(Array.from({ length: count }, (_, index) => index));
    expect(SHEET_KIND.same(SHEET_KIND.fromUnits(compose(stretches, all)), suggestion)).toBe(true);
  });

  it("leaves out a cell whose tab is not among the units", () => {
    expect(
      SHEET_KIND.fromUnits([
        { type: "cell", tab: "Gone", address: "A1", cell: { value: 1 } },
        { type: "tab", name: "Kept" },
        { type: "cell", tab: "Kept", address: "B2", cell: { value: 2 } },
        { type: "tab", name: "Kept" },
      ]),
    ).toEqual({ sheets: [{ name: "Kept", cells: { B2: { value: 2 } } }] });
  });
});

/** A two-column table: each row's label in A, `values` down B. */
const table = (values: readonly (string | number)[]) => ({
  sheets: [
    {
      name: "Data",
      cells: Object.fromEntries(
        values.flatMap((value, index) => [
          [`A${index + 1}`, { value: `Row ${index + 1}` }],
          [`B${index + 1}`, { value }],
        ]),
      ),
    },
  ],
});

describe("a spreadsheet's changes, as a student reads them", () => {
  it("makes a column edited down a table one change, and composes either side to a version", () => {
    const before = table([1, 2, 3, 4]);
    const after = table([10, 20, 30, 40]);
    // Cell by cell, each row's B is a change of its own, between unchanged As.
    expect(hunks(compareUnits(SHEET.units(before), SHEET.units(after), SHEET.key))).toHaveLength(4);
    const stretches = compareContent(SHEET, before, after);
    expect(hunks(stretches)).toHaveLength(1);
    expect(SHEET.fromUnits(compose(stretches, new Set([0])))).toEqual(after);
    expect(SHEET.fromUnits(compose(stretches, new Set()))).toEqual(before);
  });

  it("keeps changes in distant rows apart, each to accept or reject", () => {
    const before = table([1, 2, 3, 4, 5]);
    const after = table([10, 2, 3, 4, 50]);
    const stretches = compareContent(SHEET, before, after);
    expect(hunks(stretches)).toHaveLength(2);
    expect(stretches.flatMap((each) => (each.kind === "change" ? [each.index] : []))).toEqual([
      0, 1,
    ]);
    const firstOnly = SHEET.fromUnits(compose(stretches, new Set([0])));
    expect(firstOnly).toEqual(table([10, 2, 3, 4, 5]));
  });

  it("never joins changes on two sheets", () => {
    const before = {
      sheets: [
        { name: "One", cells: { A1: { value: 1 } } },
        { name: "Two", cells: { A1: { value: 1 } } },
      ],
    };
    const after = {
      sheets: [
        { name: "One", cells: { A1: { value: 2 } } },
        { name: "Two", cells: { A1: { value: 2 } } },
      ],
    };
    expect(hunks(compareContent(SHEET, before, after))).toHaveLength(2);
  });
});

describe("what the backend would refuse in a sheet, found before sending", () => {
  it("compares sheet names as case-folded, as the backend does", () => {
    expect(foldName("Straße")).toBe(foldName("STRASSE"));
    expect(
      problemOf({
        sheets: [
          { name: "Straße", cells: {} },
          { name: "STRASSE", cells: {} },
        ],
      }),
    ).toEqual({ kind: "tabNameTaken", position: 2, name: "STRASSE" });
  });

  it("names a cell holding a character a spreadsheet file cannot carry", () => {
    expect(problemOf({ sheets: [{ name: "Data", cells: { C4: { value: "a\u000bb" } } }] })).toEqual(
      { kind: "cellUnsaveable", name: "Data", where: "C4" },
    );
    expect(
      problemOf({ sheets: [{ name: "Data", cells: { C4: { formula: "SUM(A1)\u0001" } } }] }),
    ).toEqual({ kind: "cellUnsaveable", name: "Data", where: "C4" });
    expect(
      problemOf({ sheets: [{ name: "Data", cells: { C4: { value: "a\tb\nc" } } }] }),
    ).toBeNull();
  });
});

describe("a scattered edit, compared", () => {
  it("shows at most a bounded number of changes, each still the student's to take or leave", () => {
    // Every other row changed: 250 separate edits.
    const before = table(Array.from({ length: 500 }, (_, index) => index));
    const after = table(
      Array.from({ length: 500 }, (_, index) => (index % 2 === 0 ? -(index + 1) : index)),
    );
    const stretches = compareContent(SHEET, before, after);
    expect(hunks(stretches)).toHaveLength(MOST_SHEET_CHANGES);
    const every = new Set(Array.from({ length: MOST_SHEET_CHANGES }, (_, index) => index));
    expect(SHEET.fromUnits(compose(stretches, every))).toEqual(after);
    expect(SHEET.fromUnits(compose(stretches, new Set()))).toEqual(before);
    // Taking only the first change: its row from the suggestion, every other from the document.
    const first = SHEET.fromUnits(compose(stretches, new Set([0])));
    expect(first.sheets[0]?.cells["B1"]).toEqual({ value: -1 });
    expect(first.sheets[0]?.cells["B499"]).toEqual({ value: 498 });
  });
});
