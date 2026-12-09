import type { IntlShape } from "react-intl";
import type { BadgeVariant } from "../../components/badge";
import type { CouncilTake } from "./api";
import type { CouncilMessageId } from "./messages";

/**
 * Council's words for what the backend sends (30-council-and-tasks.md §9): a session's state, a take's
 * or a review's name. A value the app has no words for is never given a guessed meaning (K7).
 */

const STATUS: Readonly<Record<string, { words: CouncilMessageId; badge: BadgeVariant }>> = {
  queued: { words: "council.status.queued", badge: "neutral" },
  running: { words: "council.status.running", badge: "info" },
  completed: { words: "council.status.completed", badge: "success" },
  cancelled: { words: "council.status.cancelled", badge: "neutral" },
  failed: { words: "council.status.failed", badge: "warning" },
};

/** A session's state as a badge's words and variant; a status the app does not know reads as waiting. */
export function statusOf(status: string): { words: CouncilMessageId; badge: BadgeVariant } {
  return STATUS[status] ?? { words: "council.status.queued", badge: "neutral" };
}

const PERSPECTIVES: Readonly<Record<string, CouncilMessageId>> = {
  precision: "council.perspective.precision",
  lateral: "council.perspective.lateral",
  practical: "council.perspective.practical",
  skeptic: "council.perspective.skeptic",
};

/**
 * A take's or a review's name: its number (1-based, as a review's "Take 2" counts) and its perspective
 * where the app knows the backend's label; the number alone otherwise.
 */
export function takeName(
  intl: IntlShape,
  take: Pick<CouncilTake, "stage" | "position" | "agent_role">,
): string {
  const position = take.position + 1;
  const perspective = take.agent_role === null ? undefined : PERSPECTIVES[take.agent_role];
  const review = take.stage === "review";
  if (perspective === undefined) {
    return intl.formatMessage(
      { id: review ? "council.review.plain" : "council.take.plain" },
      { position },
    );
  }
  return intl.formatMessage(
    { id: review ? "council.review.label" : "council.take.label" },
    { position, perspective: intl.formatMessage({ id: perspective }) },
  );
}

/** The perspective alone, for a tab's short name; the number where the app has no words for it. */
export function perspectiveName(
  intl: IntlShape,
  take: Pick<CouncilTake, "position" | "agent_role">,
): string {
  const perspective = take.agent_role === null ? undefined : PERSPECTIVES[take.agent_role];
  return perspective === undefined
    ? intl.formatMessage({ id: "council.take.plain" }, { position: take.position + 1 })
    : intl.formatMessage({ id: perspective });
}
