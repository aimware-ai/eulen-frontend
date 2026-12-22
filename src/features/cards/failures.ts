import type { IntlShape } from "react-intl";
import { ApiError } from "../../lib/api";
import type { Locale } from "../../lib/i18n/locales";
import type { MessageId } from "./messages";

/**
 * Why a set could not be made or saved, in words a student can act on (28-flashcards-architecture.md
 * §6.3): the backend's own message where it sent one, already in the account's language; the catalog's
 * otherwise, by code, then by cause — never a raw code. A refusal over the plan's limits also leads to
 * Plan and usage.
 */

/** The refusals that are about the plan's allowance or entitlements: Plan and usage says more. */
const PLAN_CODES = new Set([
  "window_exhausted",
  "cost_ceiling_reached",
  "exceeds_window",
  "free_allowance_exhausted",
  "not_entitled",
]);

/** The catalog's words for a code the backend may send without a message of its own. */
const CODES: Readonly<Record<string, MessageId>> = {
  window_exhausted: "conversation.error.allowance",
  cost_ceiling_reached: "conversation.error.limit",
  exceeds_window: "conversation.error.exceedsAllowance",
  free_allowance_exhausted: "conversation.error.freeAllowance",
  not_entitled: "conversation.error.notEntitled",
  too_many_actions: "conversation.error.tooManyActions",
  rate_limited: "conversation.error.tooManyActions",
  // The source has nothing cards can be made from (no readable text, a kind with no prose), or what
  // came back could not be used: the backend states the reason for developers only (`details`).
  invalid_scope: "cards.make.unusable",
  // Words selected in a file that its own text does not hold (35-reader.md §5.4).
  passage_not_in_file: "cards.passage.notInFile",
};

/** What a set refuses a card for, once the form's own checks passed. */
export const CARD_REFUSED = { invalid_scope: "cards.card.refused" } as const;

/** Codes whose words say when the student can go on, from the refusal's `reset_at`. */
const WITH_RESET: Readonly<Record<string, MessageId>> = {
  window_exhausted: "conversation.error.allowance.until",
  cost_ceiling_reached: "conversation.error.limit.until",
};

export interface Refusal {
  message: string;
  /** The language `message` is in, when it is the backend's and it said. */
  language: Locale | null;
  /** Whether Plan and usage is the place to go next. */
  plan: boolean;
  /** Whether sending it again can help. */
  retryable: boolean;
  /** The failing response's `X-Correlation-ID`, copyable (CLAUDE.md §4.3). */
  reference: string | null;
}

function resetTime(details: Record<string, unknown> | null, intl: IntlShape): string | null {
  const reset = details?.["reset_at"];
  if (typeof reset !== "string") return null;
  const instant = new Date(reset);
  if (Number.isNaN(instant.getTime())) return null;
  return intl.formatDate(instant, { dateStyle: "medium", timeStyle: "short" });
}

/**
 * `words` are the ones a screen has of its own for a code: `invalid_scope` is about a source where a set
 * is made from one, and about the card where one is saved.
 */
export function refusalOf(
  error: unknown,
  intl: IntlShape,
  words: Readonly<Record<string, MessageId>> = {},
): Refusal {
  const t = (id: MessageId, values?: Record<string, string>) => intl.formatMessage({ id }, values);
  if (!(error instanceof ApiError)) {
    return {
      message: t("chat.failed.unexpected"),
      language: null,
      plan: false,
      retryable: false,
      reference: null,
    };
  }
  const code = error.code;
  const plan = code !== null && PLAN_CODES.has(code);
  const base = {
    language: null,
    plan,
    retryable: error.kind !== "signed_out" && error.retryable,
    reference: error.correlationId,
  };
  if (error.serverMessage !== null) {
    return { ...base, message: error.serverMessage, language: error.serverMessageLanguage };
  }
  if (error.kind === "signed_out") return { ...base, message: t("chat.failed.signedOut") };
  if (code !== null) {
    const withReset = WITH_RESET[code];
    const time = resetTime(error.details, intl);
    if (withReset !== undefined && time !== null) {
      return { ...base, message: t(withReset, { time }) };
    }
    const id = words[code] ?? CODES[code];
    if (id !== undefined) return { ...base, message: t(id) };
  }
  if (error.kind === "network" || error.kind === "timeout") {
    return { ...base, message: t("chat.failed.connection") };
  }
  return { ...base, message: t(error.retryable ? "chat.failed.later" : "chat.failed.unexpected") };
}
