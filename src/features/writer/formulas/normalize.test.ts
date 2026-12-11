import { describe, expect, it } from "vitest";
import { normalize } from "./normalize";

describe("a formula typed in Arabic", () => {
  it("reads Arabic-Indic and Eastern Arabic-Indic digits, the decimal mark and the comma", () => {
    expect(normalize("٣+٢")).toBe("3+2");
    expect(normalize("۳+۲")).toBe("3+2");
    expect(normalize("١٫٥*٢")).toBe("1.5*2");
    expect(normalize("SUM(١،٢)")).toBe("SUM(1,2)");
    expect(normalize("SUM(١؛٢)")).toBe("SUM(1,2)");
    expect(normalize("A١+B٢٠")).toBe("A1+B20");
  });

  it("keeps text and sheet names as written, quoted or bare", () => {
    expect(normalize('LEN("١٢٣")&"٣"')).toBe('LEN("١٢٣")&"٣"');
    expect(normalize('"say ""١"""&١')).toBe('"say ""١"""&1');
    expect(normalize("'ورقة ١'!A١+١")).toBe("'ورقة ١'!A1+1");
    expect(normalize("'it''s ١'!A1")).toBe("'it''s ١'!A1");
    expect(normalize("ورقة١!A١*٢")).toBe("ورقة١!A1*2");
  });

  it("leaves a formula without Arabic characters, or with an unclosed quote, as it is", () => {
    expect(normalize("SUM(A1:B3)*2")).toBe("SUM(A1:B3)*2");
    expect(normalize('"open ١')).toBe('"open ١');
  });
});
