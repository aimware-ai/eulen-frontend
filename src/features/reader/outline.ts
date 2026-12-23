/** One entry of a file's own table of contents, with its page where it leads to one. */
export interface OutlineEntry {
  title: string;
  page: number | null;
  children: OutlineEntry[];
}

/** An entry with the pages its section takes up, both ends included. */
export interface Section extends Omit<OutlineEntry, "children"> {
  last: number | null;
  children: Section[];
}

/** Where the first of these entries that leads to a page starts. */
function firstPage(entries: readonly OutlineEntry[]): number | null {
  for (const entry of entries) {
    const page = entry.page ?? firstPage(entry.children);
    if (page !== null) return page;
  }
  return null;
}

/**
 * The pages each section takes up: from its own page to the one before the next section beside or above
 * it starts, and to the file's end for the last. A contents list states only where a section starts, so
 * the page two sections share is given to the later one; a section never takes fewer than its own page.
 */
export function withPages(entries: readonly OutlineEntry[], end: number): Section[] {
  return entries.map((entry, index) => {
    const next = firstPage(entries.slice(index + 1));
    const until = next === null ? end : next - 1;
    return {
      title: entry.title,
      page: entry.page,
      last: entry.page === null ? null : Math.max(entry.page, until),
      children: withPages(entry.children, until),
    };
  });
}
