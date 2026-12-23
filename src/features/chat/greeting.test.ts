import { describe, expect, it } from "vitest";
import { MESSAGES, type MessageId } from "../../lib/i18n/messages";
import {
  clockZone,
  dayPartOf,
  FALLBACK_GREETING,
  greetingFor,
  namedGreeting,
  untilNextPart,
} from "./greeting";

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
    const seen = new Set([0, 0.4, 0.99].map((random) => greetingFor(at(8), undefined, random)));
    expect([...seen]).toEqual([
      "chat.newChat.morning.1",
      "chat.newChat.morning.2",
      "chat.newChat.morning.3",
    ]);
    for (const hour of [0, 4, 6, 9, 12, 15, 18, 20, 23]) {
      for (const random of [0, 0.5, 0.999]) {
        const id = greetingFor(at(hour), undefined, random);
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

describe("the student's clock, from the account's time zone", () => {
  // 17:00 UTC on 16 December: 20:00 in Amman (UTC+3), 12:00 in New York (UTC−5).
  const instant = new Date(Date.UTC(2026, 11, 16, 17, 0));

  it("reads the part of the day in the account's zone, whatever this device's is", () => {
    expect(dayPartOf(instant, "Asia/Amman")).toBe("evening");
    expect(dayPartOf(instant, "America/New_York")).toBe("midday");
    expect(dayPartOf(instant, "UTC")).toBe("lateAfternoon");
    expect(greetingFor(instant, "Asia/Amman", 0)).toBe("chat.newChat.evening.1");
  });

  it("uses a zone only where this browser can read it", () => {
    expect(clockZone("Asia/Amman")).toBe("Asia/Amman");
    expect(clockZone(null)).toBeUndefined();
    expect(clockZone(undefined)).toBeUndefined();
    expect(clockZone("")).toBeUndefined();
    expect(clockZone("Not/A_Zone")).toBeUndefined();
  });

  it("knows how long until the next part begins in the zone", () => {
    // 20:00 in Amman: the late night begins at 23:00, three hours on.
    expect(untilNextPart(instant, "Asia/Amman")).toBe(3 * 60 * 60 * 1000);
    expect(untilNextPart(new Date(Date.UTC(2026, 11, 16, 17, 0, 30)), "Asia/Amman")).toBe(
      3 * 60 * 60 * 1000 - 30_000,
    );
  });

  it("moves the edge with the clock when summer time begins or ends before it", () => {
    // New York, 23:30 on 7 March 2026: clocks skip from 02:00 to 03:00, so 04:00 comes 3.5 hours on.
    const spring = new Date(Date.UTC(2026, 2, 8, 4, 30));
    expect(dayPartOf(spring, "America/New_York")).toBe("lateNight");
    expect(untilNextPart(spring, "America/New_York")).toBe(3.5 * 60 * 60 * 1000);
    // 23:30 on 31 October 2026: clocks go back from 02:00 to 01:00, so 04:00 comes 5.5 hours on.
    const autumn = new Date(Date.UTC(2026, 10, 1, 3, 30));
    expect(dayPartOf(autumn, "America/New_York")).toBe("lateNight");
    expect(untilNextPart(autumn, "America/New_York")).toBe(5.5 * 60 * 60 * 1000);
  });

  it("keeps the standing line when the time cannot be read, in a zone too", () => {
    expect(greetingFor(new Date(Number.NaN), "Asia/Amman")).toBe(FALLBACK_GREETING);
    expect(untilNextPart(new Date(Number.NaN), "Asia/Amman")).toBeNull();
  });
});

describe("the student's name in the opening line", () => {
  it("names them only in a salutation, never in a question or a remark", () => {
    expect(namedGreeting("chat.newChat.sunrise.1")).toBe("chat.newChat.named.morning");
    expect(namedGreeting("chat.newChat.morning.1")).toBe("chat.newChat.named.morning");
    expect(namedGreeting("chat.newChat.midday.1")).toBe("chat.newChat.named.afternoon");
    expect(namedGreeting("chat.newChat.lateAfternoon.1")).toBe("chat.newChat.named.afternoon");
    expect(namedGreeting("chat.newChat.sunset.1")).toBe("chat.newChat.named.evening");
    expect(namedGreeting("chat.newChat.evening.1")).toBe("chat.newChat.named.evening");
    const unnamed: MessageId[] = [
      "chat.newChat.preSunrise.1",
      "chat.newChat.preSunrise.2",
      "chat.newChat.preSunrise.3",
      "chat.newChat.sunrise.2",
      "chat.newChat.sunrise.3",
      "chat.newChat.morning.2",
      "chat.newChat.morning.3",
      "chat.newChat.midday.2",
      "chat.newChat.midday.3",
      "chat.newChat.lateAfternoon.2",
      "chat.newChat.lateAfternoon.3",
      "chat.newChat.sunset.2",
      "chat.newChat.sunset.3",
      "chat.newChat.evening.2",
      "chat.newChat.evening.3",
      "chat.newChat.lateNight.1",
      "chat.newChat.lateNight.2",
      "chat.newChat.lateNight.3",
    ];
    for (const line of unnamed) expect(namedGreeting(line)).toBeNull();
    expect(namedGreeting(FALLBACK_GREETING)).toBeNull();
  });

  it("has every named line in both languages, each naming the student once", () => {
    const named: MessageId[] = [
      "chat.newChat.named.morning",
      "chat.newChat.named.afternoon",
      "chat.newChat.named.evening",
    ];
    for (const id of named) {
      for (const language of ["en", "ar"] as const) {
        expect(MESSAGES[language][id].match(/\{name\}/g)).toHaveLength(1);
      }
    }
  });
});
