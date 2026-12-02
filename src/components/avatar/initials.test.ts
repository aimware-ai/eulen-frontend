import { describe, expect, it } from "vitest";
import { initialsOf } from "./initials";

const ZWNJ = "‌";

describe("initialsOf", () => {
  it("takes the first letters of the first and last words, capitalized", () => {
    expect(initialsOf("Lina Farah", "en")).toBe("LF");
    expect(initialsOf("lina maria farah", "en")).toBe("LF");
    expect(initialsOf("  Rami  ", "en")).toBe("R");
  });

  it("skips Arabic's definite article and keeps the two letters apart", () => {
    expect(initialsOf("نورة الخليل", "ar")).toBe(`ن${ZWNJ}خ`);
    expect(initialsOf("سامي حداد", "ar")).toBe(`س${ZWNJ}ح`);
    expect(initialsOf("رامي", "ar")).toBe("ر");
    // The article alone is a word of its own, not an article to skip.
    expect(initialsOf("ال", "ar")).toBe("ا");
  });

  it("keeps whole graphemes and ignores words with no letter", () => {
    expect(initialsOf("Élodie – Brun", "en")).toBe("ÉB");
    expect(initialsOf("👩🏽‍🔬 Lab", "en")).toBe("👩🏽‍🔬L");
    expect(initialsOf("", "en")).toBe("");
    expect(initialsOf("— —", "en")).toBe("");
  });

  it("capitalizes in the reader's locale", () => {
    expect(initialsOf("irmak işık", "tr")).toBe("İİ");
  });

  it("does not join a Latin and an Arabic letter with a non-joiner", () => {
    expect(initialsOf("Lina حداد", "en")).toBe("Lح");
  });
});
