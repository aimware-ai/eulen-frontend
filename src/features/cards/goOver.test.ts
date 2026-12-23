import { createIntl } from "react-intl";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../../lib/i18n/locales";
import type { Card } from "./api";
import { MISSES_IN_CHAT, missesMessage } from "./goOver";
import { CARDS_MESSAGES } from "./messages";
import type { Miss } from "./session";
import type { T } from "./words";

const words =
  (locale: "en" | "ar"): T =>
  (id, values) =>
    createIntl({
      locale: LOCALES[locale].intlLocale,
      messages: CARDS_MESSAGES[locale],
    }).formatMessage({ id }, values);

function miss(prompt: string, right: string, answer: string | null): Miss {
  const card: Card = {
    id: prompt,
    kind: "short_answer",
    prompt,
    answer: right,
    choices: null,
    explanation: null,
    evidence: null,
    due: false,
    schedule: { state: "new", due_at: null, last_reviewed_at: null, reps: 0, lapses: 0 },
  };
  return { card, answer };
}

describe("a session's misses as a message", () => {
  it("carries each question, the student's own answer where there was one, and the right one", () => {
    expect(
      missesMessage(words("en"), "Cells", [
        miss("Where is ATP made?", "Mitochondria", "The nucleus"),
        miss("What moves water?", "Osmosis", null),
      ]),
    ).toBe(
      [
        "Go over what I missed in “Cells” with me, one question at a time. Show me where my answer went wrong before you explain.",
        "1. Where is ATP made?\nMy answer: The nucleus\nRight answer: Mitochondria",
        "2. What moves water?\nRight answer: Osmosis",
      ].join("\n\n"),
    );
  });

  it("says how many it carries when there are more, and shortens a very long answer", () => {
    const many = Array.from({ length: MISSES_IN_CHAT + 4 }, (_, index) =>
      miss(`Q${index}`, "a".repeat(5_000), null),
    );
    const message = missesMessage(words("en"), "Cells", many);
    expect(message).toContain("These are 10 of the 14 I missed.");
    expect(message).not.toContain("Q10");
    expect(message).toContain("…");
    expect(message.length).toBeLessThan(8_000);
  });

  it("is written in Arabic for an Arabic interface", () => {
    const message = missesMessage(words("ar"), "الخلايا", [miss("س", "ج", "خ")]);
    expect(message).toMatch(/^راجع معي ما أخطأت فيه في «الخلايا»/);
    expect(message).toContain("إجابتي: خ");
  });
});
