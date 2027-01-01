import { createIntl } from "react-intl";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../../lib/i18n/locales";
import { MESSAGES } from "../../lib/i18n/messages";
import { pageOf } from "../chat/routing";
import type { LibraryItem } from "./api";
import { LIBRARY_MESSAGES } from "./messages";
import { itemsQueryOf, validateImportSearch, validateLibrarySearch } from "./search";
import { isolate } from "../../lib/i18n/isolate";
import { detailLine } from "./words";

describe("the Library's addresses", () => {
  it("keeps a valid search, kind and tag, and drops what is malformed", () => {
    expect(validateLibrarySearch({ q: " thermo ", kind: "files", tag: "exam" })).toEqual({
      q: "thermo",
      kind: "files",
      tag: "exam",
    });
    expect(validateLibrarySearch({ q: "", kind: "bookmarks", tag: 4, other: "x" })).toEqual({});
    expect(itemsQueryOf({})).toEqual({ q: "", kind: null, tag: null, course: null });
  });

  it("reads a reference manager's return once, refusing other vendors and results", () => {
    expect(validateImportSearch({ vendor: "zotero", result: "failed", reason: "denied" })).toEqual({
      vendor: "zotero",
      result: "failed",
      reason: "denied",
    });
    expect(validateImportSearch({ vendor: "endnote", result: "connected" })).toEqual({});
    expect(
      validateImportSearch({ vendor: "mendeley", result: "authorized", completion: "h1" }),
    ).toEqual({ vendor: "mendeley", result: "authorized", completion: "h1" });
  });

  it("belong to the Library page, its items and its import, and nothing that only starts alike", () => {
    expect(pageOf("/library")).toBe("library");
    expect(pageOf("/library/0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01")).toBe("library");
    expect(pageOf("/library/import")).toBe("library");
    expect(pageOf("/libraryish")).toBeNull();
    expect(pageOf("/cards")).toBe("cards");
    expect(pageOf("/cards/new")).toBe("cards");
    expect(pageOf("/cards/0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01/study")).toBe("cards");
    expect(pageOf("/cardsish")).toBeNull();
    expect(pageOf("/settings")).toBe("settings");
    expect(pageOf("/chat/x")).toBeNull();
  });
});

const ITEM: LibraryItem = {
  id: "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01",
  kind: "upload",
  title: "Lecture 4.pdf",
  tags: [],
  note: null,
  ingest_status: "ready",
  error_reason: null,
  bookmarked_document_id: null,
  created_at: "2026-12-03T10:00:00Z",
  mime: "application/pdf",
  bytes: 2_400_000,
  page_count: 24,
  passage: null,
  reference: null,
  has_references: false,
  source_retracted: false,
  course_ids: [],
  url: null,
};

function intlFor(locale: "en" | "ar") {
  return createIntl({
    locale: LOCALES[locale].intlLocale,
    timeZone: "UTC",
    messages: { ...MESSAGES[locale], ...LIBRARY_MESSAGES[locale] },
  });
}

describe("an item's detail line", () => {
  it("says what kind it is, what the backend knows, and when it was added, in either language", () => {
    expect(detailLine(ITEM, intlFor("en"))).toBe("File · PDF · 24 pages · Dec 3, 2026");
    const arabic = detailLine(ITEM, intlFor("ar"));
    expect(arabic).toContain("ملف");
    expect(arabic).toContain("٢٤");
  });

  it("names a passage's page and a reference's authors and year", () => {
    const intl = intlFor("en");
    expect(
      detailLine(
        {
          ...ITEM,
          kind: "pinned_passage",
          passage: { text: "…", page: 82, source_title: "Atkins", source_file: null },
          created_at: null,
        },
        intl,
      ),
    ).toBe("Passage · p. 82");
    expect(
      detailLine(
        {
          ...ITEM,
          kind: "reference_import",
          reference: {
            authors: ["Kahneman, D.", "Tversky, A."],
            year: "1979",
            venue: null,
            doi: null,
            url: null,
            item_type: null,
            fields: null,
          },
          created_at: null,
        },
        intl,
      ),
    ).toBe(`Reference · ${isolate("Kahneman, D.")} and ${isolate("Tversky, A.")} (1979)`);
  });
});
