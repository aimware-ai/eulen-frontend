import { useState } from "react";
import { type IntlShape, useIntl } from "react-intl";
import { useMe } from "../preferences/usePreferences";
import type { Card, CardSet } from "./api";
import { when } from "./format";
import type { MessageId } from "./messages";

/**
 * The words the Flashcards screens share (29-flashcards.md §9, §10): a set's kind, its schedule and a
 * card's, each from what the backend reports and nothing the app worked out for itself.
 */

export type T = (id: MessageId, values?: Record<string, string | number>) => string;

export function useT(): T {
  const intl = useIntl();
  return (id, values) => intl.formatMessage({ id }, values);
}

/** The page's present, read once when it opens, and the student's time zone (the device's where none is saved). */
export interface Clock {
  now: number;
  timeZone: string | undefined;
}

export function useClock(): Clock {
  const [now] = useState(() => Date.now());
  const timeZone = useMe().data?.timezone ?? undefined;
  return { now, timeZone };
}

/** "Flashcards", "Quiz" or "Key terms"; null for a kind this app has no words for, which is then left unsaid. */
export function kindWords(t: T, kind: string): string | null {
  if (kind === "flashcards") return t("cards.kind.flashcards");
  if (kind === "quiz") return t("cards.kind.quiz");
  if (kind === "terms") return t("cards.kind.terms");
  return null;
}

/**
 * What a past session covered (`AttemptScope`); null for a scope this app has no words for (the backend
 * reports `"unknown"` for a value it cannot read), which is then left unsaid rather than misnamed.
 */
export function scopeWords(t: T, scope: string): string | null {
  if (scope === "set") return t("cards.scope.set");
  if (scope === "retake") return t("cards.scope.retake");
  if (scope === "cards") return t("cards.scope.cards");
  return null;
}

/**
 * A set's schedule beside what is due, only the parts that are true: how many cards have not been studied
 * yet and, when nothing is due, when the soonest card comes back.
 */
export function setScheduleWords(t: T, intl: IntlShape, set: CardSet, clock: Clock): string[] {
  const parts: string[] = [];
  if (set.new_count > 0) parts.push(t("cards.schedule.new", { count: set.new_count }));
  if (set.due_count === 0 && set.next_due_at !== null) {
    parts.push(
      t("cards.schedule.next", { when: when(intl, set.next_due_at, clock.now, clock.timeZone) }),
    );
  }
  return parts;
}

/** A card's status: due now, not studied yet, or when it comes back. */
export function cardStatusWords(t: T, intl: IntlShape, card: Card, clock: Clock): string {
  if (card.due) return t("cards.card.dueNow");
  if (card.schedule.state === "new" || card.schedule.due_at === null) {
    return t("cards.schedule.notStudied");
  }
  return t("cards.schedule.next", {
    when: when(intl, card.schedule.due_at, clock.now, clock.timeZone),
  });
}
