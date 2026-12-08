import type { IntlShape } from "react-intl";
import { formatFileSize, splitName } from "../../components/attachment";
import type { LibraryItem } from "./api";
import type { MessageId } from "./messages";

/**
 * How an item describes itself in one quiet line (26-library.md §4.1): what kind of thing it is, then
 * what the backend knows about it, then when it was added. Each part is a whole message or a formatted
 * value; the parts are a list, separated as a list, never one sentence assembled from fragments.
 */

/** First strong isolate and pop directional isolate, by code point: no invisible character in the source. */
const FSI = String.fromCodePoint(0x2068);
const PDI = String.fromCodePoint(0x2069);

/**
 * A value written by the student or a source (a title, a tag, a file's name) placed inside a sentence:
 * isolated (FSI … PDI), so it keeps its own direction and does not reorder the sentence around it
 * (CLAUDE.md §5), as the citation marker's words are.
 */
export function isolate(text: string): string {
  return `${FSI}${text}${PDI}`;
}

export function kindWords(kind: string): MessageId {
  switch (kind) {
    case "upload":
      return "library.kindLine.upload";
    case "pinned_passage":
      return "library.kindLine.passage";
    case "reference_import":
    case "bookmark":
      return "library.kindLine.reference";
    default:
      return "library.kindLine.other";
  }
}

/** The authors as the interface's list ("A, B and C"), and the year, as the backend has them. */
export function authorsLine(item: LibraryItem, intl: IntlShape): string | null {
  const reference = item.reference;
  if (reference === null) return null;
  const authors = reference.authors.length === 0 ? null : intl.formatList(reference.authors);
  if (authors !== null && reference.year !== null) {
    return intl.formatMessage({ id: "library.authorsYear" }, { authors, year: reference.year });
  }
  return authors ?? reference.year;
}

/** The date an item was added, in the interface's calendar and digits. */
export function addedDate(item: LibraryItem, intl: IntlShape): string | null {
  return item.created_at === null
    ? null
    : intl.formatDate(item.created_at, { dateStyle: "medium" });
}

/** A file's extension, as students name the type ("PDF"), when its title still carries one. */
function fileType(item: LibraryItem): string | null {
  const { extension } = splitName(item.title);
  return extension === "" ? null : extension.replace(/^\./, "").toUpperCase();
}

/** The parts of an item's detail line, in order; empty parts are left out. */
export function detailParts(item: LibraryItem, intl: IntlShape, { long = false } = {}): string[] {
  const parts: (string | null)[] = [intl.formatMessage({ id: kindWords(item.kind) })];
  switch (item.kind) {
    case "upload":
      parts.push(fileType(item));
      if (item.page_count !== null && item.page_count > 0) {
        parts.push(intl.formatMessage({ id: "library.pages" }, { count: item.page_count }));
      }
      if (item.bytes !== null && (long || item.page_count === null)) {
        parts.push(formatFileSize(item.bytes, intl));
      }
      break;
    case "pinned_passage":
      if (item.passage?.page !== null && item.passage?.page !== undefined) {
        parts.push(intl.formatMessage({ id: "library.page" }, { page: String(item.passage.page) }));
      }
      break;
    case "reference_import":
    case "bookmark":
      parts.push(authorsLine(item, intl) ?? item.reference?.venue ?? null);
      break;
  }
  const date = addedDate(item, intl);
  if (date !== null) {
    parts.push(long ? intl.formatMessage({ id: "library.added" }, { date }) : date);
  }
  return parts.filter((part): part is string => part !== null && part !== "");
}

/** The detail line as the interface writes a list of short facts. */
export function detailLine(
  item: LibraryItem,
  intl: IntlShape,
  options?: { long?: boolean },
): string {
  return detailParts(item, intl, options).join(" · ");
}

/** The title to show: the backend's, or "Untitled" where it gave none. */
export function titleOf(item: Pick<LibraryItem, "title">, intl: IntlShape): string {
  return item.title.trim() === "" ? intl.formatMessage({ id: "library.untitled" }) : item.title;
}
