import { createIntl } from "react-intl";
import { describe, expect, it } from "vitest";
import { ApiError } from "../../lib/api";
import { LOCALES } from "../../lib/i18n/locales";
import { MESSAGES } from "../../lib/i18n/messages";
import { turnNotice } from "./failures";
import { type LiveTurn, newTurn, type TurnFailure } from "./turn";

const intl = createIntl({
  locale: LOCALES.en.intlLocale,
  messages: MESSAGES.en,
  timeZone: "UTC",
  onError: (error) => {
    throw error;
  },
});

function failed(failure: TurnFailure): LiveTurn {
  return {
    ...newTurn({ key: "k", threadId: "t", kind: "send", content: "Hi" }),
    phase: "failed",
    failure,
  };
}

describe("what a turn's end says", () => {
  it("words a stream error by its code, never showing the code", () => {
    const notice = turnNotice(
      failed({ code: "provider_unavailable", details: null, error: null }),
      intl,
    );
    expect(notice).toEqual({
      message: "Eulen couldn’t finish this answer. Try again in a moment.",
      reference: null,
    });
    expect(
      turnNotice(failed({ code: "a_code_added_later", details: null, error: null }), intl)?.message,
    ).toBe("Something went wrong with this answer. Try again.");
  });

  it("asks for the question again when a re-asked message's sources are gone", () => {
    const refusal = { code: "scope_unavailable", details: { ids: ["i-1"] }, error: null };
    expect(turnNotice(failed(refusal), intl)?.message).toBe(
      "Some of what you chose isn’t available. Choose again, then send.",
    );
    for (const kind of ["edit", "regenerate"] as const) {
      const turn = { ...failed(refusal), kind };
      expect(turnNotice(turn, intl)?.message).toBe(
        "Some sources chosen for this question aren’t available anymore. Ask it again and choose its sources.",
      );
    }
  });

  it("names when the student can go on, when the refusal says", () => {
    const notice = turnNotice(
      failed({
        code: "window_exhausted",
        details: { reset_at: "2026-12-05T06:30:00Z" },
        error: null,
      }),
      intl,
    );
    expect(notice?.message).toBe(
      "You’ve used your allowance for now. You can continue after Dec 5, 2026, 6:30 AM.",
    );
  });

  it("uses the backend's own words where it sent them, with the reference", () => {
    const error = new ApiError("refused", {
      kind: "http",
      status: 409,
      code: "queue_full",
      serverMessage: "Wait for an answer first.",
      correlationId: "ref-9",
      retryable: false,
    });
    expect(turnNotice(failed({ code: "queue_full", details: null, error }), intl)).toEqual({
      message: "Wait for an answer first.",
      reference: "ref-9",
    });
  });

  it("says nothing for an answer that finished, and notes one cut at its length limit", () => {
    const turn = newTurn({ key: "k", threadId: "t", kind: "send", content: "Hi" });
    expect(turnNotice({ ...turn, phase: "done" }, intl)).toBeNull();
    expect(turnNotice({ ...turn, phase: "done", truncated: true }, intl)?.message).toBe(
      "This answer reached its length limit.",
    );
    expect(
      turnNotice({ ...turn, phase: "withdrawn", withdrawnCode: "withdrawn_by_author" }, intl),
    ).toBeNull();
  });
});
