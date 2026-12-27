import { describe, expect, it } from "vitest";
import { headlineLines, headlineText } from "./Headline";

describe("a headline", () => {
  it("is said whole, with the eyes' letters in place and its lines joined", () => {
    expect(headlineText("I’{} show|you where.", "en")).toBe("I’ll show you where.");
    expect(headlineText("{} بدلّك|وين.", "ar")).toBe("أنا بدلّك وين.");
  });

  it("is drawn line by line, around the eyes in the one that has them", () => {
    expect(headlineLines("I’{} read it.|You’ll write it.")).toEqual([
      { before: "I’", after: " read it." },
      { before: "You’ll write it.", after: null },
    ]);
  });
});
