import { describe, expect, it } from "vitest";
import { MESSAGES } from "../../lib/i18n/messages";
import { dayPartOf, FALLBACK_GREETING, greetingFor, untilNextPart } from "./greeting";

const at = (hours: number, minutes = 0, seconds = 0) =>
  new Date(2026, 11, 16, hours, minutes, seconds);

describe("the new chat's opening line", () => {
  it("names the part of the day at each band's edges", () => {
    expect(dayPartOf(at(3, 59))).toBe("lateNight");
    expect(dayPartOf(at(4, 0))).toBe("preSunrise");
    expect(dayPartOf(at(5, 29))).toBe("preSunrise");
    expect(dayPartOf(at(5, 30))).toBe("sunrise");
    expect(dayPartOf(at(7, 0))).toBe("morning");
    // "Good afternoon" is one of midday's lines: it never shows before noon.
    expect(dayPartOf(at(11, 59))).toBe("morning");
    expect(dayPartOf(at(12, 0))).toBe("midday");
    expect(dayPartOf(at(14, 30))).toBe("lateAfternoon");
    expect(dayPartOf(at(17, 30))).toBe("sunset");
    expect(dayPartOf(at(19, 0))).toBe("evening");
    expect(dayPartOf(at(22, 59))).toBe("evening");
    expect(dayPartOf(at(23, 0))).toBe("lateNight");
    expect(dayPartOf(at(0, 0))).toBe("lateNight");
  });

  it("chooses among the part's own lines, every one written in both languages", () => {
    const seen = new Set([0, 0.4, 0.99].map((random) => greetingFor(at(8), random)));
    expect([...seen]).toEqual([
      "chat.newChat.morning.1",
      "chat.newChat.morning.2",
      "chat.newChat.morning.3",
    ]);
    for (const hour of [0, 4, 6, 9, 12, 15, 18, 20, 23]) {
      for (const random of [0, 0.5, 0.999]) {
        const id = greetingFor(at(hour), random);
        expect(MESSAGES.en[id]).toBeTruthy();
        expect(MESSAGES.ar[id]).toBeTruthy();
      }
    }
  });

  it("keeps the standing line when the time cannot be read", () => {
    expect(greetingFor(new Date(Number.NaN))).toBe(FALLBACK_GREETING);
    expect(untilNextPart(new Date(Number.NaN))).toBeNull();
  });

  it("knows how long until the next part begins, across midnight too", () => {
    expect(untilNextPart(at(6, 59, 30))).toBe(30_000);
    expect(untilNextPart(at(23, 0))).toBe(5 * 60 * 60 * 1000);
  });

  it("finds the next part on the local clock, not by a count of minutes", () => {
    // Whatever the zone's clock does between them, the edge is the calendar's own 04:00 the next day.
    const late = at(23, 30);
    const wait = untilNextPart(late)!;
    const edge = new Date(late.getTime() + wait);
    expect([edge.getDate(), edge.getHours(), edge.getMinutes()]).toEqual([17, 4, 0]);
  });
});
