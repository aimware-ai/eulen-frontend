import { describe, expect, it } from "vitest";
import { MESSAGES } from "../../../../src/lib/i18n/messages";
import { CARDS_MESSAGES } from "../../../../src/features/cards/messages";
import { COURSES_MESSAGES } from "../../../../src/features/courses/messages";
import { LIBRARY_MESSAGES } from "../../../../src/features/library/messages";
import { WRITER_MESSAGES } from "../../../../src/features/writer/messages";
import { counted, fill, number, RESEARCH_SOURCES } from "./words";
import { AR } from "./words-ar";
import { EN } from "./words-en";

const WORDS = { en: EN, ar: AR };

/** Every string in a language's words, with the path that leads to it. */
function strings(value: unknown, path = ""): Map<string, string> {
  if (typeof value === "string") return new Map([[path, value]]);
  const found = new Map<string, string>();
  if (typeof value !== "object" || value === null) return found;
  for (const [key, inner] of Object.entries(value))
    for (const [at, text] of strings(inner, `${path}/${key}`)) found.set(at, text);
  return found;
}

const places = (text: string) => [...text.matchAll(/\{\w*\}/g)].map(([place]) => place).toSorted();
/** Plural forms are each language's own, so they are compared by hand below. */
const shared = (words: Map<string, string>) =>
  new Map([...words].filter(([path]) => !path.startsWith("/memory/poked/")));

const en = shared(strings(WORDS.en));
const ar = shared(strings(WORDS.ar));

describe("Home's words", () => {
  it("say the same things in both languages", () => {
    expect([...ar.keys()]).toEqual([...en.keys()]);
  });

  it("have the same places for values, and the eyes in the same headlines", () => {
    // The hero opens differently in each: in Arabic the eyes stand in the reply, not in the question.
    const differing = [...en].filter(
      ([path, text]) =>
        !/^\/hero\/(?:night|day)\//.test(path) &&
        places(ar.get(path)!).join(" ") !== places(text).join(" "),
    );
    expect(differing).toEqual([]);
    const openings = [WORDS.en, WORDS.ar].flatMap(({ hero }) => [hero.night, hero.day]);
    expect(openings.map(({ first, second, reply }) => places(first + second + reply))).toEqual(
      openings.map(() => ["{}"]),
    );
  });

  it("point every question at a passage its page has, or at none", () => {
    for (const { show } of Object.values(WORDS)) {
      const marks = show.page.paragraphs.flat().flatMap((piece) => piece.mark ?? []);
      expect(show.asks.flatMap((ask) => ask.mark ?? []).toSorted()).toEqual(marks.toSorted());
      expect(show.asks.some((ask) => ask.mark === null)).toBe(true);
    }
  });

  it("cite the page once in each answer it gives, and never where it doesn't say", () => {
    for (const { show } of Object.values(WORDS))
      for (const { answer, mark } of show.asks)
        expect(answer.split(" [1]")).toHaveLength(mark === null ? 1 : 2);
  });

  it("cite each of the research's sources once, in order", () => {
    for (const { research } of Object.values(WORDS))
      expect(research.report.join(" ").match(/\[\d+\]/g)).toEqual(
        RESEARCH_SOURCES.map((_, index) => `[${index + 1}]`),
      );
  });

  it("find one of the Library's items by its title, another by its tag, and nothing else", () => {
    for (const { library } of Object.values(WORDS)) {
      const has = (text: string) => text.toLowerCase().includes(library.search);
      expect(library.items.filter(({ title }) => has(title))).toHaveLength(1);
      expect(library.items.filter(({ tags }) => tags.some(has))).toHaveLength(1);
      // Each course has something in it on a small screen too.
      expect(
        new Set(library.items.filter(({ extra }) => extra !== true).map(({ course }) => course)),
      ).toEqual(new Set(library.courses.keys()));
    }
  });

  it("have only members who can write ask in the group, and give the visitor something to ask", () => {
    for (const { groups } of Object.values(WORDS)) {
      const asking = groups.threads.flatMap(({ by, turns }) => [
        by,
        ...turns.map((turn) => turn.by),
      ]);
      for (const by of [...asking, groups.cards.by]) {
        expect(groups.members[by]).toHaveProperty("name");
        expect(groups.members[by]?.role).not.toBe("reader");
      }
      expect(groups.members.filter(({ name }) => name === undefined)).toEqual([
        { role: "contributor" },
      ]);
      expect(groups.threads.every(({ next }) => next.length > 0)).toBe(true);
    }
  });

  it("call the app's parts what the app calls them", () => {
    expect(MESSAGES.en).toMatchObject(WORDS.en.show.app);
    expect(MESSAGES.ar).toMatchObject(WORDS.ar.show.app);
    expect(MESSAGES.en).toMatchObject(WORDS.en.think.app);
    expect(MESSAGES.ar).toMatchObject(WORDS.ar.think.app);
    expect(MESSAGES.en).toMatchObject(WORDS.en.research.app);
    expect(MESSAGES.ar).toMatchObject(WORDS.ar.research.app);
    expect(MESSAGES.en).toMatchObject(WORDS.en.council.app);
    expect(MESSAGES.ar).toMatchObject(WORDS.ar.council.app);
    for (const locale of ["en", "ar"] as const)
      expect({
        ...MESSAGES[locale],
        ...LIBRARY_MESSAGES[locale],
        ...COURSES_MESSAGES[locale],
      }).toMatchObject(WORDS[locale].library.app);
    for (const locale of ["en", "ar"] as const)
      expect({ ...MESSAGES[locale], ...CARDS_MESSAGES[locale] }).toMatchObject(
        WORDS[locale].groups.app,
      );
    expect(WRITER_MESSAGES.en).toMatchObject(WORDS.en.draft.app);
    expect(WRITER_MESSAGES.ar).toMatchObject(WORDS.ar.draft.app);
  });

  it("have one right answer to each question, and one yes, the last", () => {
    for (const { quiz, no } of Object.values(WORDS)) {
      for (const question of quiz.questions)
        expect(question.choices.filter((choice) => choice.right === true)).toHaveLength(1);
      expect(no.items.map((item) => item.yes === true)).toEqual(
        no.items.map((_, index) => index === no.items.length - 1),
      );
    }
  });
});

describe("messages", () => {
  it("take values, and leave a place no value is given for", () => {
    expect(fill("{a} of {b}", { a: 1 })).toBe("1 of {b}");
  });

  it("count by the language's own rules, in its own digits", () => {
    const { poked: english } = WORDS.en.memory;
    const { poked: arabic } = WORDS.ar.memory;
    expect(counted("en", english, 1)).toBe("You poked me in the eye. Once.");
    expect(counted("en", english, 4)).toBe("You poked me in the eye 4 times.");
    expect(counted("ar", arabic, 1)).toBe("نكزتني بعيني. مرة وحدة.");
    expect(counted("ar", arabic, 2)).toBe("نكزتني بعيني مرتين.");
    expect(counted("ar", arabic, 3)).toBe("نكزتني بعيني ٣ مرات.");
    expect(counted("ar", arabic, 11)).toBe("نكزتني بعيني ١١ مرة.");
    expect(counted("ar", arabic, 100)).toBe("نكزتني بعيني ١٠٠ مرة.");
    expect(number("ar", 1270)).toBe("١٢٧٠");
  });
});
