import { createIntl } from "react-intl";
import { describe, expect, it } from "vitest";
import { MESSAGES } from "../../lib/i18n/messages";
import { isRetryableReason, reasonWords } from "./failures";

describe("why a file was not read", () => {
  it("offers another try only where the same file can fare differently", () => {
    expect(isRetryableReason("interrupted")).toBe(true);
    expect(isRetryableReason("upload_not_received")).toBe(true);
    // The usage limit refuses the same file again, and the free plan's never lifts.
    expect(isRetryableReason("insufficient_credits")).toBe(false);
    expect(isRetryableReason("parse_failed")).toBe(false);
    expect(isRetryableReason(null)).toBe(false);
  });

  it.each(["en", "ar"] as const)(
    "promises nothing about waiting at the usage limit (%s)",
    (locale) => {
      const intl = createIntl({ locale, messages: MESSAGES[locale] });
      expect(reasonWords("insufficient_credits", intl)).toBe(
        MESSAGES[locale]["attachment.error.limit"],
      );
      expect(MESSAGES.en["attachment.error.limit"]).not.toMatch(/later|for now/u);
      expect(MESSAGES.ar["attachment.error.limit"]).not.toMatch(/لاحقًا|حاليًا/u);
    },
  );
});
