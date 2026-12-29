import { useMemo } from "react";
import { useIntl } from "react-intl";
import {
  addMonths,
  dayFromIso,
  isoFromDay,
  type IsoDate,
  today,
} from "../../../src/components/date-picker/calendar-date";

/** Instants written for reading, in the staff member's own time zone. */
export function useDates() {
  const intl = useIntl();
  return useMemo(
    () => ({
      /** "June 30, 2027" */
      day: (at: string | Date) => intl.formatDate(at, { dateStyle: "long" }),
      /** "Jun 30, 2027" */
      short: (at: string | Date) => intl.formatDate(at, { dateStyle: "medium" }),
      /** "June 30, 2027 at 4:12 PM" */
      moment: (at: string | Date) => intl.formatDate(at, { dateStyle: "long", timeStyle: "short" }),
    }),
    [intl],
  );
}

/** Today, `months` on, as a calendar date. */
export function monthsFromToday(months: number): IsoDate {
  return isoFromDay(addMonths(today(), months));
}

/** The first day an end can fall on: tomorrow, since an end is the end of its day. */
export function tomorrow(): IsoDate {
  return isoFromDay(today() + 1);
}

const two = (part: number) => String(part).padStart(2, "0");

/** The calendar day an instant falls on where the staff member is. */
export function calendarDay(at: string): IsoDate {
  const date = new Date(at);
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/**
 * The end of a calendar day where the staff member is, as the instant the API takes. "Until June 30"
 * then holds through June 30.
 */
export function endOfDay(date: IsoDate): Date {
  const day = dayFromIso(date);
  if (day === null) throw new RangeError(`Not a calendar date: ${date}`);
  const [year = 0, month = 1, dayOfMonth = 1] = date.split("-").map(Number);
  return new Date(year, month - 1, dayOfMonth, 23, 59, 59);
}
