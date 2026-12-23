import { describe, expect, it } from "vitest";
import { type OutlineEntry, withPages } from "./outline";

const entry = (title: string, page: number | null, children: OutlineEntry[] = []) => ({
  title,
  page,
  children,
});

/** Each section's title and pages, in reading order. */
function ranges(entries: ReturnType<typeof withPages>): [string, number | null, number | null][] {
  return entries.flatMap((each) => [
    [each.title, each.page, each.last] satisfies [string, number | null, number | null],
    ...ranges(each.children),
  ]);
}

describe("the pages a file's sections take up", () => {
  it("runs each section to the page before the next one, and the last to the file's end", () => {
    expect(ranges(withPages([entry("One", 1), entry("Two", 5), entry("Three", 9)], 12))).toEqual([
      ["One", 1, 4],
      ["Two", 5, 8],
      ["Three", 9, 12],
    ]);
  });

  it("ends a chapter's last part where the chapter ends, not at the file's end", () => {
    const outline = [
      entry("One", 1, [entry("1.1", 1), entry("1.2", 3)]),
      entry("Two", 5, [entry("2.1", 6)]),
    ];
    expect(ranges(withPages(outline, 10))).toEqual([
      ["One", 1, 4],
      ["1.1", 1, 2],
      ["1.2", 3, 4],
      ["Two", 5, 10],
      ["2.1", 6, 10],
    ]);
  });

  it("gives a section at least its own page when the next one starts on it, or before it", () => {
    expect(ranges(withPages([entry("A", 3), entry("B", 3), entry("C", 2)], 4))).toEqual([
      ["A", 3, 3],
      ["B", 3, 3],
      ["C", 2, 4],
    ]);
  });

  it("reads past an entry that leads nowhere to the first page under or after it", () => {
    const outline = [entry("A", 1), entry("Part", null, [entry("B", 4)]), entry("C", 6)];
    expect(ranges(withPages(outline, 8))).toEqual([
      ["A", 1, 3],
      ["Part", null, null],
      ["B", 4, 5],
      ["C", 6, 8],
    ]);
  });
});
