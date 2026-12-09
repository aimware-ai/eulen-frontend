import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Highlighted } from "./ConversationRows";
import { validateHistorySearch } from "./search";

function marks(text: string, spans: { start: number; end: number }[]) {
  const { container } = render(
    <p>
      <Highlighted text={text} spans={spans} />
    </p>,
  );
  return {
    text: container.textContent,
    marked: [...container.querySelectorAll("mark")].map((mark) => mark.textContent),
  };
}

describe("Highlighted", () => {
  it("marks the runs the backend found, by UTF-16 offsets, and keeps every other character", () => {
    expect(
      marks("The Krebs cycle makes energy", [
        { start: 4, end: 9 },
        { start: 22, end: 28 },
      ]),
    ).toEqual({ text: "The Krebs cycle makes energy", marked: ["Krebs", "energy"] });
    // A character outside the Basic Multilingual Plane is two units, as the backend counts it.
    expect(marks("\u{1F9EA} Krebs", [{ start: 3, end: 8 }]).marked).toEqual(["Krebs"]);
    expect(marks("ما هي أهمية الإحصاءِ", [{ start: 12, end: 20 }]).marked).toEqual(["الإحصاءِ"]);
  });

  it("ignores a run outside the text or overlapping one already marked", () => {
    expect(
      marks("abc", [
        { start: 0, end: 2 },
        { start: 1, end: 3 },
        { start: 5, end: 9 },
      ]),
    ).toEqual({ text: "abc", marked: ["ab", "c"] });
  });
});

describe("the search page's address", () => {
  it("keeps a search of words, trimmed, and drops one that is empty or too long", () => {
    expect(validateHistorySearch({ q: "  krebs cycle " })).toEqual({ q: "krebs cycle" });
    expect(validateHistorySearch({ q: "   " })).toEqual({});
    expect(validateHistorySearch({ q: "x".repeat(201) })).toEqual({});
    expect(validateHistorySearch({ q: 3 })).toEqual({});
  });
});
