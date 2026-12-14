import type { IntlShape } from "react-intl";
import type { MessageId } from "../../lib/i18n/messages";
import type { LiveTurn } from "./turn";

/** What the student is told about a turn that did not finish, and the reference to quote. */
export interface TurnNotice {
  message: string;
  /** The failing response's `X-Correlation-ID`, shown as a copyable reference (CLAUDE.md §4.3). */
  reference: string | null;
}

/**
 * The catalog's words for each code a turn can end with. Stream `error` events carry no copy
 * (FRONTEND_TECH_STACK.md §4.2 item 8), so every code the backend emits on a turn's stream is here, with
 * the codes a submission can be refused with where the backend sends no message of its own.
 */
const CODES: Readonly<Record<string, MessageId>> = {
  provider_unavailable: "conversation.error.unavailable",
  empty_response: "conversation.error.emptyResponse",
  free_allowance_exhausted: "conversation.error.freeAllowance",
  cost_ceiling_reached: "conversation.error.limit",
  context_too_large: "conversation.error.tooLong",
  not_found: "conversation.error.notFound",
  read_only: "conversation.error.readOnly",
  not_entitled: "conversation.error.notEntitled",
  window_exhausted: "conversation.error.allowance",
  exceeds_window: "conversation.error.exceedsAllowance",
  too_many_actions: "conversation.error.tooManyActions",
  rate_limited: "conversation.error.tooManyActions",
  queue_full: "conversation.error.queueFull",
  steer_not_permitted: "conversation.error.steer",
  not_editable: "conversation.error.notEditable",
  invalid_scope: "conversation.error.material",
  scope_unavailable: "conversation.error.material",
  unknown_skill: "conversation.error.option",
  skill_conflict: "conversation.error.optionConflict",
  email_unverified: "conversation.error.emailUnverified",
};

/**
 * Codes whose words differ when the turn re-asks an earlier message (`edit` or `regenerate`): it is
 * sent with the sources that message was limited to, and there is nothing to choose again in place.
 */
const WHEN_REASKED: Readonly<Record<string, MessageId>> = {
  scope_unavailable: "conversation.error.material.reasked",
};

/** Codes whose words name when the student can go on, from the refusal's `reset_at`. */
const WITH_RESET: Readonly<Record<string, MessageId>> = {
  window_exhausted: "conversation.error.allowance.until",
  cost_ceiling_reached: "conversation.error.limit.until",
};

const WITHDRAWALS: Readonly<Record<string, MessageId>> = {
  withdrawn_by_moderator: "conversation.withdrawn.moderator",
  access_ended: "conversation.withdrawn.accessEnded",
};

function resetTime(details: Record<string, unknown> | null, intl: IntlShape): string | null {
  const reset = details?.["reset_at"];
  if (typeof reset !== "string") return null;
  const instant = new Date(reset);
  if (Number.isNaN(instant.getTime())) return null;
  return intl.formatDate(instant, { dateStyle: "medium", timeStyle: "short" });
}

/**
 * What to tell the student about how a turn ended, or `null` when there is nothing to say: it finished
 * well, or the student withdrew it themselves. The backend's own words, already in the account's
 * language, are used where it sent them; the catalog's otherwise, by code — never a raw code.
 */
export function turnNotice(turn: LiveTurn, intl: IntlShape): TurnNotice | null {
  if (turn.phase === "done") {
    return turn.truncated
      ? { message: intl.formatMessage({ id: "conversation.truncated" }), reference: null }
      : null;
  }
  if (turn.phase === "withdrawn") {
    const id = turn.withdrawnCode === null ? undefined : WITHDRAWALS[turn.withdrawnCode];
    return id === undefined ? null : { message: intl.formatMessage({ id }), reference: null };
  }
  if (turn.phase !== "failed" || turn.failure === null) return null;

  const { code, details, error } = turn.failure;
  const reference = error?.correlationId ?? null;
  if (error?.serverMessage) return { message: error.serverMessage, reference };
  if (error?.kind === "signed_out") {
    return { message: intl.formatMessage({ id: "conversation.error.signedOut" }), reference };
  }
  if (code !== null) {
    const withReset = WITH_RESET[code];
    const time = resetTime(details, intl);
    if (withReset !== undefined && time !== null) {
      return { message: intl.formatMessage({ id: withReset }, { time }), reference };
    }
    const reasked = turn.kind === "edit" || turn.kind === "regenerate";
    const id = (reasked ? WHEN_REASKED[code] : undefined) ?? CODES[code];
    if (id !== undefined) return { message: intl.formatMessage({ id }), reference };
  }
  return { message: intl.formatMessage({ id: "conversation.error.generic" }), reference };
}
