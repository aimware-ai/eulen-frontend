import { describe, expect, it } from "vitest";
import { NIGHT_SCRIPT, phaseOf, timeText } from "./visit";

/** Runs the page's own script at `hour`; says whether it marked the element it stands in as the night's. */
function marksNight(hour: number): boolean {
  const section: { dataset: { night?: string } } = { dataset: {} };
  const Clock = class {
    getHours() {
      return hour;
    }
  };
  // oxlint-disable-next-line typescript/no-implied-eval -- runs the page's own inline script, as the browser does.
  new Function("document", "Date", NIGHT_SCRIPT)(
    { currentScript: { parentElement: section } },
    Clock,
  );
  return section.dataset.night === "";
}

describe("the hour", () => {
  it("is night from nine to five, dawn until nine, and day between", () => {
    const phases = Array.from({ length: 24 }, (_, hour) => phaseOf(hour));
    expect(phases.slice(0, 5)).toEqual(Array(5).fill("night"));
    expect(phases.slice(5, 9)).toEqual(Array(4).fill("dawn"));
    expect(phases.slice(9, 21)).toEqual(Array(12).fill("day"));
    expect(phases.slice(21)).toEqual(Array(3).fill("night"));
  });

  it("is night for the script that runs before the page is drawn whenever it is for the page", () => {
    const hours = Array.from({ length: 24 }, (_, hour) => hour);
    expect(hours.filter(marksNight)).toEqual(hours.filter((hour) => phaseOf(hour) === "night"));
  });

  it("is said as each language says it", () => {
    const small = new Date(2026, 0, 2, 2, 14);
    expect(timeText("en", small)).toBe("2:14 am");
    expect(timeText("ar", small)).toBe("٢:١٤ ص");
  });
});
