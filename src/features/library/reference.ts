import type { PersonName, ReferenceFields } from "./api";

/**
 * A reference's details as a form holds them (26-library.md §4.3): every field is text, and people are
 * one to a line. What the backend accepts stays its own to decide; the form checks only what a student
 * can put right before sending.
 */

export const REFERENCE_KINDS = [
  "article",
  "book",
  "chapter",
  "conference",
  "thesis",
  "report",
  "dataset",
  "webpage",
  "misc",
] as const;
export type ReferenceKind = (typeof REFERENCE_KINDS)[number];

export type ReferenceLine =
  | "title"
  | "published_on"
  | "venue"
  | "volume"
  | "issue"
  | "pages"
  | "publisher"
  | "place"
  | "edition"
  | "doi"
  | "url"
  | "accessed_on";

export type ReferenceForm = Record<ReferenceLine | "authors" | "editors", string> & {
  kind: ReferenceKind;
};

/** The fields behind "More details": what most references leave empty. */
export const MORE: readonly (ReferenceLine | "editors")[] = [
  "volume",
  "issue",
  "pages",
  "publisher",
  "place",
  "edition",
  "editors",
  "accessed_on",
];

/** One person as a line: "Haddad, Lina", or an organisation's name as it is. */
export function nameLine(name: PersonName): string {
  if (name.literal !== "") return name.literal;
  return [name.family, name.given].filter((part) => part !== "").join(", ");
}

/**
 * The people a box of lines names. A line left as it was keeps the name it came from, so an
 * organisation with a comma in its name is not split in two by an edit to something else.
 */
export function namesOf(lines: string, before: readonly PersonName[]): PersonName[] {
  const known = new Map(before.map((name) => [nameLine(name), name]));
  return lines
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .map((line) => {
      const same = known.get(line);
      if (same !== undefined) return same;
      const comma = line.search(/[,،]/);
      return comma <= 0
        ? { given: "", family: "", literal: line }
        : {
            given: line.slice(comma + 1).trim(),
            family: line.slice(0, comma).trim(),
            literal: "",
          };
    });
}

function people(names: readonly PersonName[] | undefined): string {
  return (names ?? []).map(nameLine).join("\n");
}

export function formOf(fields: Partial<ReferenceFields>): ReferenceForm {
  return {
    title: fields.title ?? "",
    kind: REFERENCE_KINDS.find((kind) => kind === fields.kind) ?? "misc",
    authors: people(fields.authors),
    editors: people(fields.editors),
    published_on: fields.published_on ?? "",
    venue: fields.venue ?? "",
    volume: fields.volume ?? "",
    issue: fields.issue ?? "",
    pages: fields.pages ?? "",
    publisher: fields.publisher ?? "",
    place: fields.place ?? "",
    edition: fields.edition ?? "",
    doi: fields.doi ?? "",
    url: fields.url ?? "",
    accessed_on: fields.accessed_on ?? "",
  };
}

/** What the student can put right before it is sent. */
export function problemsOf(form: ReferenceForm): ReadonlySet<ReferenceLine> {
  const found = new Set<ReferenceLine>();
  if (form.title.trim() === "") found.add("title");
  if (form.published_on.trim() !== "" && !isDate(form.published_on.trim())) {
    found.add("published_on");
  }
  if (form.accessed_on.trim() !== "" && !isDay(form.accessed_on.trim())) found.add("accessed_on");
  if (form.doi.trim() !== "" && !/10\.\d{4,9}\/\S+$/.test(form.doi.trim())) found.add("doi");
  if (form.url.trim() !== "" && !isAddress(form.url.trim())) found.add("url");
  return found;
}

function isDate(text: string): boolean {
  return /^\d{4}$/.test(text) || /^\d{4}-(0[1-9]|1[0-2])$/.test(text) || isDay(text);
}

/** Whether `text` is a day that exists, written `2024-05-17`. */
function isDay(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const day = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(text);
}

function isAddress(text: string): boolean {
  return /^https?:\/\//i.test(text) && URL.canParse(text);
}

/** A field's words, or null for an empty one. */
function stated(text: string): string | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : trimmed;
}

/** The form as the backend takes it. `before` keeps what the form does not show. */
export function fieldsOf(form: ReferenceForm, before: Partial<ReferenceFields>): ReferenceFields {
  return {
    title: form.title.trim(),
    kind: form.kind,
    authors: namesOf(form.authors, before.authors ?? []),
    editors: namesOf(form.editors, before.editors ?? []),
    published_on: stated(form.published_on),
    venue: stated(form.venue),
    volume: stated(form.volume),
    issue: stated(form.issue),
    pages: stated(form.pages),
    publisher: stated(form.publisher),
    place: stated(form.place),
    edition: stated(form.edition),
    doi: stated(form.doi),
    url: stated(form.url),
    accessed_on: stated(form.accessed_on),
    abstract: before.abstract ?? null,
  };
}
