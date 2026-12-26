import { describe, expect, it } from "vitest";
import { counted, fill, number, WORDS } from "./words";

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
    expect(counted("ar", arabic, 1)).toBe("نكزتني في عيني. مرة واحدة.");
    expect(counted("ar", arabic, 2)).toBe("نكزتني في عيني مرتين.");
    expect(counted("ar", arabic, 3)).toBe("نكزتني في عيني ٣ مرات.");
    expect(counted("ar", arabic, 11)).toBe("نكزتني في عيني ١١ مرة.");
    expect(counted("ar", arabic, 100)).toBe("نكزتني في عيني ١٠٠ مرة.");
    expect(number("ar", 1270)).toBe("١٢٧٠");
  });
});
