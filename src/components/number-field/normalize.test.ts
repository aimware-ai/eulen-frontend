import { describe, expect, it } from "vitest";
import { LOCALES } from "../../lib/i18n/locales";
import { normalizeNumberText, readNumberText, separatorsFor } from "./normalize";

const EN = separatorsFor(LOCALES.en.intlLocale);
const AR = separatorsFor(LOCALES.ar.intlLocale);

describe("separatorsFor", () => {
  it("reads each interface locale's decimal mark and thousands separator", () => {
    expect(EN).toEqual({ decimal: ".", group: "," });
    expect(AR).toEqual({ decimal: "٫", group: "٬" });
  });
});

describe("normalizeNumberText", () => {
  it("puts every comma and point in the locale's form, Western or Arabic", () => {
    expect(normalizeNumberText("1,234.5", 7, AR, 2)).toEqual({ text: "1٬234٫5", caret: 7 });
    expect(normalizeNumberText("١٬٢٣٤٫٥", 7, EN, 2)).toEqual({ text: "١,٢٣٤.٥", caret: 7 });
    expect(normalizeNumberText("12،5", 4, AR, 0)).toEqual({ text: "12٬5", caret: 4 });
    expect(normalizeNumberText("１２，３４５．６", 8, EN, 1)).toEqual({
      text: "１２,３４５.６",
      caret: 8,
    });
  });

  it("leaves text already in the locale's form as it is", () => {
    expect(normalizeNumberText("1,234.5", 3, EN, 1)).toEqual({ text: "1,234.5", caret: 3 });
    expect(normalizeNumberText("-٥", 2, AR, 0)).toEqual({ text: "-٥", caret: 2 });
  });

  it("removes the spaces a pasted number carries, and moves the caret with the text", () => {
    expect(normalizeNumberText(" 1 234 ", 7, EN, 0)).toEqual({ text: "1234", caret: 4 });
    expect(normalizeNumberText("1 234", 2, EN, 0)).toEqual({ text: "1234", caret: 1 });
    expect(normalizeNumberText("1 234", 5, AR, 0)).toEqual({ text: "1234", caret: 4 });
  });

  it("refuses a second decimal mark, in either form", () => {
    expect(normalizeNumberText("1.2.3", 5, EN, 2)).toBeNull();
    expect(normalizeNumberText("1.2٫3", 5, AR, 2)).toBeNull();
  });

  it("refuses any decimal mark in a field for whole numbers", () => {
    expect(normalizeNumberText("12.5", 4, EN, 0)).toBeNull();
    expect(normalizeNumberText("١٢٫٥", 4, AR, 0)).toBeNull();
    expect(normalizeNumberText("12", 2, EN, 0)).toEqual({ text: "12", caret: 2 });
  });

  it("refuses more digits after the mark than the field keeps, rather than round them away", () => {
    expect(normalizeNumberText("6.5", 3, EN, 1)).toEqual({ text: "6.5", caret: 3 });
    expect(normalizeNumberText("6.25", 4, EN, 1)).toBeNull();
    expect(normalizeNumberText("٦٫٢٥", 4, AR, 1)).toBeNull();
    expect(normalizeNumberText("6.25", 4, EN, 2)).toEqual({ text: "6.25", caret: 4 });
  });
});

describe("readNumberText", () => {
  it("reads the number in either digit system, in the locale's separators", () => {
    expect(readNumberText("1,234.5", EN)).toBe(1234.5);
    expect(readNumberText("١٬٢٣٤٫٥", AR)).toBe(1234.5);
    expect(readNumberText("1٬234٫5", AR)).toBe(1234.5);
    expect(readNumberText("۱۲", AR)).toBe(12);
    expect(readNumberText("１２", EN)).toBe(12);
  });

  it("reads every minus, and the direction marks Arabic formatting adds", () => {
    expect(readNumberText("؜-٥", AR)).toBe(-5);
    expect(readNumberText("−5", EN)).toBe(-5);
  });

  it("reads nothing from empty text or a sign alone", () => {
    expect(readNumberText("", EN)).toBeNull();
    expect(readNumberText("-", EN)).toBeNull();
  });
});
