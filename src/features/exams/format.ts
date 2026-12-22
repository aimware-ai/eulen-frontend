import type { IntlShape } from "react-intl";
import { dayFromIso, instantOf } from "../../components/date-picker/calendar-date";
import type { Exam } from "./api";

/** "Jan 14, 2027, 9:00 AM": the day and time as saved, whatever zone the reader is in. */
export function examDay(intl: IntlShape, exam: Pick<Exam, "on_date" | "at_time">): string {
  const day = dayFromIso(exam.on_date);
  if (day === null) return exam.on_date;
  const at = instantOf(day);
  if (exam.at_time === null) return intl.formatDate(at, { dateStyle: "medium", timeZone: "UTC" });
  const [hours = 0, minutes = 0] = exam.at_time.split(":").map(Number);
  at.setUTCHours(hours, minutes);
  return intl.formatDate(at, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
}

/** "today", "tomorrow", "in 9 days", in the interface's language. */
export function daysAway(intl: IntlShape, exam: Pick<Exam, "days_left">): string {
  return intl.formatRelativeTime(exam.days_left, "day", { numeric: "auto" });
}
