import { createIntl } from "react-intl";
import { describe, expect, it } from "vitest";
import { ADMIN_MESSAGES } from "./messages";

const NAMED = /\{\s*(\w+)\s*(?:\}|,\s*(number|plural|select)\b)/g;

describe("the admin's words", () => {
  it("all format, leaving no placeholder", () => {
    const unfinished: string[] = [];
    const intl = createIntl({
      locale: "en",
      messages: ADMIN_MESSAGES,
      onError: (error) => {
        throw error;
      },
    });
    for (const [id, message] of Object.entries(ADMIN_MESSAGES)) {
      const values = Object.fromEntries(
        [...message.matchAll(NAMED)].map(([, name = "", kind]) => [
          name,
          kind === "number" || kind === "plural" ? 3 : "value",
        ]),
      );
      const said = intl.formatMessage({ id }, values);
      if (/[{}]/.test(said) || said.trim() === "") unfinished.push(id);
    }
    expect(unfinished).toEqual([]);
  });
});
