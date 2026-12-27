import { describe, expect, it } from "vitest";
import { type BlockWords, PARTS, type PrivacyWords } from "../components/privacy/Privacy";
import { PRIVACY_WORDS } from "./privacy-words";

/** Every sentence a language's page shows, with where it is, so a failure names it. */
function sentences(words: PrivacyWords): { where: string; text: string }[] {
  const all: { where: string; text: string }[] = [
    {
      where: "heading",
      text: `${words.heading.before}${words.heading.marked}${words.heading.after}`,
    },
    ...words.lead.map((text) => ({ where: "lead", text })),
    { where: "updated", text: words.updated },
    { where: "short.heading", text: words.short.heading },
    { where: "full.heading", text: words.full.heading },
    { where: "full.contents", text: words.full.contents },
    { where: "full.law", text: words.full.law },
    { where: "texts.heading", text: words.texts.heading },
    { where: "texts.text", text: words.texts.text },
    ...words.texts.links.map((link) => ({ where: "texts.links", text: link.label })),
  ];
  for (const answer of words.short.answers) {
    all.push({ where: `short.${answer.part}`, text: answer.title });
    all.push({ where: `short.${answer.part}`, text: answer.text });
  }
  for (const part of words.full.parts) {
    all.push({ where: part.id, text: part.title });
    for (const provision of part.law) all.push({ where: `${part.id}.law`, text: provision });
    for (const block of part.blocks) {
      if (block.kind === "text" || block.kind === "heading") {
        all.push({ where: part.id, text: block.text });
      } else if (block.kind === "list") {
        for (const item of block.items) all.push({ where: part.id, text: item });
      } else {
        for (const row of block.rows) {
          all.push({ where: part.id, text: row.term });
          all.push({ where: part.id, text: row.text });
        }
      }
    }
  }
  return all;
}

/** A block's shape: its kind, and how many items or rows it holds. */
function shape(block: BlockWords): string {
  if (block.kind === "list") return `list:${block.items.length}`;
  if (block.kind === "terms") return `terms:${block.rows.length}`;
  return block.kind;
}

/** A page's outline: each part's blocks by shape, and how many provisions it names. */
function outline(words: PrivacyWords) {
  return words.full.parts.map((part) => ({
    id: part.id,
    blocks: part.blocks.map(shape),
    provisions: part.law.length,
  }));
}

/** The laws the page lists, as a language's page names them. */
function laws(words: PrivacyWords) {
  return (
    words.full.parts
      .find((part) => part.id === "laws")
      ?.blocks.flatMap((block) => (block.kind === "terms" ? block.rows : [])) ?? []
  );
}

describe("Privacy and security's words", () => {
  it.each(["en", "ar"] as const)("has every part, in the page's order (%s)", (locale) => {
    expect(PRIVACY_WORDS[locale].full.parts.map((part) => part.id)).toEqual([...PARTS]);
  });

  it("says the same things in both languages, part by part and block by block", () => {
    const { en, ar } = PRIVACY_WORDS;
    expect(outline(ar)).toEqual(outline(en));
    expect(ar.lead.length).toBe(en.lead.length);
    expect(ar.texts.links.length).toBe(en.texts.links.length);
  });

  it("gives the same six answers in short, each opening onto a part of the page", () => {
    const { en, ar } = PRIVACY_WORDS;
    const parts = en.short.answers.map((answer) => answer.part);
    expect(parts).toEqual([
      "keep",
      "memory",
      "export-and-delete",
      "institution",
      "paying",
      "rights",
    ]);
    expect(ar.short.answers.map((answer) => answer.part)).toEqual(parts);
  });

  it.each(["en", "ar"] as const)(
    "uses only the placeholders the page sets, and the date once (%s)",
    (locale) => {
      const words = PRIVACY_WORDS[locale];
      const unknown = sentences(words).filter(({ where, text }) => {
        const allowed = where === "updated" ? "{date}" : "{email}";
        return (text.match(/\{[^}]*\}/g) ?? []).some((placeholder) => placeholder !== allowed);
      });
      expect(unknown).toEqual([]);
      expect(words.updated.split("{date}").length).toBe(2);
    },
  );

  it("names no company in Arabic beyond Eulen and its maker", () => {
    // Latin words in the Arabic page: the product, its maker, two file formats and the placeholders.
    const allowed = new Set(["Eulen", "Aimware", "Labs", "Word", "PDF", "email", "date"]);
    const others = sentences(PRIVACY_WORDS.ar).filter(({ text }) =>
      (text.match(/[A-Za-z]+/g) ?? []).some((word) => !allowed.has(word)),
    );
    expect(others).toEqual([]);
  });

  it("writes Arabic with Arabic-Indic digits, and English with Latin ones", () => {
    expect(sentences(PRIVACY_WORDS.ar).filter(({ text }) => /[0-9]/.test(text))).toEqual([]);
    expect(sentences(PRIVACY_WORDS.en).filter(({ text }) => /[٠-٩]/.test(text))).toEqual([]);
  });

  it("gives each law its official Arabic title on the English page, and no second title in Arabic", () => {
    const english = laws(PRIVACY_WORDS.en);
    const arabic = laws(PRIVACY_WORDS.ar);
    expect(english.length).toBeGreaterThan(0);
    expect(arabic.filter((law) => law.original !== undefined)).toEqual([]);
    // The English page's Arabic title is the Arabic page's own name for the same law.
    expect(english.map((law) => law.original)).toEqual(arabic.map((law) => law.term));
  });
});
