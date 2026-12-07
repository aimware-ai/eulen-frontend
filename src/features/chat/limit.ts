import type { IntlShape } from "react-intl";
import type { UsagePool } from "../../components/usage-hint";

const DAY: Intl.DateTimeFormatOptions = { year: "numeric", month: "numeric", day: "numeric" };

/**
 * The Composer's block for a limit with a known reset (20-chat.md §5.6): when the student can go on, in
 * their time zone and digits. The five-day window refills over days (eulen-backend
 * `accounts/buckets.py`, `reset_at`), so a reset on another day names that day as well as the time; a
 * time alone would promise this afternoon.
 */
export function limitMessage(
  intl: IntlShape,
  pool: UsagePool | null,
  resetAt: Date,
  now: Date = new Date(),
): string {
  const time = intl.formatTime(resetAt, { hour: "numeric", minute: "2-digit" });
  const search = pool === "web_search";
  if (intl.formatDate(resetAt, DAY) === intl.formatDate(now, DAY)) {
    return intl.formatMessage(
      { id: search ? "chat.limit.searchUntil" : "chat.limit.until" },
      { time },
    );
  }
  const day = intl.formatDate(resetAt, { weekday: "long", month: "long", day: "numeric" });
  return intl.formatMessage(
    { id: search ? "chat.limit.searchUntilDay" : "chat.limit.untilDay" },
    { time, day },
  );
}
