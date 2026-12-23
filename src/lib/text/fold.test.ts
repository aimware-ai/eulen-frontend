import { describe, expect, it } from "vitest";
import { fold, matchesAll } from "./fold";

describe("fold", () => {
  it("folds the letter variants, marks and kashida a keyboard produces", () => {
    expect(fold("جـــامِعَة اليرموك")).toBe("جامعه اليرموك");
    expect(fold("إدارة أعمال")).toBe(fold("اداره اعمال"));
    expect(fold("Mechanical-Engineering")).toBe("mechanical engineering");
  });
});

describe("matchesAll", () => {
  it("matches every word in either name", () => {
    const names = ["Wave Mechanics", "ميكانيكا الموجات", "WAV 210"];
    expect(matchesAll("mech wav", names)).toBe(true);
    expect(matchesAll("الموجه", ["الموجة"])).toBe(true);
    expect(matchesAll("optics", names)).toBe(false);
    expect(matchesAll("  ", names)).toBe(true);
  });
});
