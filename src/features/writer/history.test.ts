import { describe, expect, it } from "vitest";
import type { Revision } from "./api";
import { entriesOf } from "./history";

let counter = 0;
function revision(minutes: number, overrides: Partial<Revision> = {}): Revision {
  counter += 1;
  return {
    id: `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`,
    origin: "user",
    created_at: new Date(Date.UTC(2026, 11, 10, 9, minutes)).toISOString(),
    sequence: counter,
    instruction: null,
    restored_from: null,
    ...overrides,
  };
}

describe("a document's history, as entries", () => {
  it("tells a sitting of saves as one entry, and Eulen's changes and restores on their own", () => {
    const created = revision(0);
    const typing = [revision(1), revision(5), revision(9)];
    const eulen = revision(10, { origin: "assistant", instruction: "Shorten it" });
    const restore = revision(12, { restored_from: typing[0]?.id ?? null });
    const later = revision(59);
    const newestFirst = [later, restore, eulen, ...typing.toReversed(), created];
    const entries = entriesOf(newestFirst, true);
    expect(entries.map((entry) => entry.kind)).toEqual([
      "mine",
      "restore",
      "eulen",
      "mine",
      "created",
    ]);
    const sitting = entries[3];
    expect(sitting?.latest).toBe(typing[2]);
    expect(sitting?.earliest).toBe(typing[0]);
    expect(sitting?.before).toBe(created);
    expect(entries[4]?.before).toBeNull();
  });

  it("starts a new entry after a long pause", () => {
    const entries = entriesOf([revision(50), revision(10)], false);
    expect(entries).toHaveLength(2);
    expect(entries.map((entry) => entry.kind)).toEqual(["mine", "mine"]);
  });

  it("does not call the oldest loaded revision the document's creation while more are to load", () => {
    const entries = entriesOf([revision(1, { origin: "assistant" }), revision(0)], false);
    expect(entries.at(-1)?.kind).toBe("mine");
  });
});
