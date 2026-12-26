import { describe, expect, it } from "vitest";
import type { LegalWords } from "../components/legal/LegalText";
import { PRIVACY_POLICY_WORDS } from "./privacy-policy-words";
import { TERMS_WORDS } from "./terms-words";

const DOCUMENTS = [
  ["Privacy Policy", PRIVACY_POLICY_WORDS],
  ["Terms", TERMS_WORDS],
] as const;

/** Every sentence a document shows. */
const sentences = (words: LegalWords): string[] => [
  words.title,
  ...words.lead,
  words.version,
  words.governs,
  words.contents,
  words.law,
  words.section,
  ...words.sections.flatMap((section) => [
    section.title,
    ...section.clauses.flatMap((clause) => [
      clause.text,
      ...(clause.items ?? []),
      ...(clause.rows ?? []).flatMap((row) => [row.term, row.text]),
    ]),
    ...(section.law ?? []),
  ]),
];

const placeholders = (text: string) => (text.match(/\{[^}]*\}/g) ?? []).toSorted();

/** A document's outline: what each clause holds and refers to, and how many provisions are named. */
const outline = (words: LegalWords) =>
  words.sections.map((section) => ({
    id: section.id,
    clauses: section.clauses.map((clause) => ({
      items: clause.items?.length,
      rows: clause.rows?.length,
      refers: placeholders(clause.text),
    })),
    provisions: section.law?.length,
  }));

/** The numbers a provision names (a law's number and year, then its articles), in Latin digits. */
const figures = (provision: string) =>
  (
    provision.replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit))).match(/\d+/g) ?? []
  ).toSorted();

/** The figures of every provision, section by section. */
const provisions = (words: LegalWords) =>
  words.sections.map((section) => section.law?.map(figures));

describe.each(DOCUMENTS)("the %s", (_, words) => {
  it("says the same things in both languages, clause by clause", () => {
    expect(outline(words.ar)).toEqual(outline(words.en));
  });

  it("names the same laws, numbers and articles in both languages", () => {
    expect(provisions(words.ar)).toEqual(provisions(words.en));
  });

  it.each(["en", "ar"] as const)("gives every section its own address (%s)", (locale) => {
    const ids = words[locale].sections.map((section) => section.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(["en", "ar"] as const)("refers only to links and sections it has (%s)", (locale) => {
    const text = words[locale];
    const known = new Set([
      "{date}",
      "{number}",
      ...Object.keys(text.links).map((name) => `{${name}}`),
      ...text.sections.map((section) => `{#${section.id}}`),
    ]);
    expect(
      sentences(text)
        .flatMap(placeholders)
        .filter((name) => !known.has(name)),
    ).toEqual([]);
  });

  it("names no company in Arabic beyond Eulen and its maker", () => {
    const allowed = new Set(["Eulen", "Aimware", "Labs", "Idle", "Plus", "Pro", "Max"]);
    const latin = sentences(words.ar)
      .map((text) => text.replace(/\{[^}]*\}/g, ""))
      .flatMap((text) => text.match(/[A-Za-z]+/g) ?? []);
    expect(latin.filter((word) => !allowed.has(word))).toEqual([]);
  });

  it("writes each language in its own digits", () => {
    expect(sentences(words.ar).filter((text) => /[0-9]/.test(text))).toEqual([]);
    expect(sentences(words.en).filter((text) => /[٠-٩]/.test(text))).toEqual([]);
  });
});
